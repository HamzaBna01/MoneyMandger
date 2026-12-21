import {
  addDays,
  startOfISOWeek,
  startOfMonth,
  endOfMonth,
  subMonths,
  format,
  parse,
} from "date-fns";
import type { Locale as DateFnsLocale } from "date-fns";

/** "2026-06" string for the current month. */
export function currentMonthKey(): string {
  return format(new Date(), "yyyy-MM");
}

/** Parse a "yyyy-MM" key (falling back to current month) into start/end Dates. */
export function monthRange(key?: string): { start: Date; end: Date; key: string } {
  const base = key ? parse(key + "-01", "yyyy-MM-dd", new Date()) : new Date();
  const valid = isNaN(base.getTime()) ? new Date() : base;
  return {
    start: startOfMonth(valid),
    end: endOfMonth(valid),
    key: format(valid, "yyyy-MM"),
  };
}

/** Reports and transaction drill-downs share one period key. Weeks start on Monday. */
export function reportRange(value: string | undefined, locale: DateFnsLocale) {
  const match = /^(week|day)-(\d{4}-\d{2}-\d{2})$/.exec(value ?? "");
  if (match) {
    const date = parse(match[2], "yyyy-MM-dd", new Date());
    if (!isNaN(date.getTime())) {
      const weekly = match[1] === "week";
      const start = weekly ? startOfISOWeek(date) : date;
      const end = new Date(addDays(start, weekly ? 7 : 1).getTime() - 1);
      const label = format(end, "d MMM yyyy", { locale });
      return {
        start, end,
        key: match[1] + "-" + format(start, "yyyy-MM-dd"),
        label: weekly ? format(start, "d MMM", { locale }) + " – " + label : label,
        cadence: weekly ? "WEEKLY" as const : "DAILY" as const,
      };
    }
  }
  const range = monthRange(value);
  return { ...range, cadence: "MONTHLY" as const, label: monthLabel(range.key, locale) };
}

/** Start/end Dates for the month before `key` (or before the current month). */
export function previousMonthRange(key?: string): { start: Date; end: Date } {
  const { start } = monthRange(key);
  const prev = subMonths(start, 1);
  return { start: startOfMonth(prev), end: endOfMonth(prev) };
}

export function monthLabel(key: string, locale?: DateFnsLocale): string {
  const d = parse(key + "-01", "yyyy-MM-dd", new Date());
  return isNaN(d.getTime()) ? key : format(d, "MMMM yyyy", { locale });
}

/** The last `count` month keys, oldest first (for report axes / selectors). */
export function recentMonthKeys(count = 6): string[] {
  const now = new Date();
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(format(subMonths(now, i), "yyyy-MM"));
  }
  return keys;
}
