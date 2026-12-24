// src/lib/microsoft.ts
// Microsoft 365 calendar (Microsoft Graph), used on the server only.
// Active only when all MICROSOFT_* env vars are set; see docs/appointment-flow.md.
import { VISIT_MS, type BusyInterval } from "@/lib/appointments";

const GRAPH = "https://graph.microsoft.com/v1.0";

export function microsoftConfigured(): boolean {
  return Boolean(
    process.env.MICROSOFT_TENANT_ID &&
      process.env.MICROSOFT_CLIENT_ID &&
      process.env.MICROSOFT_CLIENT_SECRET &&
      process.env.MICROSOFT_USER_EMAIL
  );
}

interface GraphTime {
  dateTime: string;
  timeZone?: string;
}

interface GraphPage {
  value?: { start: GraphTime; end: GraphTime; showAs?: string; isCancelled?: boolean }[];
  "@odata.nextLink"?: string;
  error?: { message?: string };
}

let cachedToken: { value: string; expiresAt: number } | null = null;

/** App-only access token (client credentials), cached until shortly before it expires. */
async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  const body = new URLSearchParams({
    client_id: process.env.MICROSOFT_CLIENT_ID ?? "",
    client_secret: process.env.MICROSOFT_CLIENT_SECRET ?? "",
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });
  const res = await fetch(
    `https://login.microsoftonline.com/${process.env.MICROSOFT_TENANT_ID}/oauth2/v2.0/token`,
    { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body, cache: "no-store" }
  );
  const json = await res.json();
  if (!res.ok) throw new Error(`Microsoft token error: ${json.error_description ?? res.status}`);

  cachedToken = { value: json.access_token, expiresAt: Date.now() + Number(json.expires_in) * 1000 };
  return cachedToken.value;
}

function calendarUser(): string {
  return encodeURIComponent(process.env.MICROSOFT_USER_EMAIL ?? "");
}

/** Graph returns UTC times as "2027-01-04T09:00:00.0000000" (7 fraction digits). */
function graphToEpoch(time: { dateTime: string }): number {
  const iso = time.dateTime.replace(/(\.\d{3})\d+$/, "$1");
  return Date.parse(`${iso}Z`);
}

/**
 * Busy periods in the calendar between `from` and `to`. Free and cancelled
 * events are ignored; all-day events (holidays, days off) block the whole day.
 */
export async function listMicrosoftBusy(from: number, to: number): Promise<BusyInterval[]> {
  const token = await accessToken();
  let url: string | null =
    `${GRAPH}/users/${calendarUser()}/calendarView` +
    `?startDateTime=${encodeURIComponent(new Date(from).toISOString())}` +
    `&endDateTime=${encodeURIComponent(new Date(to).toISOString())}` +
    `&$select=start,end,showAs,isCancelled&$top=250`;

  const busy: BusyInterval[] = [];
  while (url) {
    const res: Response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Prefer: 'outlook.timezone="UTC"' },
      cache: "no-store",
    });
    const json: GraphPage = await res.json();
    if (!res.ok) throw new Error(`Microsoft calendar error: ${json.error?.message ?? res.status}`);

    for (const event of json.value ?? []) {
      if (event.isCancelled || event.showAs === "free") continue;
      busy.push({ start: graphToEpoch(event.start), end: graphToEpoch(event.end) });
    }
    url = json["@odata.nextLink"] ?? null;
  }
  return busy;
}

/** Put a booked visit in the calendar, so it blocks that time there too. */
export async function createMicrosoftVisit(start: number, subject: string, details: string): Promise<string> {
  const token = await accessToken();
  const res = await fetch(`${GRAPH}/users/${calendarUser()}/events`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      subject,
      body: { contentType: "text", content: details },
      start: { dateTime: new Date(start).toISOString().slice(0, 19), timeZone: "UTC" },
      end: { dateTime: new Date(start + VISIT_MS).toISOString().slice(0, 19), timeZone: "UTC" },
      showAs: "busy",
    }),
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Microsoft event error: ${json.error?.message ?? res.status}`);
  return json.id as string;
}

/** Remove a visit again, e.g. when the lead behind it could not be saved. */
export async function deleteMicrosoftVisit(eventId: string): Promise<void> {
  const token = await accessToken();
  const res = await fetch(`${GRAPH}/users/${calendarUser()}/events/${encodeURIComponent(eventId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok && res.status !== 404) throw new Error(`Microsoft delete error: ${res.status}`);
}

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}

/** Send a mail from the calendar mailbox. Needs the Mail.Send application permission. */
export async function sendMicrosoftMail(mail: MailMessage): Promise<void> {
  const token = await accessToken();
  const res = await fetch(`${GRAPH}/users/${calendarUser()}/sendMail`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        subject: mail.subject,
        body: { contentType: "HTML", content: mail.html },
        toRecipients: [{ emailAddress: { address: mail.to } }],
        ...(mail.replyTo ? { replyTo: [{ emailAddress: { address: mail.replyTo } }] } : {}),
      },
      saveToSentItems: true,
    }),
    cache: "no-store",
  });
  if (!res.ok) {
    const json = await res.json().catch(() => ({}));
    throw new Error(`Microsoft sendMail error: ${json.error?.message ?? res.status}`);
  }
}
