// src/lib/confirmation.ts
// Emails after a website booking, sent from the Microsoft 365 calendar mailbox:
// a confirmation to the visitor and a booking notice to the team. No third-party
// email service. See docs/appointment-flow.md.
import { BRAND } from "@/lib/constants";
import { microsoftConfigured, sendMicrosoftMail } from "@/lib/microsoft";

/** "2027-01-04" -> "maandag 4 januari 2027" */
export function visitDateLabel(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("nl-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

export interface Booking {
  name: string;
  email: string;
  phone: string;
  region: string;
  service: string;
  message: string;
  appointment: { date: string; time: string };
}

export interface MailContent {
  subject: string;
  html: string;
}

/** The text to the visitor. Pure, so it can be checked without sending. */
export function buildClientConfirmation(name: string, date: string, time: string): MailContent {
  const when = `${visitDateLabel(date)} om ${time}`;
  const html = [
    `<p>Beste ${escapeHtml(name.trim())},</p>`,
    `<p>Bedankt voor uw aanvraag. Uw plaatsbezoek is gepland op <strong>${escapeHtml(when)}</strong>. Het duurt ongeveer één uur.</p>`,
    `<p>Hebt u een vraag of wilt u het moment verzetten? Antwoord gerust op deze e-mail of bel ons op ${escapeHtml(BRAND.phoneDisplay)}.</p>`,
    `<p>Met vriendelijke groet,<br>${BRAND.name}<br><a href="${BRAND.url}">${BRAND.url}</a></p>`,
  ].join("\n");
  return { subject: `Bevestiging afspraak ${when}`, html };
}

/** The booking notice to the team. Pure. */
export function buildAdminNotice(booking: Booking): MailContent {
  const when = `${visitDateLabel(booking.appointment.date)} om ${booking.appointment.time}`;
  const rows: [string, string][] = [
    ["Naam", booking.name],
    ["Telefoon", booking.phone],
    ["E-mail", booking.email],
    ["Gemeente", booking.region || "-"],
    ["Type werken", booking.service],
    ["Bericht", booking.message || "-"],
  ];
  const html = [
    `<p>Nieuwe afspraak op de website: <strong>${escapeHtml(when)}</strong>.</p>`,
    "<table>",
    ...rows.map(([k, v]) => `<tr><td><strong>${escapeHtml(k)}</strong></td><td>${escapeHtml(v)}</td></tr>`),
    "</table>",
    "<p>De afspraak staat in de agenda en als lead in Monday.</p>",
  ].join("\n");
  return { subject: `Nieuwe afspraak: ${booking.name} · ${when}`, html };
}

/**
 * Send the visitor confirmation and the team notice. Never throws: the booking
 * is already saved, so a mail problem is logged and the visitor still gets
 * the success page.
 */
export async function sendBookingEmails(booking: Booking): Promise<void> {
  if (!microsoftConfigured()) {
    console.info("[Confirmation] skipped: Microsoft calendar not configured");
    return;
  }

  const { appointment } = booking;
  const client = buildClientConfirmation(booking.name, appointment.date, appointment.time);
  const admin = buildAdminNotice(booking);
  const notifyTo = process.env.BOOKING_NOTIFY_EMAIL || BRAND.email;

  const results = await Promise.allSettled([
    sendMicrosoftMail({ to: booking.email, subject: client.subject, html: client.html, replyTo: BRAND.email }),
    sendMicrosoftMail({ to: notifyTo, subject: admin.subject, html: admin.html, replyTo: booking.email }),
  ]);
  for (const r of results) {
    if (r.status === "rejected") console.error("[Confirmation] mail not sent:", r.reason);
  }
}
