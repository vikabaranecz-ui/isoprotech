// src/lib/cancel.ts
// Self-service cancellation of a booked visit. The confirmation email carries a
// signed link; this module mints and verifies that token and, on confirmation,
// frees the calendar slot and flags the lead on the Monday board.
// Server-only — never import into a client component.
import crypto from "crypto";
import { BRAND } from "@/lib/constants";
import { COLUMN, LEADS_BOARD_ID, mondayRequest } from "@/lib/monday";
import { deleteMicrosoftVisit, microsoftConfigured, sendMicrosoftMail } from "@/lib/microsoft";

export interface CancelPayload {
  e: string; // Microsoft calendar event id
  i: string; // Monday lead (item) id
  d: string; // appointment date "YYYY-MM-DD"
  t: string; // appointment time "HH:MM"
}

/** HMAC key. A dedicated secret is preferred; the Microsoft secret is a fallback
 *  so the feature works in any environment that can already book. */
function signingKey(): string | null {
  return process.env.BOOKING_CANCEL_SECRET || process.env.MICROSOFT_CLIENT_SECRET || null;
}

function base64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64url(text: string): Buffer {
  return Buffer.from(text.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function sign(payload: string, key: string): string {
  return base64url(crypto.createHmac("sha256", key).update(payload).digest());
}

/** A signed token for the cancel link, or null when no signing key is configured. */
export function cancelTokenFor(data: CancelPayload): string | null {
  const key = signingKey();
  if (!key) return null;
  const payload = base64url(Buffer.from(JSON.stringify(data)));
  return `${payload}.${sign(payload, key)}`;
}

/** The URL the client clicks to manage their visit, or undefined when unsigned. */
export function cancelUrlFor(data: CancelPayload): string | undefined {
  const token = cancelTokenFor(data);
  return token ? `${BRAND.url}/afspraak/annuleren?token=${encodeURIComponent(token)}` : undefined;
}

/** Verify a token and return its payload, or null if missing, forged or malformed. */
export function verifyCancelToken(token: string | null | undefined): CancelPayload | null {
  if (!token) return null;
  const key = signingKey();
  if (!key) return null;

  const dot = token.lastIndexOf(".");
  if (dot < 1) return null;
  const payload = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(sign(payload, key));
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;

  try {
    const data = JSON.parse(fromBase64url(payload).toString("utf8")) as CancelPayload;
    if (data && typeof data.e === "string" && typeof data.i === "string") return data;
    return null;
  } catch {
    return null;
  }
}

const STATUS_CANCELLED = "afspraak geannuleerd"; // existing Leads-board label

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/** "2027-01-04", "17:00" -> "maandag 4 januari 2027 om 17:00". */
function dutchWhen(date: string, time: string): string {
  if (!date) return "onbekend";
  const [y, m, d] = date.split("-").map(Number);
  const label = new Intl.DateTimeFormat("nl-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
  return time ? `${label} om ${time}` : label;
}

/** Look up the lead's name and email on Monday, so the cancellation can be confirmed to them. */
async function fetchLeadContact(itemId: string): Promise<{ name: string; email: string }> {
  try {
    const data = await mondayRequest<{ items: { name: string; column_values: { text: string | null }[] }[] }>(
      `query ($itemId: [ID!]) { items(ids: $itemId) { name column_values(ids: ["lead_email"]) { text } } }`,
      { itemId: [itemId] }
    );
    const item = data.items?.[0];
    return { name: item?.name ?? "", email: item?.column_values?.[0]?.text ?? "" };
  } catch (err) {
    console.error("[Cancel] lead lookup failed:", err);
    return { name: "", email: "" };
  }
}

/** The cancellation confirmation emailed to the visitor. */
function clientCancelHtml(name: string, when: string): string {
  const safeName = escapeHtml(name.trim()) || "klant";
  return [
    `<p>Beste ${safeName},</p>`,
    `<p>Uw plaatsbezoek van <strong>${escapeHtml(when)}</strong> is geannuleerd. Het tijdslot is weer vrijgegeven.</p>`,
    `<p>Wilt u een nieuw moment inplannen? Dat kan via <a href="${BRAND.url}/contact">${BRAND.url}/contact</a> of bel ons op ${escapeHtml(BRAND.phoneDisplay)}.</p>`,
    `<p>Met vriendelijke groet,<br>${BRAND.name}<br><a href="${BRAND.url}">${BRAND.url}</a></p>`,
  ].join("\n");
}

/**
 * Cancel a booked visit: remove the calendar entry (which frees the slot on the
 * Microsoft side), clear the appointment date on Monday (which frees it there
 * too) and flag the lead, then confirm to the visitor and notify the team.
 * Every step is best-effort and swallowed, so the client's cancellation always
 * succeeds and shows them a confirmation even if a board or mail call hiccups —
 * for instance when the "afspraak geannuleerd" status label is deactivated.
 * Idempotent enough to survive a double click.
 */
export async function cancelBooking(data: CancelPayload): Promise<void> {
  // Free the Microsoft calendar slot.
  if (data.e) {
    try {
      await deleteMicrosoftVisit(data.e);
    } catch (err) {
      console.error("[Cancel] calendar delete failed:", err);
    }
  }

  const when = dutchWhen(data.d, data.t);
  const note = `Afspraak geannuleerd door klant (was ${when}).`;
  const base: Record<string, unknown> = {
    [COLUMN.appointment]: "", // clear "Next action date" → slot no longer blocks availability
    [COLUMN.nextStep]: note,
  };
  const mutation = `
    mutation ($boardId: ID!, $itemId: ID!, $columnValues: JSON!) {
      change_multiple_column_values(board_id: $boardId, item_id: $itemId, column_values: $columnValues) { id }
    }
  `;

  // Clear the date and flag the lead. If the "afspraak geannuleerd" label is
  // deactivated on the board, Monday rejects the status; still clear the date and
  // leave the note so the slot frees and the team sees it. Never throws.
  if (data.i) {
    try {
      await mondayRequest(mutation, {
        boardId: LEADS_BOARD_ID,
        itemId: data.i,
        columnValues: JSON.stringify({ ...base, [COLUMN.status]: { label: STATUS_CANCELLED } }),
      });
    } catch (err) {
      console.warn(
        "[Cancel] status label unavailable, clearing date without status:",
        err instanceof Error ? err.message : err
      );
      try {
        await mondayRequest(mutation, {
          boardId: LEADS_BOARD_ID,
          itemId: data.i,
          columnValues: JSON.stringify(base),
        });
      } catch (err2) {
        console.error("[Cancel] Monday update failed:", err2);
      }
    }
  }

  // Confirm to the visitor and notify the team. Both best-effort.
  if (microsoftConfigured()) {
    const contact = data.i ? await fetchLeadContact(data.i) : { name: "", email: "" };
    if (contact.email) {
      sendMicrosoftMail({
        to: contact.email,
        replyTo: BRAND.email,
        subject: `Bevestiging annulering – ${when}`,
        html: clientCancelHtml(contact.name, when),
      }).catch((err) => console.error("[Cancel] client confirmation failed:", err));
    }
    sendMicrosoftMail({
      to: process.env.BOOKING_NOTIFY_EMAIL || BRAND.email,
      subject: `Afspraak geannuleerd: ${when}`,
      html: [
        "<p>Een klant heeft via de website een afspraak geannuleerd.</p>",
        `<p>Oorspronkelijk gepland: <strong>${escapeHtml(when)}</strong>.</p>`,
        "<p>Het tijdslot is weer vrijgegeven en de lead is in Monday gemarkeerd.</p>",
      ].join("\n"),
    }).catch((err) => console.error("[Cancel] team notice failed:", err));
  }
}
