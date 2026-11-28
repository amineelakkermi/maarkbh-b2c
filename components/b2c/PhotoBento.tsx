"use client";

import { useState } from "react";
import Image from "next/image";
import { LayoutGrid } from "lucide-react";
import { CarCarousel } from "@/components/b2c/CarCarousel";
import { PhotoLightbox } from "@/components/shared/PhotoLightbox";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

export type BentoPhoto = { src: string; label: string };

/** Photos as a bento grid (a swipeable carousel on phones): one large photo beside a 2×2 block of four, with a "Show all photos" button that opens the full-size
 *  viewer. Any tile opens the viewer at that photo. On phones one large photo beside a column of two. */
export function PhotoBento({ photos, ar, title }: { photos: BentoPhoto[]; ar: boolean; title?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const n = photos.length;
  if (n === 0) return null;

  const tile = (p: BentoPhoto, i: number, cls: string) => (
    <button
      key={p.src}
      type="button"
      onClick={() => setOpen(i)}
      aria-label={p.label}
      className={`group relative block cursor-pointer overflow-hidden border-0 bg-mk-bg p-0 ${cls}`}
    >
      <Image
        src={p.src}
        alt={p.label}
        width={1200}
        height={800}
        unoptimized
        className="h-full w-full object-cover transition-transform duration-slow ease-standard group-hover:scale-[1.03]"
      />
      {/* The photo's caption, shown inside the photo on hover / focus (not the app-wide tooltip, which would float outside the grid) */}
      <span className="mk-caption pointer-events-none absolute bottom-2 start-2 max-w-[calc(100%-1rem)] truncate rounded-pill mk-glass-strong px-2.5 py-1 font-medium text-mk-ink-900 opacity-0 transition-opacity duration-base ease-standard group-hover:opacity-100 group-focus-visible:opacity-100">
        {p.label}
      </span>
    </button>
  );

  // From `sm`: one large photo beside a 2×2 block of four (5+ photos), or a plain row. On phones: one large photo with a column of
  // two beside it (the large one first, so it sits on the start side).
  const bento = n >= 5;
  const stacked = n >= 3;
  const cols = bento
    ? "sm:grid-cols-4 sm:grid-rows-2"
    : n > 1
      ? "sm:grid-cols-2"
      : "";
  const phone = stacked ? "grid-cols-3 grid-rows-2" : n > 1 ? "grid-cols-2" : "";
  return (
    <div className="relative">
      {/* Phones: the same depth carousel as the home page's cars (the centre photo largest, the others smaller and dimmer, dots below). */}
      <div className="-mt-6 sm:hidden [&_[role=tablist]]:!mt-2">
        <CarCarousel
          items={photos}
          keyOf={(p) => p.src}
          labelOf={(p) => p.label}
          ariaLabel={title ?? T("Photos", "الصور", ar)}
          className="mt-0"
          compact
          crisp
          renderItem={(p) => (
            <button
              type="button"
              onClick={() => setOpen(photos.indexOf(p))}
              aria-label={p.label}
              className="relative block aspect-[3/2] w-full cursor-pointer overflow-hidden rounded-xl border-0 bg-mk-bg p-0 shadow-[0_10px_28px_-8px_rgba(15,20,48,0.28)] ring-1 ring-black/5 transition-transform duration-150 ease-out active:scale-[0.985]"
            >
              <Image src={p.src} alt={p.label} width={1200} height={800} unoptimized className="h-full w-full object-cover" />
              {/* The photo's name, bottom right of the picture: it rises into place when the photo becomes the active one (only the badge animates, never the card). */}
              <span className="mk-caption pointer-events-none absolute bottom-3 right-3 max-w-[calc(100%-1.5rem)] translate-y-4 truncate rounded-pill mk-glass-strong px-2.5 py-1 font-medium text-mk-ink-900 opacity-0 transition-[translate,opacity] duration-500 ease-out [[data-active='1']_&]:translate-y-0 [[data-active='1']_&]:opacity-100">
                {p.label}
              </span>
            </button>
          )}
        />
      </div>

      <div className={`hidden h-56 gap-1 overflow-hidden mk-card rounded-lg sm:grid sm:h-80 lg:h-[24rem] ${phone} ${cols}`}>
        {tile(photos[0], 0, stacked ? "col-span-2 row-span-2" + (bento ? "" : " sm:col-span-1 sm:row-span-1") : "")}
        {photos.slice(1, bento ? 5 : n).map((p, k) => tile(p, k + 1, stacked && k >= 2 ? "max-sm:hidden" : ""))}
      </div>

      <button
        type="button"
        onClick={() => setOpen(0)}
        className="mk-body-sm absolute bottom-3 end-3 hidden sm:inline-flex cursor-pointer items-center gap-2 rounded-pill mk-glass-strong px-3 py-1.5 font-medium text-mk-ink-900 transition-colors hover:opacity-90"
      >
        <LayoutGrid size={15} aria-hidden="true" />
        {T("Show all photos", "عرض كل الصور", ar)}
        <span className="text-mk-ink-500">({n})</span>
      </button>

      <PhotoLightbox ar={ar} title={title} photos={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
    </div>
  );
}
