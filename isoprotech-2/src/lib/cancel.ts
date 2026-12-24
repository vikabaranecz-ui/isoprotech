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

/**
 * Cancel a booked visit: remove the calendar entry (which frees the slot on the
 * Microsoft side), clear the appointment date on Monday (which frees it there
 * too) and flag the lead. Idempotent enough to survive a double click.
 */
export async function cancelBooking(data: CancelPayload): Promise<void> {
  if (data.e) {
    try {
      await deleteMicrosoftVisit(data.e);
    } catch (err) {
      console.error("[Cancel] calendar delete failed:", err);
    }
  }

  const [y, m, d] = data.d.split("-");
  const when = data.d ? `${d}-${m}-${y}${data.t ? ` om ${data.t}` : ""}` : "onbekend";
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
  try {
    await mondayRequest(mutation, {
      boardId: LEADS_BOARD_ID,
      itemId: data.i,
      columnValues: JSON.stringify({ ...base, [COLUMN.status]: { label: STATUS_CANCELLED } }),
    });
  } catch (err) {
    // The cancelled label is deactivated on the board; if Monday rejects it,
    // still clear the date and leave the note so the slot frees and the team sees it.
    console.error("[Cancel] status set failed, retrying without status:", err);
    await mondayRequest(mutation, {
      boardId: LEADS_BOARD_ID,
      itemId: data.i,
      columnValues: JSON.stringify(base),
    });
  }

  if (microsoftConfigured()) {
    sendMicrosoftMail({
      to: process.env.BOOKING_NOTIFY_EMAIL || BRAND.email,
      subject: `Afspraak geannuleerd: ${when}`,
      html: [
        "<p>Een klant heeft via de website een afspraak geannuleerd.</p>",
        `<p>Oorspronkelijk gepland: <strong>${when}</strong>.</p>`,
        "<p>Het tijdslot is weer vrijgegeven en de lead is in Monday gemarkeerd.</p>",
      ].join("\n"),
    }).catch((err) => console.error("[Cancel] team notice failed:", err));
  }
}
