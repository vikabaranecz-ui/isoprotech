// src/app/diensten/[slug]/page.tsx
// Dynamic service page — SSG with full SEO

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { services, getServiceBySlug, getRelatedServices } from "@/content/services";
import { getFaqsByIds } from "@/content/faqs";
import { getPostsBySlugs } from "@/content/blog";
import { serviceSchema, faqSchema } from "@/lib/seo";
import { BRAND } from "@/lib/constants";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumb } from "@/components/layout/Breadcrumb";
import { ContactForm } from "@/components/forms/ContactForm";

// Generate all service pages at build time
export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

// Dynamic metadata per service
export function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Metadata {
  const service = getServiceBySlug(params.slug);
  if (!service) return {};

  return {
    title: service.seo.title,
    description: service.seo.description,
    keywords: service.seo.keywords,
    alternates: {
      canonical: `${BRAND.url}/diensten/${service.slug}`,
    },
    openGraph: {
      title: service.seo.title,
      description: service.seo.description,
      url: `${BRAND.url}/diensten/${service.slug}`,
      type: "website",
    },
  };
}

export default function ServicePage({
  params,
}: {
  params: { slug: string };
}) {
  const service = getServiceBySlug(params.slug);
  if (!service) notFound();

  const related = getRelatedServices(service.id);
  const relatedArticles = getPostsBySlugs(service.relatedBlogSlugs ?? []);
  const serviceFaqs = getFaqsByIds(service.faqIds);
  const serviceUrl = `${BRAND.url}/diensten/${service.slug}`;

  return (
    <>
      <JsonLd
        data={serviceSchema({
          name: service.name,
          description: service.seo.description,
          url: serviceUrl,
        })}
      />
      {serviceFaqs.length > 0 && (
        <JsonLd data={faqSchema(serviceFaqs.map((f) => ({ question: f.question, answer: f.answer })))} />
      )}

      {/* Hero */}
      <section className="relative min-h-[420px] flex items-center overflow-hidden">
        {/* Background image */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${service.photo.src})` }}
        />
        <div className="absolute inset-0 bg-teal-900/70" />
        <div className="relative mx-auto max-w-4xl px-6 py-32 text-center">
          <span className="mb-4 inline-block rounded-full bg-orange-500/20 px-5 py-2 text-sm font-semibold text-orange-300 border border-orange-500/20">
            {service.name}
          </span>
          <h1 className="text-4xl font-extrabold text-white md:text-5xl leading-tight mb-6">
            {service.antwerpPage ? `${service.name} voor uw woning` : `${service.name} in Antwerpen en omgeving`}
          </h1>
          <p className="text-lg text-white/70 max-w-2xl mx-auto leading-relaxed">
            {service.heroDesc}
          </p>
          {service.antwerpPage && (
            <p className="mt-6 text-white/80">
              Woont u in of rond Antwerpen? Bekijk prijzen, projecten en premies op{" "}
              <Link href={service.antwerpPage.href} className="font-semibold text-orange-300 underline underline-offset-2 hover:text-orange-200">
                {service.antwerpPage.label}
              </Link>
              .
            </p>
          )}
        </div>
      </section>

      {/* Breadcrumb */}
      <div className="mx-auto max-w-7xl px-6">
        <Breadcrumb
          items={[
            { label: "Diensten", href: "/diensten" },
            { label: service.name, href: `/diensten/${service.slug}` },
          ]}
        />
      </div>

      {/* Benefits + Process */}
      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 lg:grid-cols-2">
          {/* Benefits */}
          <div>
            <span className="text-sm font-bold tracking-widest text-orange-500 uppercase">
              Voordelen
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-teal-800">
              Waarom {service.name.toLowerCase()}?
            </h2>
            <ul className="mt-8 space-y-4">
              {service.benefits.map((b, i) => (
                <li key={i} className="flex items-start gap-4">
                  <svg
                    className="mt-0.5 h-5 w-5 shrink-0 text-orange-500"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle cx="10" cy="10" r="10" fill="currentColor" opacity="0.15" />
                    <path
                      d="M6 10l3 3 5-5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="text-gray-600 leading-relaxed">{b}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Process */}
          <div>
            <span className="text-sm font-bold tracking-widest text-orange-500 uppercase">
              Onze aanpak
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-teal-800">
              Hoe wij te werk gaan
            </h2>
            <ol className="mt-8 space-y-8">
              {[
                {
                  step: "01",
                  title: "Gratis inspectie",
                  desc: "Wij komen vrijblijvend bij u langs om de situatie te beoordelen en gericht advies te geven.",
                },
                {
                  step: "02",
                  title: "Duidelijke offerte",
                  desc: "Na de inspectie ontvangt u een heldere offerte zonder verplichtingen of verborgen kosten.",
                },
                {
                  step: "03",
                  title: "Vakkundige uitvoering",
                  desc: "Onze vakmensen voeren de werken correct en veilig uit, met kwaliteitscontrole in elke fase.",
                },
                {
                  step: "04",
                  title: "Nette oplevering",
                  desc: "Wij ronden alles correct af en laten het netjes achter, precies zoals afgesproken.",
                },
              ].map((s) => (
                <li key={s.step} className="relative pl-16">
                  <span className="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500/10 text-sm font-extrabold text-orange-500">
                    {s.step}
                  </span>
                  <h3 className="font-bold text-teal-800">{s.title}</h3>
                  <p className="mt-1 text-sm text-gray-600 leading-relaxed">
                    {s.desc}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Related services */}
      {related.length > 0 && (
        <section className="bg-stone-100 py-16">
          <div className="mx-auto max-w-7xl px-6">
            <h2 className="text-2xl font-extrabold text-teal-800 mb-8">
              Gerelateerde diensten
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((rs) => (
                <a
                  key={rs.id}
                  href={`/diensten/${rs.slug}`}
                  className="group block rounded-2xl bg-white p-6 border border-gray-100 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"
                >
                  <h3 className="font-bold text-teal-800 group-hover:text-orange-500 transition-colors">
                    {rs.name}
                  </h3>
                  <p className="mt-2 text-sm text-gray-600 leading-relaxed">
                    {rs.shortDesc}
                  </p>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Related articles */}
      {relatedArticles.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 py-16">
          <h2 className="text-2xl font-extrabold text-teal-800 mb-8">
            Gerelateerde artikels
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {relatedArticles.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group block rounded-xl bg-stone-50 border border-gray-100 p-5 transition-all hover:border-orange-200 hover:shadow-sm"
              >
                <span className="text-xs font-bold text-orange-400">
                  {post.category}
                </span>
                <h4 className="mt-1 font-bold text-teal-800 group-hover:text-orange-400 transition-colors leading-snug">
                  {post.title}
                </h4>
                <p className="mt-2 text-sm text-gray-500">{post.readTime}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* FAQ */}
      {serviceFaqs.length > 0 && (
        <section className="mx-auto max-w-3xl px-6 py-16">
          <span className="text-sm font-bold tracking-widest text-orange-500 uppercase">
            Veelgestelde vragen
          </span>
          <h2 className="mt-2 text-3xl font-extrabold text-teal-800 mb-10">
            Alles over {service.name.toLowerCase()}
          </h2>
          <div className="divide-y divide-gray-100">
            {serviceFaqs.map((faq) => (
              <details key={faq.id} className="group py-5">
                <summary className="flex cursor-pointer items-center justify-between font-semibold text-teal-800 list-none">
                  <span className="pr-4">{faq.question}</span>
                  <svg
                    className="h-5 w-5 shrink-0 text-orange-500 transition-transform group-open:rotate-45"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M10 4v12M4 10h12"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </summary>
                <p className="mt-3 text-gray-600 leading-relaxed pr-8">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* CTA + Form */}
      <section className="bg-teal-900 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid gap-12 lg:grid-cols-2 items-start">
            <div>
              <h2 className="text-3xl font-extrabold text-white mb-4">
                Interesse in {service.name.toLowerCase()}?
              </h2>
              <p className="text-white/60 leading-relaxed mb-8">
                Vraag vandaag nog een gratis inspectie en vrijblijvende offerte
                aan. Wij nemen binnen 24 uur contact met u op.
              </p>
              <div className="flex flex-wrap gap-4">
                <a
                  href={`tel:${BRAND.phone}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-3 font-bold text-white transition hover:bg-orange-400"
                >
                  Bel ons
                </a>
                <a
                  href={BRAND.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-orange-500 px-6 py-3 font-bold text-orange-400 transition hover:bg-orange-500/10"
                >
                  WhatsApp
                </a>
              </div>
            </div>
            <ContactForm
              defaultService={
                service.id.includes("dak") ? "dakwerken" :
                service.id === "asbestverwijdering" ? "asbestverwijdering" :
                "gevelwerken"
              }
            />
          </div>
        </div>
      </section>
    </>
  );
}
