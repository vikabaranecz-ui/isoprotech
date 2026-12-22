// src/app/api/appointments/route.ts
// Lists the bookable days for the next two weeks, with busy times marked.
import { NextResponse } from "next/server";
import { appointmentDays, isSlotFree } from "@/lib/appointments";
import { busyForDates } from "@/lib/availability";

export const dynamic = "force-dynamic";

export async function GET() {
  const days = appointmentDays();

  try {
    const busy = await busyForDates(days.map((d) => d.date));
    return NextResponse.json({
      days: days.map((d) => ({
        date: d.date,
        label: d.label,
        slots: d.slots.map((time) => ({
          time,
          available: isSlotFree(d.date, time, busy),
        })),
      })),
    });
  } catch (err) {
    // Without a complete view of the calendars we can't say what is free.
    console.error("[Appointments] availability unavailable:", err);
    return NextResponse.json({ days: [] }, { status: 503 });
  }
}
