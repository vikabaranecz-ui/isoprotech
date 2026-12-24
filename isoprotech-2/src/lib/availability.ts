// src/lib/availability.ts
// What makes a time unavailable: the Microsoft 365 calendar (required) and
// the visits already on the Monday board. If the calendar can't be read,
// nothing is offered online, so the site never offers a time it can't verify.
import { DAY_MS, dayStart, type BusyInterval } from "@/lib/appointments";
import { findBookedIntervals } from "@/lib/monday";
import { listMicrosoftBusy, microsoftConfigured } from "@/lib/microsoft";

/** Busy time for the given Belgian calendar dates, from the calendar and Monday. */
export async function busyForDates(dates: string[]): Promise<BusyInterval[]> {
  if (dates.length === 0) return [];
  if (!microsoftConfigured()) throw new Error("Microsoft calendar is not configured");

  const sorted = [...dates].sort();
  const from = dayStart(sorted[0]);
  const to = dayStart(sorted[sorted.length - 1]) + DAY_MS;

  const [visits, calendar] = await Promise.all([
    findBookedIntervals(sorted),
    listMicrosoftBusy(from, to),
  ]);
  return [...visits, ...calendar];
}
