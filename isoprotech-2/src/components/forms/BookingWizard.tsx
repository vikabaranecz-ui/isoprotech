// src/components/forms/BookingWizard.tsx
"use client";

import { useState, useEffect, useCallback } from "react";

/* ─── Types ─── */
interface BookingData {
  service: string;
  date: string;
  time: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  postcode: string;
  city: string;
}

const EMPTY: BookingData = {
  service: "", date: "", time: "",
  name: "", phone: "", email: "",
  address: "", postcode: "", city: "",
};

/* ─── Services ─── */
const SERVICES = [
  {
    id: "dakisolatie",
    label: "Dakisolatie",
    desc: "Plat of hellend dak — EPS, minerale wol, sarking",
    icon: (
      <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
        <path d="M4 32L24 10l20 22H4z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" fill="currentColor" fillOpacity=".1"/>
        <rect x="16" y="32" width="16" height="10" rx="1" stroke="currentColor" strokeWidth="2.5"/>
        <line x1="24" y1="10" x2="24" y2="32" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3"/>
      </svg>
    ),
  },
  {
    id: "gevelisolatie",
    label: "Gevelisolatie",
    desc: "Crepi, spuitkurk, EPS — voor en na foto garandeert kwaliteit",
    icon: (
      <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
        <rect x="6" y="8" width="36" height="32" rx="2" stroke="currentColor" strokeWidth="2.5" fill="currentColor" fillOpacity=".08"/>
        <line x1="6" y1="16" x2="42" y2="16" stroke="currentColor" strokeWidth="1.5"/>
        <line x1="6" y1="24" x2="42" y2="24" stroke="currentColor" strokeWidth="1.5"/>
        <line x1="6" y1="32" x2="42" y2="32" stroke="currentColor" strokeWidth="1.5"/>
        <line x1="18" y1="8" x2="18" y2="40" stroke="currentColor" strokeWidth="1.5"/>
        <line x1="30" y1="8" x2="30" y2="40" stroke="currentColor" strokeWidth="1.5"/>
      </svg>
    ),
  },
  {
    id: "asbestverwijdering",
    label: "Asbestverwijdering",
    desc: "Veilige sanering, certificaat & officiële afvoer",
    icon: (
      <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
        <circle cx="24" cy="24" r="17" stroke="currentColor" strokeWidth="2.5" fill="currentColor" fillOpacity=".08"/>
        <path d="M24 14v10l6 4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M14 34l4-4M34 34l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <circle cx="24" cy="24" r="3" fill="currentColor"/>
      </svg>
    ),
  },
  {
    id: "ramen-deuren",
    label: "Ramen & deuren",
    desc: "Isolerende beglazing, HR++-glas, PVC of aluminium",
    icon: (
      <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none">
        <rect x="6" y="6" width="16" height="36" rx="2" stroke="currentColor" strokeWidth="2.5" fill="currentColor" fillOpacity=".08"/>
        <rect x="26" y="6" width="16" height="36" rx="2" stroke="currentColor" strokeWidth="2.5" fill="currentColor" fillOpacity=".08"/>
        <line x1="6" y1="24" x2="22" y2="24" stroke="currentColor" strokeWidth="1.5"/>
        <line x1="14" y1="6" x2="14" y2="42" stroke="currentColor" strokeWidth="1.5"/>
        <line x1="26" y1="24" x2="42" y2="24" stroke="currentColor" strokeWidth="1.5"/>
        <line x1="34" y1="6" x2="34" y2="42" stroke="currentColor" strokeWidth="1.5"/>
        <circle cx="22" cy="24" r="1.5" fill="currentColor"/>
        <circle cx="26" cy="24" r="1.5" fill="currentColor"/>
      </svg>
    ),
  },
];

