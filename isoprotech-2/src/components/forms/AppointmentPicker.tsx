// src/components/forms/AppointmentPicker.tsx
"use client";

import { useEffect, useState } from "react";
import { BRAND } from "@/lib/constants";

interface Slot {
  time: string;
  available: boolean;
}

interface Day {
  date: string;
  label: string;
  slots: Slot[];
}

/** "2026-12-29" -> "29-12-2026" */
function formatDate(date: string): string {
  return date.split("-").reverse().join("-");
}

export interface AppointmentValue {
  date: string; // "YYYY-MM-DD" or ""
  time: string; // "HH:MM" or ""
}

interface AppointmentPickerProps {
  value: AppointmentValue;
  onChange: (value: AppointmentValue) => void;
  /** Change this to reload availability, e.g. after a slot was taken. */
  refreshKey: number;
}

/** Optional visit booking inside the contact form: pick a day, then a free time. */
export function AppointmentPicker({ value, onChange, refreshKey }: AppointmentPickerProps) {
  const [days, setDays] = useState<Day[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setDays(null);
    setUnavailable(false);
    fetch("/api/appointments", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((json: { days: Day[] }) => {
        if (!cancelled) setDays(json.days);
      })
      .catch(() => {
        // Calendars can't be checked: say so and point to the phone.
        if (!cancelled) {
          setDays([]);
          setUnavailable(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  if (days === null) {
    return <p className="mb-4 text-xs text-gray-400">Beschikbare momenten laden...</p>;
  }
  if (unavailable) {
    return (
      <p className="mb-5 rounded-xl bg-gray-50 p-3 text-sm text-gray-600" role="status">
        Online een afspraak plannen lukt nu niet. Bel ons op{" "}
        <a href={`tel:${BRAND.phone}`} className="font-semibold text-teal-800 underline">{BRAND.phoneDisplay}</a>
        {" "}of probeer het later opnieuw.
      </p>
    );
  }
  if (days.length === 0) return null;

  const selectedDay = days.find((d) => d.date === value.date);
  const hasFreeSlot = (day: Day) => day.slots.some((slot) => slot.available);
  const anyFree = days.some(hasFreeSlot);

  return (
    <div className="mb-5">
      <p className="block text-sm font-medium text-gray-700 mb-1.5">
        Afspraak inplannen <span className="text-gray-400 font-normal">(optioneel)</span>
      </p>

      {!anyFree && (
        <p className="mb-3 rounded-xl bg-orange-50 p-3 text-sm text-orange-800" role="status">
          Alle afspraakmomenten van de komende twee weken zijn volgeboekt. Neem gerust contact met ons op,
          dan zoeken we samen een moment.
        </p>
      )}

      <div className="flex flex-wrap gap-2 mb-3">
        {days.map((day) => {
          const selected = day.date === value.date;
          const full = !hasFreeSlot(day);
          return (
            <button
              key={day.date}
              type="button"
              disabled={full}
              onClick={() => onChange({ date: day.date, time: "" })}
              aria-pressed={selected}
              className={`px-3 py-2 rounded-xl border text-xs font-medium transition ${
                full
                  ? "border-gray-100 bg-gray-50 text-gray-300 line-through cursor-not-allowed"
                  : selected
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-gray-200 bg-white text-gray-700 hover:border-teal-300"
              }`}
            >
              {day.label}
              {full && <span className="ml-1 no-underline">· volgeboekt</span>}
            </button>
          );
        })}
      </div>

      {selectedDay && !hasFreeSlot(selectedDay) && (
        <p className="mb-3 rounded-xl bg-orange-50 p-3 text-sm text-orange-800" role="status">
          Op {selectedDay.label} ({formatDate(selectedDay.date)}) zijn alle momenten volgeboekt.
          Kies a.u.b. een andere dag.
        </p>
      )}

      {selectedDay && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {selectedDay.slots.map((slot) => {
            const selected = slot.time === value.time;
            return (
              <button
                key={slot.time}
                type="button"
                disabled={!slot.available}
                onClick={() => onChange({ date: selectedDay.date, time: slot.time })}
                aria-pressed={selected}
                className={`py-2 rounded-xl border text-sm font-medium transition ${
                  !slot.available
                    ? "border-gray-100 bg-gray-50 text-gray-300 line-through cursor-not-allowed"
                    : selected
                      ? "border-orange-400 bg-orange-400 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:border-orange-300"
                }`}
              >
                {slot.time}
              </button>
            );
          })}
        </div>
      )}

      {value.date && value.time && selectedDay && (
        <div className="mt-3 flex items-center justify-between text-xs text-gray-600">
          <span>
            Gekozen: <span className="font-semibold text-teal-800">{selectedDay.label} om {value.time}</span>
          </span>
          <button
            type="button"
            onClick={() => onChange({ date: "", time: "" })}
            className="text-teal-700 underline"
          >
            Wissen
          </button>
        </div>
      )}
    </div>
  );
}
