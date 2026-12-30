"use server";

import { revalidatePath } from "next/cache";
import { format } from "date-fns";
import { getLocale } from "@/lib/i18n/server";
import { dateLocale } from "@/lib/i18n/date-locale";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireHousehold, canWrite } from "@/lib/session";
import { parseToCents } from "@/lib/money";
import { creditBalanceChanges, repaymentDelta } from "@/lib/credits";

export interface ActionState {
  ok?: boolean;
  error?: string;
}

const creditSchema = z.object({
  id: z.string().optional(),
  version: z.string().datetime().optional(),
  accountId: z.string().transform(value => value || null),
  contactName: z.string().trim().min(1, "Contact is required"),
  direction: z.enum(["LENT", "BORROWED"]),
  description: z.string().trim().max(280).optional(),
  total: z.string().trim().min(1, "Amount is required"),
  dueDate: z.string().trim().optional(),
});

class CreditError extends Error {
  constructor(readonly key: "changed" | "insufficient" | "invalidAccount" | "exceeds" | "belowPaid") {
    super(key);
  }
}

async function commit(work: (tx: Prisma.TransactionClient) => Promise<void>): Promise<ActionState> {
  try {
    await prisma.$transaction(work);
  } catch (error) {
    const dict = await getDictionary(await getLocale());
    if (error instanceof CreditError) return { error: dict.credits[error.key] };
    console.error(error);
    return { error: dict.common.couldNotUpdate };
  }
  for (const path of ["/credits", "/accounts", "/", "/transactions", "/reports", "/savings", "/settings"]) {
    revalidatePath(path);
  }
  return { ok: true };
}

// Check the balance in the write itself. A competing debit must not be able
// to spend the same money between a balance check and the increment.
async function applyBalances(
  tx: Prisma.TransactionClient,
  householdId: string,
  currency: string,
  changes: [string, number][]
) {
  for (const [id, delta] of changes) {
    const account = { id, householdId, currency };
    const result = await tx.account.updateMany({
      where: {
        ...account,
        ...(delta < 0 && { OR: [{ type: "CREDIT_CARD" }, { balanceCents: { gte: -delta } }] }),
      },
      data: { balanceCents: { increment: delta } },
    });
    if (!result.count) {
      const exists = await tx.account.findFirst({ where: account, select: { id: true } });
      throw new CreditError(exists ? "insufficient" : "invalidAccount");
    }
  }
}

const paymentSelection = { accountId: true, amountCents: true } as const;

export async function saveCredit(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { householdId, household, userId, role } = await requireHousehold();
  if (!canWrite(role)) return { error: "You have view-only access." };

  const parsed = creditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const { id, version, accountId, contactName, direction, total, description, dueDate } = parsed.data;
  const totalCents = parseToCents(total);
  if (!Number.isSafeInteger(totalCents) || totalCents <= 0 || totalCents > 2147483647) {
    return { error: "Enter a valid amount greater than zero." };
  }
  const dueDateValue = dueDate ? new Date(dueDate) : null;
  if (dueDateValue && Number.isNaN(dueDateValue.getTime())) return { error: "Enter a valid due date." };

  return commit(async tx => {
    const previous = id ? await tx.credit.findFirst({
      where: { id, householdId },
      include: { payments: { select: paymentSelection } },
    }) : null;
    if (id && (!previous || previous.updatedAt.toISOString() !== version)) throw new CreditError("changed");
    if (previous && totalCents < previous.paidCents) throw new CreditError("belowPaid");

    const currency = previous?.currency ?? household.baseCurrency;
    const posting = { accountId, direction, totalCents };
    await applyBalances(tx, householdId, currency, creditBalanceChanges(previous, posting, previous?.payments));

    const contact = await tx.contact.upsert({
      where: { householdId_name: { householdId, name: contactName } },
      update: {},
      create: { householdId, name: contactName },
    });
    const data = { ...posting, contactId: contact.id, description: description || null, dueDate: dueDateValue };
    if (previous) {
      const updated = await tx.credit.updateMany({
        where: { id: previous.id, householdId, updatedAt: previous.updatedAt, paidCents: previous.paidCents },
        data,
      });
      if (!updated.count) throw new CreditError("changed");
    } else {
      await tx.credit.create({ data: { ...data, householdId, createdById: userId, currency } });
    }
  });
}

export async function deleteCredit(id: string, version: string): Promise<ActionState> {
  const { householdId, role } = await requireHousehold();
  if (!canWrite(role)) return { error: "You have view-only access." };

  return commit(async tx => {
    const credit = await tx.credit.findFirst({
      where: { id, householdId },
      include: { payments: { select: paymentSelection } },
    });
    if (!credit || credit.updatedAt.toISOString() !== version) throw new CreditError("changed");
    await applyBalances(tx, householdId, credit.currency, creditBalanceChanges(credit, null, credit.payments));
    const removed = await tx.credit.deleteMany({
      where: { id: credit.id, householdId, updatedAt: credit.updatedAt, paidCents: credit.paidCents },
    });
    if (!removed.count) throw new CreditError("changed");
  });
}

export async function addPayment(creditId: string, version: string, formData: FormData): Promise<ActionState> {
  const { householdId, role } = await requireHousehold();
  if (!canWrite(role)) return { error: "You have view-only access." };

  const accountId = formData.get("accountId");
  const amountCents = parseToCents(String(formData.get("amount") ?? ""));
  const note = String(formData.get("note") ?? "").trim();
  if (typeof accountId !== "string" || note.length > 280) return { error: "Invalid payment details." };
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
    return { error: "Enter a valid payment amount greater than zero." };
  }

  return commit(async tx => {
    const credit = await tx.credit.findFirst({ where: { id: creditId, householdId } });
    if (!credit || credit.updatedAt.toISOString() !== version) throw new CreditError("changed");
    if (credit.paidCents + amountCents > credit.totalCents) throw new CreditError("exceeds");

    if (accountId) {
      await applyBalances(tx, householdId, credit.currency, [[accountId, repaymentDelta(credit.direction, amountCents)]]);
    }
    const updated = await tx.credit.updateMany({
      where: { id: credit.id, householdId, updatedAt: credit.updatedAt, paidCents: credit.paidCents },
      data: { paidCents: { increment: amountCents } },
    });
    if (!updated.count) throw new CreditError("changed");
    await tx.creditPayment.create({
      data: { creditId: credit.id, accountId: accountId || null, amountCents, note: note || null },
    });
  });
}

export async function getCreditPayments(creditId: string) {
  const { householdId } = await requireHousehold();
  const locale = dateLocale(await getLocale());
  const payments = await prisma.creditPayment.findMany({
    where: { creditId, credit: { householdId } },
    select: { id: true, amountCents: true, paidAt: true, note: true, accountId: true },
    orderBy: { paidAt: "desc" },
  });
  return payments.map(({ paidAt, ...payment }) => ({
    ...payment,
    date: format(paidAt, "d MMM yyyy", { locale }),
  }));
}
