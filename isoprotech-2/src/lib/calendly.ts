// src/lib/calendly.ts
// Calendly bookings as busy time, read on the server only.
// Active only when CALENDLY_TOKEN and CALENDLY_USER_URI are set; see docs/appointment-flow.md.
import type { BusyInterval } from "@/lib/appointments";

const API = "https://api.calendly.com";

export function calendlyConfigured(): boolean {
  return Boolean(process.env.CALENDLY_TOKEN && process.env.CALENDLY_USER_URI);
}

/** Active Calendly events that start between `from` and `to`. */
export async function listCalendlyBusy(from: number, to: number): Promise<BusyInterval[]> {
  const params = new URLSearchParams({
    user: process.env.CALENDLY_USER_URI ?? "",
    min_start_time: new Date(from).toISOString(),
    max_start_time: new Date(to).toISOString(),
    status: "active",
    count: "100",
  });

  let url: string | null = `${API}/scheduled_events?${params}`;
  const busy: BusyInterval[] = [];
  while (url) {
    const res: Response = await fetch(url, {
      headers: { Authorization: `Bearer ${process.env.CALENDLY_TOKEN}` },
      cache: "no-store",
    });
    const json: {
      collection?: { start_time: string; end_time: string }[];
      pagination?: { next_page?: string | null };
      message?: string;
    } = await res.json();
    if (!res.ok) throw new Error(`Calendly error: ${json.message ?? res.status}`);

    for (const event of json.collection ?? []) {
      busy.push({ start: Date.parse(event.start_time), end: Date.parse(event.end_time) });
    }
    url = json.pagination?.next_page ?? null;
  }
  return busy;
}
