import { addDays, addWeeks, addMonths, addYears } from "date-fns";
import type { Cadence } from "@prisma/client";

export function advance(date: Date, cadence: Cadence): Date {
  switch (cadence) {
    case "DAILY":
      return addDays(date, 1);
    case "WEEKLY":
      return addWeeks(date, 1);
    case "MONTHLY":
      return addMonths(date, 1);
    case "YEARLY":
      return addYears(date, 1);
  }
}
