export const reminderOptions = [1, 3, 7] as const;

// Credit due dates are calendar days stored at midnight UTC.
export function reminderWindow(days: number, now = new Date()) {
  const gte = new Date(now.toISOString().slice(0, 10));
  const lt = new Date(gte);
  if (days > 0) lt.setUTCDate(lt.getUTCDate() + days + 1);
  return { gte, lt };
}
