// src/app/api/booking/slots/route.ts
// Returns available time slots for a given date.
// Slot labels are Brussels wall-clock times (the business's local time).
// If MICROSOFT_* env vars are set, real calendar busy slots are excluded.
// Otherwise returns all business-hours slots.

import { NextRequest, NextResponse } from "next/server";

const TZ = "Europe/Brussels";
const SLOT_MINUTES = 60;
const MIN_NOTICE_MS = 30 * 60 * 1000;

const BUSINESS_HOURS: Record<number, string[]> = {
  1: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Mon
  2: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Tue
  3: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Wed
  4: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Thu
  5: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Fri
  6: ["09:00", "10:00", "11:00"],                                               // Sat
  // 0 = Sun: closed
};

/**
 * Converts a Brussels wall-clock time (dateStr + "HH:MM") into the real UTC instant.
 * Handles CET (+01:00) and CEST (+02:00) automatically.
 */
function brusselsToInstant(dateStr: string, time: string): Date {
  const guess = new Date(`${dateStr}T${time}:00Z`); // treat as UTC first
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(guess);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asIfUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  const offsetMs = asIfUtc - guess.getTime(); // Brussels offset at that moment
  return new Date(guess.getTime() - offsetMs);
}

async function getMsGraphToken(): Promise<string | null> {
  const { MICROSOFT_TENANT_ID, MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET } = process.env;
  if (!MICROSOFT_TENANT_ID || !MICROSOFT_CLIENT_ID || !MICROSOFT_CLIENT_SECRET) return null;

  const res = await fetch(
    `https://login.microsoftonline.com/${MICROSOFT_TENANT_ID}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: MICROSOFT_CLIENT_ID,
        client_secret: MICROSOFT_CLIENT_SECRET,
        scope: "https://graph.microsoft.com/.default",
      }),
    }
  );
  const json = await res.json();
  return json.access_token ?? null;
}

async function getBusySlots(dateStr: string, slots: string[]): Promise<string[]> {
  const token = await getMsGraphToken();
  const userEmail = process.env.MICROSOFT_USER_EMAIL;
  if (!token || !userEmail || slots.length === 0) return [];

  // Query the whole Brussels day, as UTC instants.
  const dayStart = brusselsToInstant(dateStr, "00:00");
  const dayEnd = brusselsToInstant(dateStr, "23:59");

  const params = new URLSearchParams({
    startDateTime: dayStart.toISOString(),
    endDateTime: dayEnd.toISOString(),
    $select: "start,end,showAs",
  });

  const res = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(userEmail)}/calendarView?${params}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        // Ask Graph to return times in UTC so they can be compared with our instants.
        Prefer: 'outlook.timezone="UTC"',
      },
    }
  );
  const json = await res.json();
  if (!json.value) return [];

  // Pre-compute each slot's UTC interval once.
  const slotIntervals = slots.map((slot) => {
    const start = brusselsToInstant(dateStr, slot);
    return { slot, start, end: new Date(start.getTime() + SLOT_MINUTES * 60 * 1000) };
  });

  const busy = new Set<string>();
  for (const event of json.value) {
    if (event.showAs === "free" || event.showAs === "workingElsewhere") continue;
    // With Prefer UTC, Graph returns e.g. "2026-12-22T08:00:00.0000000" (no offset) = UTC.
    const evStart = new Date(event.start.dateTime.slice(0, 19) + "Z");
    const evEnd = new Date(event.end.dateTime.slice(0, 19) + "Z");
    for (const s of slotIntervals) {
      if (s.start < evEnd && s.end > evStart) busy.add(s.slot);
    }
  }
  return [...busy];
}

export async function GET(request: NextRequest) {
  const dateStr = request.nextUrl.searchParams.get("date");
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  // Noon UTC is the same calendar date in Brussels, so getUTCDay is safe here.
  const dow = new Date(`${dateStr}T12:00:00Z`).getUTCDay(); // 0=Sun
  const allSlots = BUSINESS_HOURS[dow] ?? [];

  if (allSlots.length === 0) {
    return NextResponse.json({ slots: [] });
  }

  // Drop slots that start less than MIN_NOTICE_MS from now (works for any date, in real time).
  const now = Date.now();
  const futureSlots = allSlots.filter(
    (s) => brusselsToInstant(dateStr, s).getTime() > now + MIN_NOTICE_MS
  );

  const busy: string[] = await getBusySlots(dateStr, futureSlots).catch(() => []);
  const available = futureSlots.filter((s) => !busy.includes(s));

  return NextResponse.json({ slots: available });
}
