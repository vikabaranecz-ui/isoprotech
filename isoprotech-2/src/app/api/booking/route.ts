// src/app/api/booking/route.ts
// Processes a booking: creates a Monday.com lead + calendar event + sends confirmation email.

import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

const MONDAY_API = "https://api.monday.com/v2";
const BOARD_ID = process.env.MONDAY_BOARD_ID ?? "5094302330";

const SERVICE_LABELS: Record<string, string> = {
  dakisolatie: "Dakisolatie",
  gevelisolatie: "Gevelisolatie",
  asbestverwijdering: "Asbestverwijdering",
  "ramen-deuren": "Ramen & deuren",
};

interface BookingPayload {
  service: string;
  date: string;      // YYYY-MM-DD
  time: string;      // HH:MM
  name: string;
  phone: string;
  email: string;
  address: string;
  postcode: string;
  city: string;
}

function validate(body: unknown): BookingPayload | null {
  const b = body as Record<string, string>;
  if (
    !b.service || !b.date || !b.time ||
    !b.name || !b.phone || !b.email ||
    !b.address || !b.postcode || !b.city
  ) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date)) return null;
  if (!/^\d{2}:\d{2}$/.test(b.time)) return null;
  return b as unknown as BookingPayload;
}

async function createMondayLead(data: BookingPayload) {
  const token = process.env.MONDAY_API_TOKEN;
  if (!token) return null;

  const columnValues = JSON.stringify({
    lead_email: { email: data.email, text: data.email },
    lead_phone: { phone: data.phone, countryShortName: "BE" },
    text_mm27fswx: `${data.address}, ${data.postcode} ${data.city}`,
    text_mm27ak9k: `Afspraak: ${data.date} om ${data.time}`,
    date_mm2ez375: { date: data.date },
    color_mkyb8krc: { index: 105 },
    dropdown_mm27rsb6: { labels: [data.service] },
  });

  const query = `
    mutation ($boardId: ID!, $itemName: String!, $columnValues: JSON!) {
      create_item(board_id: $boardId, item_name: $itemName, column_values: $columnValues) { id }
    }`;

  const res = await fetch(MONDAY_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
      "API-Version": "2024-01",
    },
    body: JSON.stringify({ query, variables: { boardId: BOARD_ID, itemName: data.name, columnValues } }),
  });
  const json = await res.json();
  return json?.data?.create_item?.id ?? null;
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

