// src/lib/monday.ts
// Server-side access to the Monday Leads board. Used by the contact and
// appointment API routes only — the token never reaches the browser.

import { slotInterval, type BusyInterval } from "@/lib/appointments";

export const MONDAY_API = "https://api.monday.com/v2";
export const LEADS_BOARD_ID = process.env.MONDAY_BOARD_ID ?? "5094302330";

/** Monday column ids on the Leads board. */
export const COLUMN = {
  appointment: "date__1", // "Next action date" — holds the appointment date and time
  actionType: "dropdown_mm79xzwq", // "Next action type"
  nextStep: "text_mm57msr1", // "Next step"
  status: "lead_status", // "Detail status"
} as const;

export async function mondayRequest<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const token = process.env.MONDAY_API_TOKEN;
  if (!token) throw new Error("MONDAY_API_TOKEN not set");

  const res = await fetch(MONDAY_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
      "API-Version": "2024-01",
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data as T;
}

/**
 * Visits already booked on the board, as one-hour busy intervals.
 * Date-only entries (calls, emails) are not bookings and are skipped.
 */
export async function findBookedIntervals(dates: string[]): Promise<BusyInterval[]> {
  const busy: BusyInterval[] = [];
  if (dates.length === 0) return busy;

  const query = `
    query ($boardId: ID!, $dates: [String]!) {
      items_page_by_column_values(board_id: $boardId, limit: 500, columns: [{column_id: "${COLUMN.appointment}", column_values: $dates}]) {
        items { column_values(ids: ["${COLUMN.appointment}"]) { text } }
      }
    }
  `;

  type Result = {
    items_page_by_column_values: { items: { column_values: { text: string | null }[] }[] };
  };
  const data = await mondayRequest<Result>(query, { boardId: LEADS_BOARD_ID, dates });

  for (const item of data.items_page_by_column_values.items) {
    const text = item.column_values[0]?.text ?? "";
    const [date, time] = text.split(" ");
    if (!date || !time) continue;
    busy.push(slotInterval(date, time.slice(0, 5)));
  }
  return busy;
}
