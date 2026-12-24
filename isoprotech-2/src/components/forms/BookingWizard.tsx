// src/components/forms/BookingWizard.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { useSubmit } from "@formspree/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { contactFormSchema, type ContactFormData } from "@/lib/form";
import { track } from "@/lib/tracking";
import { BRAND } from "@/lib/constants";

/* ── availability shapes (from /api/appointments) ───────────────────────── */
interface Slot {
  time: string;
  available: boolean;
}
interface Day {
  date: string; // "YYYY-MM-DD"
  label: string; // "maandag 4 januari"
  slots: Slot[];
}

/* ── services (step 1) ──────────────────────────────────────────────────── */
type ServiceKey = ContactFormData["service"];
const SERVICES: { key: ServiceKey; title: string; desc: string }[] = [
  { key: "dakwerken", title: "Dakwerken", desc: "Isolatie, renovatie, dakkapellen" },
  { key: "gevelwerken", title: "Gevelwerken", desc: "Isolatie, crepi, spuitkurk" },
  { key: "asbestverwijdering", title: "Asbestverwijdering", desc: "Veilig & gecertificeerd" },
  { key: "anders", title: "Anders / advies", desc: "Meerdere diensten of niet zeker" },
];
const SERVICE_LABELS: Record<string, string> = {
  gevelwerken: "Gevelwerken (isolatie, crepi, spuitkurk)",
  dakwerken: "Dakwerken (isolatie, renovatie, dakkapellen)",
  asbestverwijdering: "Asbestverwijdering",
  anders: "Anders / meerdere diensten",
};

/* ── date helpers ───────────────────────────────────────────────────────── */
const MONTHS = [
  "januari", "februari", "maart", "april", "mei", "juni",
  "juli", "augustus", "september", "oktober", "november", "december",
];
const WEEKDAYS = ["ma", "di", "wo", "do", "vr", "za", "zo"];

const pad2 = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
const monthValue = (y: number, m: number) => y * 12 + m;

function todayStr(): string {
  const n = new Date();
  return ymd(n.getFullYear(), n.getMonth(), n.getDate());
}

/** Monday-first cells for a month; leading blanks are null. */
function monthCells(year: number, month: number): (number | null)[] {
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Mon = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array(firstWeekday).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

/* ── submit (mirrors ContactForm) ───────────────────────────────────────── */
async function registerLead(data: ContactFormData): Promise<"ok" | "slot-taken" | "unavailable"> {
  try {
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.status === 409) return "slot-taken";
    if (res.status === 503) return "unavailable";
    if (!res.ok) console.error("[BookingWizard] Monday lead not created:", res.status);
  } catch (err) {
    console.error("[BookingWizard] Monday lead request failed:", err);
  }
  return "ok";
}

type FormState = "idle" | "submitting" | "error";

