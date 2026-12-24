export interface BudgetCategory {
  id: string;
  name: string;
  icon: string;
  spentCents: number;
  limitCents: number | null;
}

export type LimitedCategory = BudgetCategory & { limitCents: number };

export function groupBudgets(categories: BudgetCategory[]) {
  const budgets: LimitedCategory[] = [];
  const unbudgeted: BudgetCategory[] = [];
  let spent = 0;
  let limit = 0;
  let unbudgetedSpent = 0;
  for (const category of categories) {
    const { spentCents, limitCents } = category;
    if (limitCents !== null && limitCents > 0) {
      budgets.push({ ...category, limitCents });
      spent += spentCents;
      limit += limitCents;
    } else {
      unbudgeted.push(category);
      unbudgetedSpent += spentCents;
    }
  }
  budgets.sort((a, b) => b.spentCents / b.limitCents - a.spentCents / a.limitCents);
  unbudgeted.sort((a, b) => b.spentCents - a.spentCents);
  return { budgets, unbudgeted, spent, limit, unbudgetedSpent };
}

export function budgetUsage(spent: number, limit: number) {
  const percent = limit > 0 ? (spent * 100) / limit : 0;
  const status = spent > limit ? "overLimit" : spent === limit && limit > 0 ? "atLimit"
    : percent >= 80 ? "nearLimit" : "onTrack";
  // Keep the displayed percentage on the correct side of each status threshold.
  const label = percent > 999 ? ">999%"
    : percent > 0 && percent < 1 ? "<1%" : percent > 100 && percent < 101 ? ">100%"
    : `${Math.floor(percent)}%`;
  return { status, label, fill: Math.min(percent, 100), remaining: limit - spent } as const;
}
