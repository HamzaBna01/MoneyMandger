"use server";

import { revalidatePath } from "next/cache";
import { format } from "date-fns";
import { getLocale } from "@/lib/i18n/server";
import { dateLocale } from "@/lib/i18n/date-locale";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireHousehold, canWrite } from "@/lib/session";
import { parseToCents } from "@/lib/money";

export interface ActionState {
  ok?: boolean;
  error?: string;
}

const creditSchema = z.object({
  id: z.string().optional(),
  contactName: z.string().trim().min(1, "Contact is required"),
  direction: z.enum(["LENT", "BORROWED"]),
  description: z.string().trim().max(280).optional().or(z.literal("")),
  total: z.string().trim().min(1, "Amount is required"),
  dueDate: z.string().trim().optional().or(z.literal("")),
});

function readForm(formData: FormData) {
  return {
    id: (formData.get("id") as string) || undefined,
    contactName: (formData.get("contactName") as string) || "",
    direction: (formData.get("direction") as "LENT" | "BORROWED") || "LENT",
    description: (formData.get("description") as string) || "",
    total: (formData.get("total") as string) || "",
    dueDate: (formData.get("dueDate") as string) || "",
  };
}

function revalidateAll() {
  revalidatePath("/credits");
}

export async function saveCredit(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { householdId, household, userId, role } = await requireHousehold();
  if (!canWrite(role)) return { error: "You have view-only access." };

  const parsed = creditSchema.safeParse(readForm(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const totalCents = parseToCents(parsed.data.total);
  if (!Number.isFinite(totalCents) || totalCents <= 0) {
    return { error: "Enter a valid amount greater than zero." };
  }

  const dueDateValue = parsed.data.dueDate ? new Date(parsed.data.dueDate) : null;
  const description = parsed.data.description?.trim() || null;
  if (parsed.data.dueDate && Number.isNaN(dueDateValue?.getTime())) {
    return { error: "Enter a valid due date." };
  }

  try {
    const { id, contactName, direction } = parsed.data;
    if (id) {
      const credit = await prisma.credit.findFirst({ where: { id, householdId }, select: { paidCents: true } });
      if (!credit) return { error: "Credit not found." };
      if (totalCents < credit.paidCents) return { error: "Total cannot be less than the amount already paid." };
    }
    const contact = await prisma.contact.upsert({
      where: { householdId_name: { householdId, name: contactName } },
      update: {},
      create: { householdId, name: contactName },
    });

    const data = { contactId: contact.id, direction, description, totalCents, dueDate: dueDateValue };
    if (id) {
      const updated = await prisma.credit.updateMany({
        where: { id, householdId, paidCents: { lte: totalCents } },
        data,
      });
      if (!updated.count) return { error: "Credit changed. Refresh and try again." };
    } else {
      await prisma.credit.create({
        data: { ...data, householdId, createdById: userId, currency: household.baseCurrency },
      });
    }
  } catch (error) {
    console.error(error);
    return { error: "Could not save the credit." };
  }

  revalidateAll();
  return { ok: true };
}

export async function deleteCredit(id: string): Promise<ActionState> {
  const { householdId, role } = await requireHousehold();
  if (!canWrite(role)) return { error: "You have view-only access." };

  try {
    const credit = await prisma.credit.findFirst({ where: { id, householdId } });
    if (!credit) return { error: "Credit not found." };
    await prisma.credit.delete({ where: { id } });
  } catch (error) {
    console.error(error);
    return { error: "Could not delete the credit." };
  }

  revalidateAll();
  return { ok: true };
}

export async function addPayment(creditId: string, amount: string, note?: string): Promise<ActionState> {
  const { householdId, role } = await requireHousehold();
  if (!canWrite(role)) return { error: "You have view-only access." };

  const amountCents = parseToCents(amount);
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return { error: "Enter a valid payment amount greater than zero." };
  }

  const credit = await prisma.credit.findFirst({ where: { id: creditId, householdId } });
  if (!credit) return { error: "Credit not found." };

  const nextPaid = credit.paidCents + amountCents;
  if (nextPaid > credit.totalCents) {
    return { error: "Payment cannot exceed the remaining credit balance." };
  }

  try {
    const recorded = await prisma.$transaction(async (tx) => {
      // Only post against the balance we validated, even if two members pay at once.
      const updated = await tx.credit.updateMany({
        where: { id: creditId, householdId, totalCents: credit.totalCents, paidCents: credit.paidCents },
        data: { paidCents: { increment: amountCents } },
      });
      if (!updated.count) return false;
      await tx.creditPayment.create({
        data: { creditId, amountCents, note: note?.trim() || null },
      });
      return true;
    });
    if (!recorded) return { error: "Credit changed. Refresh and try again." };
  } catch (error) {
    console.error(error);
    return { error: "Could not save the payment." };
  }

  revalidateAll();
  return { ok: true };
}

export async function getCreditPayments(creditId: string) {
  const { householdId } = await requireHousehold();
  const locale = dateLocale(await getLocale());
  const payments = await prisma.creditPayment.findMany({
    where: { creditId, credit: { householdId } },
    select: { id: true, amountCents: true, paidAt: true, note: true },
    orderBy: { paidAt: "desc" },
  });
  return payments.map(({ paidAt, ...payment }) => ({
    ...payment,
    date: format(paidAt, "d MMM yyyy", { locale }),
  }));
}