async function createCalendarEvent(data: BookingPayload) {
  const token = await getMsGraphToken();
  const userEmail = process.env.MICROSOFT_USER_EMAIL;
  if (!token || !userEmail) return;

  const startDT = `${data.date}T${data.time}:00`;
  const [h, m] = data.time.split(":").map(Number);
  const endH = String(h + 1).padStart(2, "0");
  const endDT = `${data.date}T${endH}:${String(m).padStart(2, "0")}:00`;

  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(userEmail)}/events`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      subject: `Inspectie – ${SERVICE_LABELS[data.service] ?? data.service} – ${data.name}`,
      body: { contentType: "text", content: `Klant: ${data.name}\nTel: ${data.phone}\nE-mail: ${data.email}\nAdres: ${data.address}, ${data.postcode} ${data.city}\nDienst: ${SERVICE_LABELS[data.service] ?? data.service}` },
      start: { dateTime: startDT, timeZone: "Europe/Brussels" },
      end: { dateTime: endDT, timeZone: "Europe/Brussels" },
      location: { displayName: `${data.address}, ${data.postcode} ${data.city}` },
      attendees: [{ emailAddress: { address: data.email, name: data.name }, type: "required" }],
    }),
  });
  // Throw so the failure shows up in the logs (Promise.allSettled would otherwise hide it).
  if (!res.ok) {
    throw new Error(`Outlook event failed (${res.status}): ${await res.text()}`);
  }
}

async function sendConfirmationEmail(data: BookingPayload) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL ?? "afspraken@isoprotech.be";
  const toEmail = process.env.RESEND_NOTIFY_EMAIL ?? "info@isoprotech.be";
  if (!apiKey) return;

  const resend = new Resend(apiKey);
  const serviceLabel = SERVICE_LABELS[data.service] ?? data.service;
  const dateFormatted = new Date(data.date + "T12:00:00").toLocaleDateString("nl-BE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // Confirmation to customer
  await resend.emails.send({
    from: `ISOPROTECH <${fromEmail}>`,
    to: data.email,
    subject: `✅ Bevestiging inspectie – ${dateFormatted} om ${data.time}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#1a1a2e">
        <div style="background:#0f766e;padding:32px 24px;border-radius:12px 12px 0 0">
          <h1 style="color:white;margin:0;font-size:24px">ISOPROTECH</h1>
        </div>
        <div style="background:#fff;padding:32px 24px;border:1px solid #e5e7eb;border-top:none">
          <h2 style="color:#0f766e;margin-top:0">Uw afspraak is bevestigd!</h2>
          <p style="color:#4b5563">Beste ${data.name},</p>
          <p style="color:#4b5563">Wij bevestigen uw gratis inspectie-afspraak bij ISOPROTECH.</p>
          <div style="background:#f0fdf4;border-left:4px solid #0f766e;padding:16px 20px;border-radius:0 8px 8px 0;margin:24px 0">
            <p style="margin:0 0 8px;font-weight:bold;color:#0f766e">Afspraakdetails</p>
            <p style="margin:4px 0;color:#374151">📅 <strong>${dateFormatted}</strong> om <strong>${data.time}</strong></p>
            <p style="margin:4px 0;color:#374151">🔧 Dienst: <strong>${serviceLabel}</strong></p>
            <p style="margin:4px 0;color:#374151">📍 Adres: <strong>${data.address}, ${data.postcode} ${data.city}</strong></p>
          </div>
          <p style="color:#4b5563">Een van onze specialisten komt ter plaatse voor een gratis en vrijblijvende inspectie. U ontvangt nadien een gedetailleerde offerte.</p>
          <p style="color:#4b5563">Heeft u vragen? Neem gerust contact op:</p>
          <p style="color:#4b5563">📞 <a href="tel:+32475330317" style="color:#f97316">+32 475 33 03 17</a><br>✉️ <a href="mailto:info@isoprotech.be" style="color:#f97316">info@isoprotech.be</a></p>
          <p style="color:#9ca3af;font-size:13px;margin-top:32px">ISOPROTECH · Isolatie & Renovatie · Antwerpen en omgeving</p>
        </div>
      </div>
    `,
  });

  // Notification to isoprotech
  await resend.emails.send({
    from: `Afspraken <${fromEmail}>`,
    to: toEmail,
    subject: `📅 Nieuwe afspraak: ${data.name} – ${dateFormatted} ${data.time}`,
    html: `
      <div style="font-family:sans-serif;max-width:500px;color:#1a1a2e">
        <h2 style="color:#0f766e">Nieuwe afspraak via website</h2>
        <table style="border-collapse:collapse;width:100%">
          <tr><td style="padding:8px 0;color:#6b7280;width:120px">Klant</td><td style="font-weight:bold">${data.name}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280">Telefoon</td><td><a href="tel:${data.phone}">${data.phone}</a></td></tr>
          <tr><td style="padding:8px 0;color:#6b7280">E-mail</td><td><a href="mailto:${data.email}">${data.email}</a></td></tr>
          <tr><td style="padding:8px 0;color:#6b7280">Adres</td><td>${data.address}, ${data.postcode} ${data.city}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280">Dienst</td><td>${serviceLabel}</td></tr>
          <tr><td style="padding:8px 0;color:#6b7280">Datum</td><td><strong>${dateFormatted} om ${data.time}</strong></td></tr>
        </table>
      </div>
    `,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const data = validate(body);
    if (!data) {
      return NextResponse.json({ error: "Ongeldige gegevens." }, { status: 400 });
    }

    const results = await Promise.allSettled([
      createMondayLead(data),
      createCalendarEvent(data),
      sendConfirmationEmail(data),
    ]);
    const labels = ["Monday lead", "Outlook event", "Confirmation email"];
    results.forEach((r, i) => {
      if (r.status === "rejected") console.error(`[Booking] ${labels[i]} failed:`, r.reason);
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Booking] Error:", err);
    return NextResponse.json({ error: "Er is een fout opgetreden. Probeer het opnieuw." }, { status: 500 });
  }
}
