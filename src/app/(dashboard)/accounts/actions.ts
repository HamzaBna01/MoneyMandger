"use server";

import { revalidatePath, updateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireHousehold, canWrite } from "@/lib/session";
import { accountSchema } from "@/lib/validations";
import { parseToCents } from "@/lib/money";

export interface ActionState {
  ok?: boolean;
  error?: string;
}

function revalidate(householdId: string) {
  updateTag("accounts:" + householdId);
  for (const p of ["/", "/accounts", "/transactions", "/reports", "/savings", "/settings", "/credits"]) {
    revalidatePath(p);
  }
}

export async function saveAccount(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const { householdId, household, role } = await requireHousehold();
  if (!canWrite(role)) return { error: "You have view-only access." };

  const parsed = accountSchema.safeParse({
    id: (formData.get("id") as string) || undefined,
    name: formData.get("name"),
    type: formData.get("type"),
    amount: formData.get("amount"),
    cardDesign: formData.get("cardDesign") ?? undefined,
    cardNetwork: formData.get("cardNetwork") ?? undefined,
    cardNetworkName: formData.get("cardNetworkName") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const balanceCents = parseToCents(parsed.data.amount);
  if (!Number.isFinite(balanceCents)) {
    return { error: "Enter a valid balance." };
  }

  const { cardDesign, cardNetwork, cardNetworkName } = parsed.data;
  const appearance = {
    cardDesign,
    cardNetwork,
    ...(cardNetwork && { cardNetworkName: cardNetwork === "Other" ? cardNetworkName : null }),
  };

  const isPrimary = formData.get("isPrimary") === "1";

  try {
    if (parsed.data.id) {
      const owned = await prisma.account.findFirst({
        where: { id: parsed.data.id, householdId },
      });
      if (!owned) return { error: "Account not found." };
      // When marking this account primary, clear the flag on the others first
      // so at most one account per household is ever the main one.
      await prisma.$transaction([
        ...(isPrimary
          ? [
              prisma.account.updateMany({
                where: { householdId, isPrimary: true, id: { not: parsed.data.id } },
                data: { isPrimary: false },
              }),
            ]
          : []),
        prisma.account.update({
          where: { id: parsed.data.id },
          data: { name: parsed.data.name, type: parsed.data.type, balanceCents, isPrimary, ...appearance },
        }),
      ]);
    } else {
      await prisma.$transaction(async (tx) => {
        if (isPrimary) {
          await tx.account.updateMany({
            where: { householdId, isPrimary: true },
            data: { isPrimary: false },
          });
        }
        await tx.account.create({
          data: {
            householdId,
            name: parsed.data.name,
            type: parsed.data.type,
            balanceCents,
            currency: household.baseCurrency,
            isPrimary,
            ...appearance,
          },
        });
      });
    }
  } catch (e) {
    console.error(e);
    return { error: "Could not save the account." };
  }

  revalidate(householdId);
  return { ok: true };
}

export async function deleteAccount(id: string): Promise<ActionState> {
  const { householdId, role } = await requireHousehold();
  if (!canWrite(role)) return { error: "You have view-only access." };

  const owned = await prisma.account.findFirst({ where: { id, householdId } });
  if (!owned) return { error: "Account not found." };

  try {
    // Transactions on this account cascade-delete with it.
    await prisma.account.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { error: "Could not delete the account." };
  }

  revalidate(householdId);
  return { ok: true };
}
