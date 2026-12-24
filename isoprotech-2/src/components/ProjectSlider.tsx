// src/components/ProjectSlider.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";

export interface SlideProject {
  slug: string;
  title: string;
  location: string;
  workType: string[];
  photo: { src: string; alt: string };
  beforePhoto?: { src: string; alt: string };
}

function Arrow({ dir }: { dir: "left" | "right" }) {
  return (
    <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      {dir === "right" ? (
        <path fillRule="evenodd" d="M7.293 4.293a1 1 0 011.414 0l5 5a1 1 0 010 1.414l-5 5a1 1 0 01-1.414-1.414L11.586 10 7.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
      ) : (
        <path fillRule="evenodd" d="M12.707 15.707a1 1 0 01-1.414 0l-5-5a1 1 0 010-1.414l5-5a1 1 0 111.414 1.414L8.414 10l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
      )}
    </svg>
  );
}

function Slide({ p }: { p: SlideProject }) {
  const [showBefore, setShowBefore] = useState(false);
  const img = showBefore && p.beforePhoto ? p.beforePhoto : p.photo;

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white border border-gray-100 shadow-sm transition-shadow hover:shadow-xl">
      <div className="relative aspect-[4/3] overflow-hidden bg-gray-100">
        <Image
          key={img.src}
          src={img.src}
          alt={img.alt}
          fill
          className="object-cover transition-transform duration-700 group-hover:scale-105"
          sizes="(max-width: 640px) 85vw, (max-width: 1024px) 45vw, 30vw"
        />
        {p.beforePhoto && (
          <div className="absolute top-3 left-3 z-10 flex rounded-lg bg-white/90 backdrop-blur-sm p-0.5 text-[11px] font-bold shadow">
            <button
              type="button"
              onClick={() => setShowBefore(true)}
              aria-pressed={showBefore}
              className={`rounded-md px-2.5 py-1 transition-colors ${showBefore ? "bg-teal-800 text-white" : "text-teal-800"}`}
            >
              VOOR
            </button>
            <button
              type="button"
              onClick={() => setShowBefore(false)}
              aria-pressed={!showBefore}
              className={`rounded-md px-2.5 py-1 transition-colors ${!showBefore ? "bg-orange-400 text-white" : "text-teal-800"}`}
            >
              NA
            </button>
          </div>
        )}
      </div>
      <Link href={`/realisaties/${p.slug}`} className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {p.workType.slice(0, 3).map((w) => (
            <span key={w} className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-600">{w}</span>
          ))}
        </div>
        <h3 className="font-bold text-teal-800 leading-snug line-clamp-2 group-hover:text-orange-500 transition-colors">{p.title}</h3>
        <span className="mt-auto pt-3 flex items-center justify-between text-sm">
          <span className="flex items-center gap-1.5 text-gray-500">
            <svg className="h-4 w-4 text-orange-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" /></svg>
            {p.location}
          </span>
          <span className="font-semibold text-orange-400">Bekijk project →</span>
        </span>
      </Link>
    </div>
  );
}

export function ProjectSlider({ projects }: { projects: SlideProject[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const step = first ? first.offsetWidth + 16 : el.clientWidth;
    setActive(Math.round(el.scrollLeft / step));
    setAtStart(el.scrollLeft < 8);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    update();
    const el = trackRef.current;
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const scrollBy = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const step = first ? first.offsetWidth + 16 : el.clientWidth;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  const goTo = (i: number) => {
    const el = trackRef.current;
    const slide = el?.children[i] as HTMLElement | undefined;
    if (el && slide) el.scrollTo({ left: slide.offsetLeft - el.offsetLeft, behavior: "smooth" });
  };

  return (
    <div className="relative" role="region" aria-roledescription="carrousel" aria-label="Onze projecten">
      <div
        ref={trackRef}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 -mx-4 px-4 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {projects.map((p, i) => (
          <div
            key={p.slug}
            className="snap-start shrink-0 w-[85%] sm:w-[calc(50%-8px)] lg:w-[calc(33.333%-11px)]"
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} van ${projects.length}`}
          >
            <Slide p={p} />
          </div>
        ))}
      </div>

      {/* Arrows (desktop) */}
      <button
        type="button"
        onClick={() => scrollBy(-1)}
        disabled={atStart}
        aria-label="Vorige projecten"
        className="hidden md:flex absolute -left-5 top-[38%] z-10 h-11 w-11 items-center justify-center rounded-full bg-white text-teal-800 shadow-lg border border-gray-100 transition hover:bg-orange-400 hover:text-white disabled:opacity-0 disabled:pointer-events-none"
      >
        <Arrow dir="left" />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(1)}
        disabled={atEnd}
        aria-label="Volgende projecten"
        className="hidden md:flex absolute -right-5 top-[38%] z-10 h-11 w-11 items-center justify-center rounded-full bg-white text-teal-800 shadow-lg border border-gray-100 transition hover:bg-orange-400 hover:text-white disabled:opacity-0 disabled:pointer-events-none"
      >
        <Arrow dir="right" />
      </button>

      {/* Dots */}
      <div className="mt-6 flex justify-center gap-1.5">
        {projects.map((p, i) => (
          <button
            key={p.slug}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`Ga naar project ${i + 1}`}
            className={`h-2 rounded-full transition-all ${i === active ? "w-6 bg-orange-400" : "w-2 bg-gray-300 hover:bg-gray-400"}`}
          />
        ))}
      </div>
    </div>
  );
}
