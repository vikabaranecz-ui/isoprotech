// src/app/api/booking/slots/route.ts
// Returns available time slots for a given date.
// If MICROSOFT_* env vars are set, real calendar busy slots are excluded.
// Otherwise returns all business-hours slots.

import { NextRequest, NextResponse } from "next/server";

const BUSINESS_HOURS: Record<number, string[]> = {
  1: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Mon
  2: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Tue
  3: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Wed
  4: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Thu
  5: ["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00"], // Fri
  6: ["09:00", "10:00", "11:00"],                                               // Sat
  // 0 = Sun: closed
};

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

async function getBusySlots(dateStr: string): Promise<string[]> {
  const token = await getMsGraphToken();
  const userEmail = process.env.MICROSOFT_USER_EMAIL;
  if (!token || !userEmail) return [];

  const start = `${dateStr}T00:00:00`;
  const end = `${dateStr}T23:59:59`;

  const res = await fetch(
    `https://graph.microsoft.com/v1.0/users/${userEmail}/calendarView?startDateTime=${start}&endDateTime=${end}&$select=start,end,showAs`,
    { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
  );
  const json = await res.json();
  if (!json.value) return [];

  const busy: string[] = [];
  for (const event of json.value) {
    if (event.showAs === "free" || event.showAs === "workingElsewhere") continue;
    // Mark slots that overlap with this event as busy
    const evStart = new Date(event.start.dateTime + "Z");
    const evEnd = new Date(event.end.dateTime + "Z");
    for (const slot of Object.values(BUSINESS_HOURS).flat()) {
      const [h, m] = slot.split(":").map(Number);
      const slotDate = new Date(dateStr + "T" + slot + ":00");
      const slotEnd = new Date(slotDate.getTime() + 60 * 60 * 1000);
      if (slotDate < evEnd && slotEnd > evStart) busy.push(slot);
    }
  }
  return [...new Set(busy)];
}

export async function GET(request: NextRequest) {
  const dateStr = request.nextUrl.searchParams.get("date");
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  const date = new Date(dateStr + "T12:00:00");
  const dow = date.getDay(); // 0=Sun
  const allSlots = BUSINESS_HOURS[dow] ?? [];

  if (allSlots.length === 0) {
    return NextResponse.json({ slots: [] });
  }

  // Filter out past slots for today
  const today = new Date().toISOString().split("T")[0];
  let slots = allSlots;
  if (dateStr === today) {
    const nowH = new Date().getHours();
    const nowM = new Date().getMinutes();
    slots = allSlots.filter((s) => {
      const [h, m] = s.split(":").map(Number);
      return h > nowH || (h === nowH && m > nowM + 30);
    });
  }

  const busy: string[] = await getBusySlots(dateStr).catch(() => []);
  const available = slots.filter((s) => !busy.includes(s));

  return NextResponse.json({ slots: available });
}
