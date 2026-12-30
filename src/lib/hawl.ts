import { z } from "zod";

const dayMs = 86_400_000;
const calendar = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
  timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric",
});

function hijri(ms: number) {
  const parts = calendar.formatToParts(ms);
  const part = (name: string) => Number(parts.find(p => p.type === name)?.value);
  return { year: part("year"), month: part("month"), day: part("day") };
}

export function anniversary(start: string) {
  const origin = Date.parse(start);
  const from = hijri(origin);
  // Find the same Hijri month and day, clamping day 30 to a shorter month's end.
  for (let offset = 352; offset <= 357; offset++) {
    const ms = origin + offset * dayMs;
    const to = hijri(ms);
    if (to.year !== from.year + 1 || to.month !== from.month) continue;
    if (to.day === from.day || (to.day === 29 && from.day === 30 && hijri(ms + dayMs).month !== to.month)) {
      return new Date(ms).toISOString().slice(0, 10);
    }
  }
  throw Error("Unable to resolve Hijri anniversary");
}

export function countdown(start: string, today: string) {
  const due = anniversary(start);
  const remaining = (Date.parse(due) - Date.parse(today)) / dayMs;
  const duration = (Date.parse(due) - Date.parse(start)) / dayMs;
  return { due, remaining, percent: Math.min(100, Math.max(0, Math.floor(100 * (duration - remaining) / duration))) };
}

export const preferences = z.object({
  start: z.iso.date().nullable(),
  reset: z.boolean(),
  reminders: z.boolean(),
});

export const paymentSchema = z.object({
  due: z.iso.date(),
  paidOn: z.iso.date(),
  cents: z.number().int().positive().max(999_999_999_999),
});

const state = preferences.extend({
  lastAlert: z.string().nullable(),
  history: z.array(paymentSchema),
});
export type Hawl = z.infer<typeof state>;

// Older trackers only recorded the date of the most recent Nisab crossing.
export function readHawl(settings: unknown, reachedOn: string | null): Hawl {
  return z.object({ hawl: state.optional() }).parse(settings).hawl ??
    { start: reachedOn, reset: false, reminders: false, lastAlert: null, history: [] };
}

export function observeHawl(hawl: Hawl, day: string, reached: boolean | null): Hawl {
  if (reached && !hawl.start) return { ...hawl, start: day, lastAlert: null };
  if (reached === false && hawl.reset && hawl.start && day < anniversary(hawl.start)) {
    return { ...hawl, start: null, lastAlert: null };
  }
  return hawl;
}

export function reminder(hawl: Hawl, day: string) {
  if (!hawl.start || !hawl.reminders) return null;
  const { due, remaining } = countdown(hawl.start, day);
  const days = Math.max(0, remaining);
  const key = due + "/" + days;
  if (![30, 7, 1, 0].includes(days) || hawl.lastAlert === key) return null;
  return { key, days };
}

export function recordPayment(hawl: Hawl, payment: z.infer<typeof paymentSchema>, today: string): Hawl | null {
  if (!hawl.start || anniversary(hawl.start) !== payment.due || payment.paidOn < payment.due ||
      payment.paidOn > today || hawl.history.some(p => p.due === payment.due)) return null;
  return { ...hawl, start: payment.due, lastAlert: null, history: [payment, ...hawl.history] };
}
