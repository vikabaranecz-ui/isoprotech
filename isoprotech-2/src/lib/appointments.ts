// src/lib/appointments.ts
// Appointment slots offered in the contact form. Pure helpers, used by the
// availability endpoint, the contact endpoint and the slot picker.

/** Visitors and the team both think in Belgian time. */
export const APPOINTMENT_TZ = "Europe/Brussels";

/** How many days ahead visitors can book (starting tomorrow). */
const WINDOW_DAYS = 14;

const WEEKDAY_SLOTS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"];
const SATURDAY_SLOTS = ["09:00", "10:00", "11:00", "12:00", "13:00"];

/** Length of one visit. A booking blocks every slot it overlaps. */
const VISIT_MINUTES = 60;

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** True when a visit at `time` overlaps none of the already booked times on that day. */
export function isSlotFree(time: string, bookedTimes: string[]): boolean {
  const start = toMinutes(time);
  return bookedTimes.every((booked) => {
    const bookedStart = toMinutes(booked);
    return bookedStart + VISIT_MINUTES <= start || bookedStart >= start + VISIT_MINUTES;
  });
}

/** Start times for a 1-hour visit. Sunday: closed. */
function slotsFor(weekday: number): string[] {
  if (weekday >= 1 && weekday <= 5) return WEEKDAY_SLOTS;
  if (weekday === 6) return SATURDAY_SLOTS;
  return [];
}

interface BrusselsParts {
  y: number;
  m: number;
  d: number;
  h: number;
  min: number;
  s: number;
}

function brusselsParts(ms: number): BrusselsParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: APPOINTMENT_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    y: get("year"),
    m: get("month"),
    d: get("day"),
    h: get("hour") % 24, // some engines report midnight as 24
    min: get("minute"),
    s: get("second"),
  };
}

/** Brussels UTC offset in ms at the given instant (+1h in winter, +2h in summer). */
function offsetMs(ms: number): number {
  const whole = Math.floor(ms / 1000) * 1000;
  const p = brusselsParts(whole);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - whole;
}

export interface AppointmentDay {
  date: string; // "YYYY-MM-DD", Belgian calendar date
  label: string; // e.g. "dinsdag 12 januari"
  slots: string[];
}

/** The bookable days and their slots for the next WINDOW_DAYS days. */
export function appointmentDays(now: Date = new Date()): AppointmentDay[] {
  const today = brusselsParts(now.getTime());
  const todayUtc = Date.UTC(today.y, today.m - 1, today.d);
  const labelFormat = new Intl.DateTimeFormat("nl-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

  const days: AppointmentDay[] = [];
  for (let i = 1; i <= WINDOW_DAYS; i++) {
    const day = new Date(todayUtc + i * 86_400_000);
    const date = day.toISOString().slice(0, 10);
    const slots = slotsFor(day.getUTCDay());
    if (slots.length === 0 || publicHolidays(day.getUTCFullYear()).has(date)) continue;
    days.push({ date, label: labelFormat.format(day), slots });
  }
  return days;
}

/** Belgian public holidays ("YYYY-MM-DD") for a year: fixed dates plus Easter-based ones. */
function publicHolidays(year: number): Set<string> {
  const fixed = ["01-01", "05-01", "07-21", "08-15", "11-01", "11-11", "12-25"];
  const dates = fixed.map((md) => `${year}-${md}`);

  // Easter Sunday (anonymous Gregorian algorithm)
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const dayOfMonth = ((h + l - 7 * m + 114) % 31) + 1;
  const easter = Date.UTC(year, month - 1, dayOfMonth);

  // Easter Monday (+1), Ascension (+39), Whit Monday (+50)
  for (const offset of [1, 39, 50]) {
    dates.push(new Date(easter + offset * 86_400_000).toISOString().slice(0, 10));
  }
  return new Set(dates);
}

/** True when the date and time are one of the offered slots. */
export function isBookableSlot(date: string, time: string, now?: Date): boolean {
  return appointmentDays(now).some((d) => d.date === date && d.slots.includes(time));
}

/** Convert a Belgian local date and time to the UTC pair Monday stores. */
export function toMondayDateTime(date: string, time: string): { date: string; time: string } {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const localAsUtc = Date.UTC(y, m - 1, d, hh, mm);
  const utc = localAsUtc - offsetMs(localAsUtc - offsetMs(localAsUtc));
  const iso = new Date(utc).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 19) };
}
