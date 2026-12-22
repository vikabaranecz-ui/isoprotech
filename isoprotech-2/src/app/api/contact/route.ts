// src/app/api/contact/route.ts
import { NextRequest, NextResponse } from "next/server";
import { validateContactForm } from "@/lib/form";
import { brusselsToEpoch, isBookableSlot, isSlotFree, toMondayDateTime } from "@/lib/appointments";
import { busyForDates } from "@/lib/availability";
import { COLUMN, LEADS_BOARD_ID, mondayRequest } from "@/lib/monday";
import { createMicrosoftVisit, microsoftConfigured } from "@/lib/microsoft";

const SERVICE_TO_MONDAY: Record<string, string> = {
  gevelwerken: "gevelwerken",
  dakwerken: "dakwerken",
  asbestverwijdering: "asbestverwijdering",
};

/** Index of the "Visit planned" label in the Detail status column. */
const STATUS_VISIT_PLANNED = 15;

const submissions = new Map<string, number[]>();
const RATE_LIMIT = 3;
const RATE_WINDOW = 600_000;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (submissions.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW);
  submissions.set(ip, recent);
  return recent.length >= RATE_LIMIT;
}

function recordSubmission(ip: string) {
  const history = submissions.get(ip) ?? [];
  history.push(Date.now());
  submissions.set(ip, history);
}

interface LeadInput {
  name: string;
  email: string;
  phone: string;
  region: string;
  service: string;
  message: string;
  appointment?: { date: string; time: string }; // Belgian local, validated before this point
}

async function createMondayLead(data: LeadInput) {
  const mondayService = SERVICE_TO_MONDAY[data.service];
  const today = new Date().toISOString().split("T")[0];

  const columnValues: Record<string, unknown> = {
    lead_email: { email: data.email, text: data.email },
    lead_phone: { phone: data.phone, countryShortName: "BE" },
    text_mm27fswx: data.region,
    text_mm27ak9k: data.message || "",
    date_mm2ez375: { date: today },
    color_mkyb8krc: { index: 105 },
  };

  if (mondayService) {
    columnValues.dropdown_mm27rsb6 = { labels: [mondayService] };
  }

  if (data.appointment) {
    const { date, time } = data.appointment;
    const [y, m, d] = date.split("-");
    columnValues[COLUMN.appointment] = toMondayDateTime(date, time);
    columnValues[COLUMN.actionType] = { labels: ["Visit"] };
    columnValues[COLUMN.status] = { index: STATUS_VISIT_PLANNED };
    columnValues[COLUMN.nextStep] = `Afspraak ingepland: ${d}-${m}-${y} om ${time}`;
  }

  const query = `
    mutation ($boardId: ID!, $itemName: String!, $columnValues: JSON!) {
      create_item(board_id: $boardId, item_name: $itemName, column_values: $columnValues) {
        id
      }
    }
  `;

  const result = await mondayRequest<{ create_item: { id: string } }>(query, {
    boardId: LEADS_BOARD_ID,
    itemName: data.name,
    columnValues: JSON.stringify(columnValues),
  });
  return result.create_item.id;
}

/** Mirror a booked visit into the Microsoft calendar. The Monday lead is the record, so a failure is logged, not returned. */
async function mirrorToMicrosoft(data: LeadInput & { appointment: { date: string; time: string } }) {
  if (!microsoftConfigured()) return;
  try {
    const start = brusselsToEpoch(data.appointment.date, data.appointment.time);
    const details = [
      `Telefoon: ${data.phone}`,
      `E-mail: ${data.email}`,
      `Gemeente: ${data.region || "-"}`,
      `Type werken: ${data.service}`,
      "",
      data.message || "",
    ].join("\n");
    await createMicrosoftVisit(start, `Inspectie: ${data.name}`, details);
  } catch (err) {
    console.error("[Contact] Microsoft calendar not updated:", err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: "Te veel aanvragen. Probeer het later opnieuw." },
        { status: 429 }
      );
    }

    const body = await request.json();

    if (body.website && body.website.length > 0) {
      return NextResponse.json({ success: true });
    }

    const result = validateContactForm(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Validatiefout", fieldErrors: result.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const data = result.data;

    // Optional appointment: it must be an offered slot that no calendar shows as busy.
    let appointment: { date: string; time: string } | undefined;
    if (data.appointmentDate || data.appointmentTime) {
      const { appointmentDate: date, appointmentTime: time } = data;
      if (!date || !time || !isBookableSlot(date, time)) {
        return NextResponse.json(
          { error: "Dit moment is niet (meer) beschikbaar. Kies een ander moment." },
          { status: 409 }
        );
      }

      let busy;
      try {
        busy = await busyForDates([date]);
      } catch (err) {
        // Can't verify the slot, so don't book it. The visitor is asked to call instead.
        console.error("[Contact] availability check failed:", err);
        return NextResponse.json(
          { error: "We kunnen de agenda nu niet controleren." },
          { status: 503 }
        );
      }
      if (!isSlotFree(date, time, busy)) {
        return NextResponse.json(
          { error: "Dit moment is net bezet. Kies een ander moment." },
          { status: 409 }
        );
      }
      appointment = { date, time };
    }

    const lead: LeadInput = {
      name: data.name,
      email: data.email,
      phone: data.phone,
      region: data.region ?? "",
      service: data.service,
      message: data.message ?? "",
      appointment,
    };
    await createMondayLead(lead);
    if (appointment) await mirrorToMicrosoft({ ...lead, appointment });

    recordSubmission(ip);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Contact] Monday error:", err);
    return NextResponse.json(
      { error: "Er is een fout opgetreden. Probeer het opnieuw." },
      { status: 500 }
    );
  }
}
