"use client";

import { useState } from "react";
import Image from "next/image";

interface PhotoData {
  src: string;
  alt: string;
  width: number;
  height: number;
}

interface ProjectPhotoGalleryProps {
  mainPhoto: PhotoData;
  beforePhoto?: PhotoData;
  extraBeforeAfterPairs?: Array<{ before: PhotoData; after: PhotoData }>;
  extraPhotos?: PhotoData[];
}

interface LightboxPhoto extends PhotoData {
  label?: string;
}

export function ProjectPhotoGallery({
  mainPhoto,
  beforePhoto,
  extraBeforeAfterPairs,
  extraPhotos,
}: ProjectPhotoGalleryProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Build flat array of all photos in display order
  const allPhotos: LightboxPhoto[] = [];
  if (beforePhoto) {
    allPhotos.push({ ...beforePhoto, label: "VOOR" });
    allPhotos.push({ ...mainPhoto, label: "NA" });
    extraBeforeAfterPairs?.forEach((pair) => {
      allPhotos.push({ ...pair.before, label: "VOOR" });
      allPhotos.push({ ...pair.after, label: "NA" });
    });
  } else {
    allPhotos.push({ ...mainPhoto });
    extraPhotos?.forEach((p) => allPhotos.push({ ...p }));
  }

  const lp = lightboxIndex !== null ? allPhotos[lightboxIndex] : null;

  function prev() {
    if (lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex - 1 + allPhotos.length) % allPhotos.length);
  }
  function next() {
    if (lightboxIndex === null) return;
    setLightboxIndex((lightboxIndex + 1) % allPhotos.length);
  }

  return (
    <>
      <div className="space-y-4">
        {beforePhoto ? (
          <>
            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                className="relative aspect-[3/4] rounded-2xl overflow-hidden cursor-zoom-in group"
                onClick={() => setLightboxIndex(0)}
                aria-label="Vergroot foto VOOR"
              >
                <Image
                  src={beforePhoto.src}
                  alt={beforePhoto.alt}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  sizes="(max-width:640px)100vw,50vw"
                  priority
                />
                <span className="absolute top-4 left-4 bg-red-500/90 text-white text-sm font-bold px-4 py-1.5 rounded-xl">
                  VOOR
                </span>
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center">
                  <svg className="h-10 w-10 text-white opacity-0 group-hover:opacity-80 transition-opacity drop-shadow-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
                  </svg>
                </div>
              </button>
              <button
                type="button"
                className="relative aspect-[3/4] rounded-2xl overflow-hidden cursor-zoom-in group"
                onClick={() => setLightboxIndex(1)}
                aria-label="Vergroot foto NA"
              >
                <Image
                  src={mainPhoto.src}
                  alt={mainPhoto.alt}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  sizes="(max-width:640px)100vw,50vw"
                  priority
                />
                <span className="absolute top-4 right-4 bg-green-500/90 text-white text-sm font-bold px-4 py-1.5 rounded-xl">
                  NA
                </span>
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center">
                  <svg className="h-10 w-10 text-white opacity-0 group-hover:opacity-80 transition-opacity drop-shadow-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
                  </svg>
                </div>
              </button>
            </div>
            {extraBeforeAfterPairs?.map((pair, i) => (
              <div key={i} className="grid sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  className="relative aspect-[3/4] rounded-2xl overflow-hidden cursor-zoom-in group"
                  onClick={() => setLightboxIndex(2 + i * 2)}
                  aria-label="Vergroot foto VOOR"
                >
                  <Image
                    src={pair.before.src}
                    alt={pair.before.alt}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width:640px)100vw,50vw"
                  />
                  <span className="absolute top-4 left-4 bg-red-500/90 text-white text-sm font-bold px-4 py-1.5 rounded-xl">
                    VOOR
                  </span>
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center">
                    <svg className="h-10 w-10 text-white opacity-0 group-hover:opacity-80 transition-opacity drop-shadow-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
                    </svg>
                  </div>
                </button>
                <button
                  type="button"
                  className="relative aspect-[3/4] rounded-2xl overflow-hidden cursor-zoom-in group"
                  onClick={() => setLightboxIndex(2 + i * 2 + 1)}
                  aria-label="Vergroot foto NA"
                >
                  <Image
                    src={pair.after.src}
                    alt={pair.after.alt}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width:640px)100vw,50vw"
                  />
                  <span className="absolute top-4 right-4 bg-green-500/90 text-white text-sm font-bold px-4 py-1.5 rounded-xl">
                    NA
                  </span>
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center">
                    <svg className="h-10 w-10 text-white opacity-0 group-hover:opacity-80 transition-opacity drop-shadow-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
                    </svg>
                  </div>
                </button>
              </div>
            ))}
          </>
        ) : (
          <>
            <button
              type="button"
              className="relative w-full rounded-2xl overflow-hidden cursor-zoom-in group"
              onClick={() => setLightboxIndex(0)}
              aria-label="Vergroot foto"
            >
              <Image
                src={mainPhoto.src}
                alt={mainPhoto.alt}
                width={mainPhoto.width}
                height={mainPhoto.height}
                className="w-full h-auto rounded-2xl transition-transform duration-300 group-hover:scale-[1.02]"
                sizes="(max-width:768px)100vw,900px"
                priority
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center">
                <svg className="h-12 w-12 text-white opacity-0 group-hover:opacity-80 transition-opacity drop-shadow-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
                </svg>
              </div>
            </button>
            {extraPhotos && extraPhotos.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {extraPhotos.map((photo, i) => (
                  <button
                    key={i}
                    type="button"
                    className="relative aspect-[3/4] rounded-2xl overflow-hidden cursor-zoom-in group"
                    onClick={() => setLightboxIndex(1 + i)}
                    aria-label={`Vergroot foto ${i + 2}`}
                  >
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                      sizes="(max-width:640px)100vw,(max-width:1024px)50vw,33vw"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 flex items-center justify-center">
                      <svg className="h-10 w-10 text-white opacity-0 group-hover:opacity-80 transition-opacity drop-shadow-lg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6" />
                      </svg>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null && lp && (
        <div
          className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setLightboxIndex(null);
            if (e.key === "ArrowLeft") prev();
            if (e.key === "ArrowRight") next();
          }}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
        >
          {/* Close */}
          <button
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors"
            aria-label="Sluiten"
          >
            <svg className="h-6 w-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>

          {/* Prev */}
          {allPhotos.length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); prev(); }}
              className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors"
              aria-label="Vorige foto"
            >
              <svg className="h-6 w-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
          )}

          {/* Next */}
          {allPhotos.length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); next(); }}
              className="absolute right-16 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-colors"
              aria-label="Volgende foto"
            >
              <svg className="h-6 w-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          )}

          {/* Photo */}
          <div
            className="relative max-w-4xl max-h-[85vh] w-full flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative w-full" style={{ maxHeight: "calc(85vh - 70px)" }}>
              <Image
                src={lp.src}
                alt={lp.alt}
                width={lp.width}
                height={lp.height}
                className="w-auto max-w-full max-h-[calc(85vh-70px)] mx-auto rounded-xl object-contain"
                style={{ maxHeight: "calc(85vh - 70px)" }}
                priority
              />
              {lp.label && (
                <span className={`absolute top-3 ${lp.label === "VOOR" ? "left-3 bg-red-500/90" : "right-3 bg-green-500/90"} text-white text-xs font-bold px-3 py-1 rounded-lg`}>
                  {lp.label}
                </span>
              )}
            </div>
            <div className="mt-3 flex items-center gap-3">
              {lp.label && (
                <span className={`text-xs font-bold px-2.5 py-1 rounded-md ${lp.label === "VOOR" ? "bg-red-500/20 text-red-300" : "bg-green-500/20 text-green-300"}`}>
                  {lp.label}
                </span>
              )}
              <p className="text-white/60 text-xs text-center">{lp.alt}</p>
              {allPhotos.length > 1 && (
                <span className="text-white/40 text-xs ml-auto">{lightboxIndex + 1} / {allPhotos.length}</span>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
