// src/app/api/contact/route.ts
import { NextRequest, NextResponse } from "next/server";
import { validateContactForm } from "@/lib/form";
import { brusselsToEpoch, isBookableSlot, isSlotFree, overlapCount, toMondayDateTime } from "@/lib/appointments";
import { busyForDates } from "@/lib/availability";
import { COLUMN, LEADS_BOARD_ID, mondayRequest } from "@/lib/monday";
import { createMicrosoftVisit, deleteMicrosoftVisit } from "@/lib/microsoft";
import { sendBookingEmails } from "@/lib/confirmation";

const SERVICE_TO_MONDAY: Record<string, string> = {
  gevelwerken: "gevelwerken",
  dakwerken: "dakwerken",
  asbestverwijdering: "asbestverwijdering",
};

/** Labels set on the Leads board when a visit is booked. */
const STATUS_VISIT_PLANNED = "Visit planned"; // "Detail status" label
const LEAD_SOURCE_WEB = "Web"; // "Lead Source" label for website submissions

/** Monday's phone column accepts digits only. Normalise a Belgian number to "32…". */
function toBelgianPhone(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0032")) d = d.slice(2);
  else if (d.startsWith("0")) d = "32" + d.slice(1);
  else if (!d.startsWith("32")) d = "32" + d;
  return d;
}

const submissions = new Map<string, number[]>();
const RATE_LIMIT = 3;
const RATE_WINDOW = 600_000;

const SLOT_TAKEN = "Dit moment is net bezet. Kies een ander moment.";
const CALENDAR_DOWN = "We kunnen de agenda nu niet bijwerken. Bel ons om uw afspraak vast te leggen.";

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
    lead_phone: { phone: toBelgianPhone(data.phone), countryShortName: "BE" },
    text_mm27fswx: data.region,
    text_mm27ak9k: data.message || "",
    date_mm2ez375: { date: today },
    color_mkyb8krc: { label: LEAD_SOURCE_WEB },
  };

  if (mondayService) {
    columnValues.dropdown_mm27rsb6 = { labels: [mondayService] };
  }

  if (data.appointment) {
    const { date, time } = data.appointment;
    const [y, m, d] = date.split("-");
    columnValues[COLUMN.appointment] = toMondayDateTime(date, time);
    columnValues[COLUMN.actionType] = { labels: ["Visit"] };
    columnValues[COLUMN.status] = { label: STATUS_VISIT_PLANNED };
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

function visitDetails(data: LeadInput): string {
  return [
    `Telefoon: ${data.phone}`,
    `E-mail: ${data.email}`,
    `Gemeente: ${data.region || "-"}`,
    `Type werken: ${data.service}`,
    "",
    data.message || "",
  ].join("\n");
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
    const lead: LeadInput = {
      name: data.name,
      email: data.email,
      phone: data.phone,
      region: data.region ?? "",
      service: data.service,
      message: data.message ?? "",
    };

    // Optional visit. The calendar is the source of truth: the slot is checked,
    // the calendar entry is created, then checked again, so two visitors
    // can't both get the same time.
    let visitId: string | undefined;
    if (data.appointmentDate || data.appointmentTime) {
      const { appointmentDate: date, appointmentTime: time } = data;
      if (!date || !time || !isBookableSlot(date, time)) {
        return NextResponse.json(
          { error: "Dit moment is niet (meer) beschikbaar. Kies een ander moment." },
          { status: 409 }
        );
      }

      try {
        const busy = await busyForDates([date]);
        if (!isSlotFree(date, time, busy)) {
          return NextResponse.json({ error: SLOT_TAKEN }, { status: 409 });
        }

        visitId = await createMicrosoftVisit(
          brusselsToEpoch(date, time),
          `Plaatsbezoek: ${data.name}`,
          visitDetails(lead)
        );

        const after = await busyForDates([date]);
        if (overlapCount(date, time, after) > 1) {
          // Someone else took the same moment at the same time: give this one back.
          await deleteMicrosoftVisit(visitId).catch((err) => console.error("[Contact] rollback failed:", err));
          return NextResponse.json({ error: SLOT_TAKEN }, { status: 409 });
        }
      } catch (err) {
        console.error("[Contact] calendar booking failed:", err);
        if (visitId) await deleteMicrosoftVisit(visitId).catch(() => undefined);
        return NextResponse.json({ error: CALENDAR_DOWN }, { status: 503 });
      }

      lead.appointment = { date, time };
    }

    // The lead is written after the calendar entry. If it fails, the entry is removed again.
    try {
      await createMondayLead(lead);
    } catch (err) {
      if (visitId) await deleteMicrosoftVisit(visitId).catch(() => undefined);
      throw err;
    }

    if (lead.appointment) {
      await sendBookingEmails({ ...lead, appointment: lead.appointment });
    }

    recordSubmission(ip);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Contact] error:", err);
    return NextResponse.json(
      { error: "Er is een fout opgetreden. Probeer het opnieuw." },
      { status: 500 }
    );
  }
}
