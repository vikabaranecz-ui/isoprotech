import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BRAND } from "@/lib/constants";
import { visitDateLabel } from "@/lib/confirmation";
import { cancelBooking, verifyCancelToken } from "@/lib/cancel";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Afspraak annuleren",
  robots: { index: false, follow: false },
};

const CARD = "w-full max-w-md rounded-2xl bg-white border border-gray-100 shadow-sm p-8 text-center";
const TEAL = "#1E4C59";

export default async function CancelPage({
  searchParams,
}: {
  searchParams: { token?: string; done?: string; error?: string };
}) {
  const token = searchParams.token ?? "";
  const payload = verifyCancelToken(token);

  // Server Action: validate again on the server, then cancel. A plain GET of the
  // link (link scanners, prefetch) never cancels — only this explicit submit does.
  async function cancelAction(formData: FormData) {
    "use server";
    const submitted = String(formData.get("token") ?? "");
    const data = verifyCancelToken(submitted);
    if (!data) redirect("/afspraak/annuleren?error=1");
    try {
      await cancelBooking(data);
    } catch (err) {
      console.error("[Cancel] failed:", err);
      redirect(`/afspraak/annuleren?token=${encodeURIComponent(submitted)}&error=1`);
    }
    redirect(`/afspraak/annuleren?token=${encodeURIComponent(submitted)}&done=1`);
  }

  let body: React.ReactNode;

  if (searchParams.error) {
    body = (
      <>
        <h1 className="text-xl font-semibold text-gray-900">Er ging iets mis</h1>
        <p className="mt-3 text-gray-600">
          We konden uw afspraak niet annuleren. Bel ons op{" "}
          <a href={`tel:${BRAND.phone.replace(/\s/g, "")}`} className="font-semibold" style={{ color: TEAL }}>
            {BRAND.phoneDisplay}
          </a>{" "}
          en we regelen het meteen.
        </p>
      </>
    );
  } else if (searchParams.done) {
    body = (
      <>
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-2xl">
          ✓
        </div>
        <h1 className="text-xl font-semibold text-gray-900">Afspraak geannuleerd</h1>
        <p className="mt-3 text-gray-600">
          Bedankt om het ons te laten weten. Het tijdslot is weer vrij.
        </p>
        <Link
          href="/contact"
          className="mt-6 inline-block rounded-lg px-5 py-3 font-semibold text-white"
          style={{ background: TEAL }}
        >
          Een nieuwe afspraak inplannen
        </Link>
      </>
    );
  } else if (!payload) {
    body = (
      <>
        <h1 className="text-xl font-semibold text-gray-900">Link ongeldig of verlopen</h1>
        <p className="mt-3 text-gray-600">
          Deze annuleringslink werkt niet meer. Bel ons op{" "}
          <a href={`tel:${BRAND.phone.replace(/\s/g, "")}`} className="font-semibold" style={{ color: TEAL }}>
            {BRAND.phoneDisplay}
          </a>{" "}
          of mail naar{" "}
          <a href={`mailto:${BRAND.email}`} className="font-semibold" style={{ color: TEAL }}>
            {BRAND.email}
          </a>
          .
        </p>
      </>
    );
  } else {
    const when = `${visitDateLabel(payload.d)} om ${payload.t}`;
    body = (
      <>
        <h1 className="text-xl font-semibold text-gray-900">Afspraak annuleren</h1>
        <p className="mt-3 text-gray-600">Uw plaatsbezoek staat gepland op:</p>
        <p className="mt-1 font-semibold text-gray-900">{when}</p>
        <form action={cancelAction} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <button
            type="submit"
            className="w-full rounded-lg px-5 py-3 font-semibold text-white"
            style={{ background: TEAL }}
          >
            Ja, afspraak annuleren
          </button>
        </form>
        <p className="mt-5 text-sm text-gray-500">
          Liever verzetten?{" "}
          <Link href="/contact" className="font-semibold underline" style={{ color: TEAL }}>
            Plan een nieuw moment
          </Link>
          .
        </p>
      </>
    );
  }

  return (
    <main className="flex min-h-[70vh] items-center justify-center bg-stone-50 px-4 py-16">
      <div className={CARD}>
        <p className="mb-6 text-sm font-bold tracking-wide" style={{ color: TEAL }}>
          {BRAND.name}
        </p>
        {body}
      </div>
    </main>
  );
}