/* ─── Calendar helpers ─── */
function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}
function getFirstDayOfWeek(year: number, month: number) {
  const d = new Date(year, month, 1).getDay();
  return d === 0 ? 6 : d - 1; // Mon=0
}
function toISO(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const MONTHS_NL = ["Januari","Februari","Maart","April","Mei","Juni","Juli","Augustus","September","Oktober","November","December"];
const DAYS_NL = ["Ma","Di","Wo","Do","Vr","Za","Zo"];

/* ─── Step indicator ─── */
function Steps({ step }: { step: number }) {
  const labels = ["Dienst", "Datum", "Gegevens", "Bevestigd"];
  return (
    <div className="flex items-center justify-center gap-0 mb-8">
      {labels.map((label, i) => {
        const n = i + 1;
        const done = step > n;
        const active = step === n;
        return (
          <div key={label} className="flex items-center">
            <div className="flex flex-col items-center">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ${
                done ? "bg-teal-700 text-white" : active ? "bg-orange-400 text-white shadow-lg shadow-orange-200 scale-110" : "bg-gray-100 text-gray-400"
              }`}>
                {done ? (
                  <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
                  </svg>
                ) : n}
              </div>
              <span className={`text-[10px] mt-1 font-medium transition-colors ${active ? "text-orange-500" : done ? "text-teal-700" : "text-gray-400"}`}>
                {label}
              </span>
            </div>
            {i < labels.length - 1 && (
              <div className={`h-0.5 w-10 sm:w-16 mx-1 mt-[-14px] transition-colors duration-300 ${done ? "bg-teal-700" : "bg-gray-200"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ─── Step 1: Service ─── */
function StepService({ value, onSelect }: { value: string; onSelect: (s: string) => void }) {
  return (
    <div>
      <h2 className="text-xl font-extrabold text-teal-800 mb-2">Welke werken wenst u?</h2>
      <p className="text-sm text-gray-500 mb-6">Selecteer het type werken voor uw gratis inspectie.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {SERVICES.map((s) => {
          const selected = value === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(s.id)}
              className={`flex items-start gap-4 p-5 rounded-2xl border-2 text-left transition-all duration-200 hover:-translate-y-0.5 ${
                selected
                  ? "border-orange-400 bg-orange-50 shadow-md shadow-orange-100"
                  : "border-gray-100 bg-white hover:border-orange-200 hover:shadow-sm"
              }`}
            >
              <span className={`shrink-0 mt-0.5 transition-colors ${selected ? "text-orange-400" : "text-teal-700"}`}>
                {s.icon}
              </span>
              <div>
                <span className={`block font-bold text-sm ${selected ? "text-orange-500" : "text-teal-800"}`}>{s.label}</span>
                <span className="block text-xs text-gray-500 mt-0.5 leading-relaxed">{s.desc}</span>
              </div>
              {selected && (
                <span className="ml-auto shrink-0 h-5 w-5 rounded-full bg-orange-400 flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
                  </svg>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Step 2: Date & Time ─── */
function StepDatetime({
  date, time, onDate, onTime,
}: { date: string; time: string; onDate: (d: string) => void; onTime: (t: string) => void }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const fetchSlots = useCallback(async (d: string) => {
    setLoadingSlots(true);
    setSlots([]);
    try {
      const res = await fetch(`/api/booking/slots?date=${d}`);
      const json = await res.json();
      setSlots(json.slots ?? []);
    } catch {
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (date) fetchSlots(date);
  }, [date, fetchSlots]);

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDow = getFirstDayOfWeek(viewYear, viewMonth);

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
  }

  const minDate = new Date(today);
  const maxDate = new Date(today);
  maxDate.setMonth(maxDate.getMonth() + 3);

  return (
    <div>
      <h2 className="text-xl font-extrabold text-teal-800 mb-2">Kies een datum & tijdstip</h2>
      <p className="text-sm text-gray-500 mb-6">Selecteer een dag voor uw gratis inspectie (ma–vr 8–17u, zat 9–13u).</p>

      {/* Calendar */}
      <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm mb-5">
        {/* Month nav */}
        <div className="flex items-center justify-between mb-4">
          <button type="button" onClick={prevMonth} className="p-2 rounded-xl hover:bg-gray-100 transition-colors" aria-label="Vorige maand">
            <svg className="w-4 h-4 text-gray-600" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd"/>
            </svg>
          </button>
          <span className="font-bold text-teal-800 text-sm">{MONTHS_NL[viewMonth]} {viewYear}</span>
          <button type="button" onClick={nextMonth} className="p-2 rounded-xl hover:bg-gray-100 transition-colors" aria-label="Volgende maand">
            <svg className="w-4 h-4 text-gray-600" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd"/>
            </svg>
          </button>
        </div>
        {/* Day headers */}
        <div className="grid grid-cols-7 mb-1">
          {DAYS_NL.map((d) => (
            <div key={d} className={`text-center text-[10px] font-bold py-1 ${d === "Zo" ? "text-gray-300" : "text-gray-400"}`}>{d}</div>
          ))}
        </div>
        {/* Day cells */}
        <div className="grid grid-cols-7 gap-y-1">
          {Array.from({ length: firstDow }, (_, i) => <div key={`e-${i}`} />)}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const iso = toISO(viewYear, viewMonth, day);
            const dayDate = new Date(iso + "T12:00:00");
            const dow = dayDate.getDay(); // 0=Sun
            const isSunday = dow === 0;
            const isPast = dayDate < today;
            const isTooFar = dayDate > maxDate;
            const disabled = isSunday || isPast || isTooFar;
            const selected = iso === date;
            return (
              <button
                key={day}
                type="button"
                disabled={disabled}
                onClick={() => { onDate(iso); onTime(""); }}
                className={`text-sm h-9 w-full rounded-xl font-medium transition-all ${
                  selected
                    ? "bg-orange-400 text-white shadow-md shadow-orange-200 font-bold"
                    : disabled
                    ? "text-gray-200 cursor-not-allowed"
                    : "hover:bg-orange-50 hover:text-orange-500 text-teal-800"
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      {/* Time slots */}
      {date && (
        <div>
          <p className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">Beschikbare tijdstippen</p>
          {loadingSlots ? (
            <div className="flex items-center gap-2 text-sm text-gray-400 py-3">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              Tijdstippen laden...
            </div>
          ) : slots.length === 0 ? (
            <p className="text-sm text-gray-400 py-2">Geen vrije tijdstippen voor deze dag. Kies een andere dag.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {slots.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => onTime(slot)}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold border-2 transition-all ${
                    time === slot
                      ? "bg-orange-400 border-orange-400 text-white shadow-md shadow-orange-100"
                      : "border-gray-200 text-teal-800 hover:border-orange-300 hover:text-orange-500"
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Step 3: Contact info ─── */
function StepContact({
  data,
  onChange,
  errors,
}: {
  data: BookingData;
  onChange: (k: keyof BookingData, v: string) => void;
  errors: Partial<Record<keyof BookingData, string>>;
}) {
  function field(
    id: keyof BookingData,
    label: string,
    type = "text",
    placeholder = "",
    autoComplete = "",
    required = true,
  ) {
    return (
      <div>
        <label htmlFor={id} className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
          {label}{required && <span className="text-orange-400 ml-0.5">*</span>}
        </label>
        <input
          id={id}
          type={type}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={data[id]}
          onChange={(e) => onChange(id, e.target.value)}
          className={`w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-orange-300 transition ${
            errors[id] ? "border-red-400 bg-red-50" : "border-gray-200 bg-white"
          }`}
        />
        {errors[id] && <p className="text-red-500 text-xs mt-1">{errors[id]}</p>}
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-xl font-extrabold text-teal-800 mb-2">Uw contactgegevens</h2>
      <p className="text-sm text-gray-500 mb-6">We sturen een bevestiging naar uw e-mailadres.</p>
      <div className="space-y-4">
        {field("name", "Naam", "text", "Voornaam Achternaam", "name")}
        {field("phone", "Telefoonnummer", "tel", "+32 4xx xx xx xx", "tel")}
        {field("email", "E-mailadres", "email", "uw@email.be", "email")}
        {field("address", "Straat & huisnummer", "text", "Stationsstraat 12", "street-address")}
        <div className="grid grid-cols-2 gap-3">
          {field("postcode", "Postcode", "text", "2000", "postal-code")}
          {field("city", "Gemeente", "text", "Antwerpen", "address-level2")}
        </div>
        <div className="mt-2 p-4 rounded-xl bg-teal-50 border border-teal-100 text-xs text-teal-700 leading-relaxed">
          Uw gegevens worden uitsluitend gebruikt voor uw afspraak. Geen spam, geen derden.{" "}
          <a href="/privacy" className="underline">Privacybeleid</a>
        </div>
      </div>
    </div>
  );
}

/* ─── Step 4: Success ─── */
function StepSuccess({ data }: { data: BookingData }) {
  const service = SERVICES.find((s) => s.id === data.service);
  const dateFormatted = new Date(data.date + "T12:00:00").toLocaleDateString("nl-BE", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

  return (
    <div className="text-center py-4">
      <div className="mx-auto mb-5 h-18 w-18 rounded-full bg-green-100 flex items-center justify-center" style={{ width: 72, height: 72 }}>
        <svg className="w-9 h-9 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5"/>
        </svg>
      </div>
      <h2 className="text-2xl font-extrabold text-teal-800 mb-2">Afspraak bevestigd!</h2>
      <p className="text-gray-500 mb-6 text-sm">Een bevestigingsmail werd verstuurd naar <strong>{data.email}</strong>.</p>

      <div className="bg-teal-50 border border-teal-100 rounded-2xl p-5 text-left space-y-3 mb-6 max-w-sm mx-auto">
        <div className="flex items-center gap-3">
          <span className="text-teal-600">{service?.icon}</span>
          <div>
            <span className="text-xs text-gray-500 block">Dienst</span>
            <span className="font-bold text-teal-800 text-sm">{service?.label}</span>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <svg className="w-5 h-5 text-orange-400 mt-0.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd"/>
          </svg>
          <div>
            <span className="text-xs text-gray-500 block">Datum & tijdstip</span>
            <span className="font-bold text-teal-800 text-sm capitalize">{dateFormatted} om {data.time}</span>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <svg className="w-5 h-5 text-orange-400 mt-0.5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd"/>
          </svg>
          <div>
            <span className="text-xs text-gray-500 block">Adres</span>
            <span className="font-bold text-teal-800 text-sm">{data.address}, {data.postcode} {data.city}</span>
          </div>
        </div>
      </div>

      <p className="text-xs text-gray-400 leading-relaxed">
        Onze specialist staat bij u op de stoep voor een gratis en vrijblijvende inspectie.<br/>
        Vragen? Bel ons op{" "}
        <a href="tel:+32475330317" className="text-orange-400 font-semibold">+32 475 33 03 17</a>
      </p>
    </div>
  );
}

/* ─── Main Wizard ─── */
export function BookingWizard() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [data, setData] = useState<BookingData>({ ...EMPTY });
  const [errors, setErrors] = useState<Partial<Record<keyof BookingData, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  function set(k: keyof BookingData, v: string) {
    setData((d) => ({ ...d, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  }

  function validateStep3(): boolean {
    const e: Partial<Record<keyof BookingData, string>> = {};
    if (!data.name || data.name.length < 2) e.name = "Vul uw naam in.";
    if (!data.phone || data.phone.length < 8) e.phone = "Vul een geldig telefoonnummer in.";
    if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) e.email = "Vul een geldig e-mailadres in.";
    if (!data.address) e.address = "Vul uw straat en huisnummer in.";
    if (!data.postcode) e.postcode = "Vul uw postcode in.";
    if (!data.city) e.city = "Vul uw gemeente in.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit() {
    if (!validateStep3()) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Fout bij verzenden.");
      setStep(4);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Er is een fout opgetreden. Probeer het opnieuw.");
    } finally {
      setSubmitting(false);
    }
  }

  const canNext1 = !!data.service;
  const canNext2 = !!data.date && !!data.time;

  return (
    <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 sm:p-8">
      <Steps step={step} />

      {/* Step content */}
      <div className="min-h-[320px]">
        {step === 1 && (
          <StepService value={data.service} onSelect={(s) => set("service", s)} />
        )}
        {step === 2 && (
          <StepDatetime
            date={data.date}
            time={data.time}
            onDate={(d) => set("date", d)}
            onTime={(t) => set("time", t)}
          />
        )}
        {step === 3 && (
          <StepContact data={data} onChange={set} errors={errors} />
        )}
        {step === 4 && <StepSuccess data={data} />}
      </div>

      {/* Nav buttons */}
      {step < 4 && (
        <div className="mt-8 flex items-center gap-3">
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as typeof step)}
              className="px-5 py-3 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:border-gray-300 hover:bg-gray-50 transition-all"
            >
              ← Terug
            </button>
          )}

          {step === 1 && (
            <button
              type="button"
              disabled={!canNext1}
              onClick={() => setStep(2)}
              className="ml-auto px-7 py-3 rounded-xl bg-orange-400 hover:bg-orange-500 text-white font-bold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
            >
              Volgende →
            </button>
          )}

          {step === 2 && (
            <button
              type="button"
              disabled={!canNext2}
              onClick={() => setStep(3)}
              className="ml-auto px-7 py-3 rounded-xl bg-orange-400 hover:bg-orange-500 text-white font-bold text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
            >
              Volgende →
            </button>
          )}

          {step === 3 && (
            <div className="ml-auto flex flex-col items-end gap-2">
              {submitError && (
                <p className="text-red-500 text-xs">{submitError}</p>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="px-7 py-3 rounded-xl bg-orange-400 hover:bg-orange-500 text-white font-bold text-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-sm hover:shadow-md"
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                    Bezig...
                  </span>
                ) : "Afspraak bevestigen"}
              </button>
              <p className="text-[10px] text-gray-400">Gratis · Vrijblijvend · Geen spam</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