/* ════════════════════════════════════════════════════════════════════════ */
export function BookingWizard() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [days, setDays] = useState<Day[] | null>(null);
  const [availFailed, setAvailFailed] = useState(false);
  const [availabilityKey, setAvailabilityKey] = useState(0);
  const [display, setDisplay] = useState<{ y: number; m: number } | null>(null);
  const [formState, setFormState] = useState<FormState>("idle");
  const [serverError, setServerError] = useState("");

  const router = useRouter();
  const fsSubmit = useSubmit("mqeoygea");

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: "", phone: "", email: "", region: "",
      service: undefined, message: "",
      appointmentDate: "", appointmentTime: "",
      privacy: false as unknown as true, website: "",
    },
  });

  const service = watch("service");
  const appointmentDate = watch("appointmentDate");
  const appointmentTime = watch("appointmentTime");

  /* availability */
  useEffect(() => {
    let cancelled = false;
    setDays(null);
    setAvailFailed(false);
    fetch("/api/appointments", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((json: { days: Day[] }) => {
        if (cancelled) return;
        const list = [...json.days].sort((a, b) => a.date.localeCompare(b.date));
        setDays(list);
        if (list.length > 0) {
          const [y, m] = list[0].date.split("-").map(Number);
          setDisplay({ y, m: m - 1 });
        }
      })
      .catch(() => {
        if (!cancelled) { setDays([]); setAvailFailed(true); }
      });
    return () => { cancelled = true; };
  }, [availabilityKey]);

  const dayMap = useMemo(() => {
    const map = new Map<string, Day>();
    (days ?? []).forEach((d) => map.set(d.date, d));
    return map;
  }, [days]);
  const hasFree = (d?: Day) => !!d && d.slots.some((s) => s.available);

  const bounds = useMemo(() => {
    if (!days || days.length === 0) return null;
    const parse = (s: string) => { const [y, m] = s.split("-").map(Number); return { y, m: m - 1 }; };
    return { min: parse(days[0].date), max: parse(days[days.length - 1].date) };
  }, [days]);

  const selectedDay = dayMap.get(appointmentDate) ?? null;
  const today = todayStr();

  function pickDay(date: string) {
    setValue("appointmentDate", date);
    setValue("appointmentTime", "");
  }
  function pickSlot(date: string, time: string) {
    setValue("appointmentDate", date);
    setValue("appointmentTime", time);
  }
  function chooseService(key: ServiceKey) {
    setValue("service", key, { shouldValidate: true });
    setStep(2);
  }
  function skipAppointment() {
    setValue("appointmentDate", "");
    setValue("appointmentTime", "");
    setStep(3);
  }

  async function onSubmit(data: ContactFormData) {
    setFormState("submitting");
    setServerError("");
    try {
      const lead = await registerLead(data);
      if (lead === "slot-taken") {
        setValue("appointmentDate", "");
        setValue("appointmentTime", "");
        setAvailabilityKey((k) => k + 1);
        setStep(2);
        setFormState("error");
        setServerError("Dit moment is net bezet of niet meer beschikbaar. Kies a.u.b. een ander moment.");
        return;
      }
      if (lead === "unavailable") {
        setFormState("error");
        setServerError(`We kunnen de agenda nu niet controleren. Bel ons op ${BRAND.phoneDisplay} om uw afspraak vast te leggen.`);
        return;
      }

      const result = await fsSubmit({
        name: data.name,
        email: data.email,
        phone: data.phone,
        region: data.region || "",
        service: SERVICE_LABELS[data.service] ?? data.service,
        message: data.message || "",
        appointment: data.appointmentDate ? `${data.appointmentDate} ${data.appointmentTime}` : "",
        _subject: `Aanvraag: ${SERVICE_LABELS[data.service] ?? data.service} – ${data.name}`,
      } as Parameters<typeof fsSubmit>[0]);

      if (result && typeof result === "object" && "errors" in result) {
        throw new Error("Submission rejected");
      }

      track.formSubmit(data.service);
      router.push("/bedankt");
    } catch {
      setFormState("error");
      setServerError(`Er is een fout opgetreden. Probeer het opnieuw of bel ons op ${BRAND.phoneDisplay}.`);
    }
  }

  const inputCls = (bad?: boolean) =>
    `w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-orange-300 transition ${bad ? "border-red-400" : "border-gray-200"}`;

  const serviceTitle = service ? SERVICES.find((s) => s.key === service)?.title ?? "" : "";
  const dateSummary = appointmentDate && appointmentTime && selectedDay
    ? `${selectedDay.label} om ${appointmentTime}`
    : "Geen vast moment — wij bellen u";

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      data-snow-cap
      className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8"
    >
      {/* Honeypot */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="bw-website">Website</label>
        <input id="bw-website" type="text" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>
      {/* Hidden, wizard-driven fields */}
      <input type="hidden" {...register("service")} />
      <input type="hidden" {...register("appointmentDate")} />
      <input type="hidden" {...register("appointmentTime")} />

      {/* Stepper */}
      <ol className="flex items-center gap-2 mb-6 text-[11px] font-semibold uppercase tracking-wide">
        {["Type werken", "Datum & tijd", "Uw gegevens"].map((label, i) => {
          const n = (i + 1) as 1 | 2 | 3;
          const done = step > n;
          const active = step === n;
          return (
            <li key={label} className="flex items-center gap-2 flex-1">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] ${
                  active ? "bg-teal-700 text-white" : done ? "bg-teal-100 text-teal-700" : "bg-gray-100 text-gray-400"
                }`}
              >
                {done ? "✓" : n}
              </span>
              <span className={`hidden sm:inline ${active ? "text-teal-800" : done ? "text-teal-600" : "text-gray-400"}`}>
                {label}
              </span>
              {n < 3 && <span className={`h-px flex-1 ${done ? "bg-teal-200" : "bg-gray-100"}`} />}
            </li>
          );
        })}
      </ol>

      {/* ── STEP 1 — service ─────────────────────────────────────────────── */}
      {step === 1 ? (
        <section aria-label="Type werken">
          <StepTitle n={1} title="Welke werken?" />
          <div className="grid gap-3 sm:grid-cols-2">
            {SERVICES.map((s) => {
              const selected = s.key === service;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => chooseService(s.key)}
                  aria-pressed={selected}
                  className={`text-left rounded-xl border p-4 transition hover:border-teal-400 hover:shadow-sm ${
                    selected ? "border-teal-700 ring-1 ring-teal-700 bg-teal-50/40" : "border-gray-200 bg-white"
                  }`}
                >
                  <span className="block font-bold text-teal-800">{s.title}</span>
                  <span className="block text-xs text-gray-500 mt-0.5">{s.desc}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <SummaryBar n={1} label="Type werken" value={serviceTitle} onEdit={() => setStep(1)} />
      )}

      {/* ── STEP 2 — date & time ─────────────────────────────────────────── */}
      {step === 2 && (
        <section aria-label="Datum en tijd" className="mt-5">
          <StepTitle n={2} title="Kies een moment" />

          {days === null && <p className="text-xs text-gray-400">Beschikbare momenten laden…</p>}

          {availFailed && (
            <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600" role="status">
              Online plannen lukt nu even niet. Bel ons op{" "}
              <a href={`tel:${BRAND.phone}`} className="font-semibold text-teal-800 underline">{BRAND.phoneDisplay}</a>,
              of ga verder zonder vast moment — dan bellen wij u terug.
            </p>
          )}

          {days !== null && !availFailed && days.length === 0 && (
            <p className="rounded-xl bg-orange-50 p-3 text-sm text-orange-800" role="status">
              De komende dagen zijn volgeboekt. Ga gerust verder zonder vast moment, dan plannen we samen een
              afspraak in.
            </p>
          )}

          {display && bounds && days && days.length > 0 && (
            <>
              {/* month nav */}
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  aria-label="Vorige maand"
                  disabled={monthValue(display.y, display.m) <= monthValue(bounds.min.y, bounds.min.m)}
                  onClick={() => setDisplay((d) => d && shiftMonth(d, -1))}
                  className="h-8 w-8 rounded-lg border border-gray-200 text-gray-600 disabled:opacity-30 hover:border-teal-300"
                >
                  ‹
                </button>
                <span className="text-sm font-semibold text-teal-800 capitalize">
                  {MONTHS[display.m]} {display.y}
                </span>
                <button
                  type="button"
                  aria-label="Volgende maand"
                  disabled={monthValue(display.y, display.m) >= monthValue(bounds.max.y, bounds.max.m)}
                  onClick={() => setDisplay((d) => d && shiftMonth(d, 1))}
                  className="h-8 w-8 rounded-lg border border-gray-200 text-gray-600 disabled:opacity-30 hover:border-teal-300"
                >
                  ›
                </button>
              </div>

              {/* weekday header */}
              <div className="grid grid-cols-7 gap-1 mb-1 text-center text-[10px] font-medium uppercase text-gray-400">
                {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
              </div>

              {/* day grid */}
              <div className="grid grid-cols-7 gap-1">
                {monthCells(display.y, display.m).map((d, i) => {
                  if (d === null) return <span key={`b${i}`} />;
                  const date = ymd(display.y, display.m, d);
                  const day = dayMap.get(date);
                  const free = hasFree(day);
                  const isOpen = !!day;
                  const selected = date === appointmentDate;
                  const past = date < today;

                  if (!isOpen || past) {
                    return (
                      <span
                        key={date}
                        className={`aspect-square flex items-center justify-center rounded-lg text-sm ${
                          past ? "text-gray-200" : "text-gray-300 line-through"
                        }`}
                      >
                        {d}
                      </span>
                    );
                  }
                  return (
                    <button
                      key={date}
                      type="button"
                      disabled={!free}
                      onClick={() => pickDay(date)}
                      aria-pressed={selected}
                      title={day?.label}
                      className={`aspect-square flex items-center justify-center rounded-lg text-sm font-medium transition ${
                        selected
                          ? "bg-teal-700 text-white"
                          : free
                            ? "bg-teal-50 text-teal-800 hover:bg-teal-100"
                            : "text-gray-300 line-through cursor-not-allowed"
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>

              <p className="mt-2 text-[11px] text-gray-400">Doorgestreept = gesloten of volgeboekt.</p>
            </>
          )}

          {/* time slots */}
          {selectedDay && (
            <div className="mt-4 border-t border-gray-100 pt-4">
              <p className="text-sm font-semibold text-teal-800 capitalize">{selectedDay.label}</p>
              <p className="text-xs text-gray-500 mb-3">
                {selectedDay.slots.filter((s) => s.available).length} vrije momenten · gratis plaatsbezoek
              </p>
              {(["Ochtend", "Namiddag"] as const).map((part) => {
                const group = selectedDay.slots.filter((s) =>
                  part === "Ochtend" ? s.time < "12:00" : s.time >= "12:00"
                );
                if (group.length === 0) return null;
                return (
                  <div key={part} className="mb-3">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400 mb-1.5">{part}</p>
                    <div className="flex flex-wrap gap-2">
                      {group.map((slot) => {
                        const selected = slot.time === appointmentTime;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={!slot.available}
                            onClick={() => pickSlot(selectedDay.date, slot.time)}
                            aria-pressed={selected}
                            className={`px-4 py-2 rounded-xl border text-sm font-medium transition ${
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
                  </div>
                );
              })}
            </div>
          )}

          {/* step-2 actions */}
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              disabled={!(appointmentDate && appointmentTime)}
              onClick={() => setStep(3)}
              className="w-full py-3 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-xl transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Doorgaan
            </button>
            <button
              type="button"
              onClick={skipAppointment}
              className="text-xs text-teal-700 underline self-center"
            >
              Ik plan liever geen vast moment — bel mij terug
            </button>
          </div>
        </section>
      )}
      {step === 3 && (
        <SummaryBar n={2} label="Moment" value={dateSummary} onEdit={() => setStep(2)} />
      )}

      {/* ── STEP 3 — details ─────────────────────────────────────────────── */}
      {step === 3 && (
        <section aria-label="Uw gegevens" className="mt-5">
          <StepTitle n={3} title="Uw gegevens" />

          <div className="mb-4">
            <label htmlFor="bw-name" className="block text-sm font-medium text-gray-700 mb-1.5">
              Naam <span className="text-orange-400">*</span>
            </label>
            <input id="bw-name" type="text" autoComplete="name" placeholder="Uw naam"
              aria-invalid={!!errors.name} className={inputCls(!!errors.name)} {...register("name")} />
            {errors.name && <p className="text-red-500 text-xs mt-1" role="alert">{errors.name.message}</p>}
          </div>

          <div className="mb-4">
            <label htmlFor="bw-phone" className="block text-sm font-medium text-gray-700 mb-1.5">
              Telefoonnummer <span className="text-orange-400">*</span>
            </label>
            <input id="bw-phone" type="tel" autoComplete="tel" placeholder="+32 4xx xx xx xx"
              aria-invalid={!!errors.phone} className={inputCls(!!errors.phone)} {...register("phone")} />
            {errors.phone && <p className="text-red-500 text-xs mt-1" role="alert">{errors.phone.message}</p>}
          </div>

          <div className="mb-4">
            <label htmlFor="bw-region" className="block text-sm font-medium text-gray-700 mb-1.5">Gemeente / Regio</label>
            <input id="bw-region" type="text" autoComplete="address-level2" placeholder="bv. Antwerpen, Wilrijk, Mortsel…"
              className={inputCls(false)} {...register("region")} />
          </div>

          <div className="mb-4">
            <label htmlFor="bw-email" className="block text-sm font-medium text-gray-700 mb-1.5">
              E-mailadres <span className="text-orange-400">*</span>
            </label>
            <input id="bw-email" type="email" autoComplete="email" placeholder="uw@email.be"
              aria-invalid={!!errors.email} className={inputCls(!!errors.email)} {...register("email")} />
            {errors.email && <p className="text-red-500 text-xs mt-1" role="alert">{errors.email.message}</p>}
          </div>

          <div className="mb-4">
            <label htmlFor="bw-message" className="block text-sm font-medium text-gray-700 mb-1.5">
              Bericht <span className="text-gray-400 font-normal">(optioneel)</span>
            </label>
            <textarea id="bw-message" rows={3} placeholder="Beschrijf uw dak of gevel, bijzonderheden…"
              className={`${inputCls(false)} resize-y`} {...register("message")} />
          </div>

          <div className="mb-5">
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" className="mt-1 h-4 w-4 rounded border-gray-300 text-orange-400 focus:ring-orange-300" {...register("privacy")} />
              <span className="text-xs text-gray-500 leading-relaxed">
                Ik ga akkoord met het <a href="/privacy" className="text-teal-700 underline">privacybeleid</a>.
                {" "}ISOPROTECH gebruikt uw gegevens uitsluitend om uw aanvraag te behandelen.
              </span>
            </label>
            {errors.privacy && <p className="text-red-500 text-xs mt-1" role="alert">{errors.privacy.message}</p>}
          </div>

          {formState === "error" && serverError && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-sm" role="alert">{serverError}</div>
          )}

          <button type="submit" disabled={formState === "submitting"}
            className="w-full py-3.5 bg-orange-400 hover:bg-orange-500 text-white font-bold rounded-xl transition-all disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-orange-300 focus:ring-offset-2">
            {formState === "submitting" ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Bezig met verzenden…
              </span>
            ) : "Gratis inspectie aanvragen"}
          </button>
          <p className="text-[11px] text-gray-400 text-center mt-2">Gratis · Vrijblijvend · Binnen 24u reactie</p>
        </section>
      )}
    </form>
  );
}

/* ── small presentational helpers ───────────────────────────────────────── */
function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-baseline gap-2 mb-4">
      <span className="text-2xl font-black text-orange-400 leading-none">{n}</span>
      <h3 className="font-bold text-lg text-teal-800">{title}</h3>
    </div>
  );
}

function SummaryBar({ n, label, value, onEdit }: { n: number; label: string; value: string; onEdit: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-gray-50 border border-gray-100 px-4 py-2.5 mt-3">
      <span className="flex items-center gap-2 min-w-0">
        <span className="text-xs font-bold text-teal-600">{n}</span>
        <span className="text-xs text-gray-400">{label}:</span>
        <span className="text-sm font-semibold text-teal-800 truncate">{value || "—"}</span>
      </span>
      <button type="button" onClick={onEdit} className="text-xs text-teal-700 underline shrink-0 ml-3">
        Wijzigen
      </button>
    </div>
  );
}

function shiftMonth(d: { y: number; m: number }, delta: number): { y: number; m: number } {
  const v = d.y * 12 + d.m + delta;
  return { y: Math.floor(v / 12), m: ((v % 12) + 12) % 12 };
}
