// src/lib/availability.ts
// Everything that makes a time unavailable, in one place: Monday visits,
// Microsoft 365 calendar busy times and Calendly bookings. Any configured
// source that fails makes the whole check fail, so the site never offers a
// time it can't verify.
import { DAY_MS, dayStart, type BusyInterval } from "@/lib/appointments";
import { findBookedIntervals } from "@/lib/monday";
import { listMicrosoftBusy, microsoftConfigured } from "@/lib/microsoft";
import { listCalendlyBusy, calendlyConfigured } from "@/lib/calendly";

/** Busy time from every configured source, for the given Belgian calendar dates. */
export async function busyForDates(dates: string[]): Promise<BusyInterval[]> {
  if (dates.length === 0) return [];
  const sorted = [...dates].sort();
  const from = dayStart(sorted[0]);
  const to = dayStart(sorted[sorted.length - 1]) + DAY_MS;

  const sources: Promise<BusyInterval[]>[] = [findBookedIntervals(sorted)];
  if (microsoftConfigured()) sources.push(listMicrosoftBusy(from, to));
  if (calendlyConfigured()) sources.push(listCalendlyBusy(from, to));

  return (await Promise.all(sources)).flat();
}
