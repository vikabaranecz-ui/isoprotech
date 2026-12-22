// src/app/api/appointments/route.ts
// Lists the bookable days for the next two weeks, with booked slots marked.
import { NextResponse } from "next/server";
import { appointmentDays, isSlotFree } from "@/lib/appointments";
import { findBookedTimes } from "@/lib/monday";

export const dynamic = "force-dynamic";

export async function GET() {
  const days = appointmentDays();

  try {
    const booked = await findBookedTimes(days.map((d) => d.date));
    return NextResponse.json({
      days: days.map((d) => {
        const bookedToday = booked.get(d.date) ?? [];
        return {
          date: d.date,
          label: d.label,
          slots: d.slots.map((time) => ({
            time,
            available: isSlotFree(time, bookedToday),
          })),
        };
      }),
    });
  } catch (err) {
    // Without the board we can't tell what is free, so offer no slots.
    console.error("[Appointments] availability unavailable:", err);
    return NextResponse.json({ days: [] }, { status: 503 });
  }
}
