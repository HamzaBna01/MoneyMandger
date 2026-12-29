import { unstable_cache } from "next/cache";
import { prisma } from "./prisma";

// Only cache dropdown metadata. Callers resolve the live membership first.
export function accountOptions(householdId: string) {
  return unstable_cache(
    () => prisma.account.findMany({
      where: { householdId }, select: { id: true, name: true }, orderBy: { name: "asc" },
    }),
    ["account-options", householdId],
    { tags: ["accounts:" + householdId], revalidate: 60 },
  )();
}

export function categoryOptions(householdId: string) {
  return unstable_cache(
    () => prisma.category.findMany({
      where: { householdId }, select: { id: true, name: true, kind: true, icon: true }, orderBy: { name: "asc" },
    }),
    ["category-options", householdId],
    { tags: ["categories:" + householdId], revalidate: 60 },
  )();
}
