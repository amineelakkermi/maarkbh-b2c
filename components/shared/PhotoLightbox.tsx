"use client";

import { useEffect, useRef } from "react";
import Slider from "react-slick";
import "slick-carousel/slick/slick.css";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton, Modal } from "@/components/ui";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

export type LightboxPhoto = { src: string; label?: string };

/** Full-size photo viewer in a modal: the vehicle's details as the title, a touch-swipeable slick carousel whose photos
 * fill the modal's width, previous / next arrows, and a thumbnail strip underneath. `index === null` = closed. */
export function PhotoLightbox({ ar, photos, index, onIndex, onClose, title }: {
  ar: boolean; photos: LightboxPhoto[]; index: number | null; onIndex: (i: number) => void; onClose: () => void;
  /** Vehicle details, e.g. "Hyundai Sonata · DEF 5678". */
  title?: string;
}) {
  const slider = useRef<Slider>(null);
  const n = photos.length;
  const cur = index !== null ? photos[index] : undefined;
  const isOpen = index !== null && Boolean(cur);
  // Jump straight to the clicked photo when the viewer opens. slick's `initialSlide` is unreliable in RTL (it counts from the
  // other end), so position it explicitly once the slider has mounted.
  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => slider.current?.slickGoTo(index ?? 0, true), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  return (
    <Modal open={index !== null && Boolean(cur)} onClose={onClose} variant="centered" size="5xl" title={title ?? (cur?.label ?? "")} flush overlayHeader dismissOnOutside>
      {cur && (
        <div className="flex flex-col" dir={ar ? "rtl" : "ltr"}>
          <div className="mk-lightbox relative overflow-hidden lg:h-[72vh]">
            {/* Photo + its arrows and caption: arrows centre on the photo, not on the thumbnail strip under it. */}
            <div className="relative lg:h-full">
            <Slider
              ref={slider}
              rtl={ar}
              arrows={false}
              dots={false}
              infinite={n > 1}
              swipe
              touchMove
              draggable
              speed={300}
              afterChange={onIndex}
            >
              {photos.map((p, i) => (
                <div key={i}>
                  <img src={p.src} alt={p.label ?? ""} draggable={false} className="block w-full aspect-[3/2] lg:aspect-auto lg:h-full object-cover select-none" />
                </div>
              ))}
            </Slider>
            {cur.label && (
              <div className={`absolute inset-x-0 flex justify-center pointer-events-none ${n > 1 ? "bottom-3 lg:bottom-[5.75rem]" : "bottom-3"}`}>
                <span className="mk-caption text-white bg-black/55 px-3 py-1 rounded-pill">{cur.label} · {(index ?? 0) + 1}/{n}</span>
              </div>
            )}
            {n > 1 && (
              <>
                <IconButton size="md" variant="ghost" aria-label={T("Previous photo", "الصورة السابقة", ar)} onClick={() => slider.current?.slickPrev()} className="absolute start-3 top-1/2 -translate-y-1/2 z-10 !bg-black/50 !text-white hover:!bg-black/70">
                  {ar ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                </IconButton>
                <IconButton size="md" variant="ghost" aria-label={T("Next photo", "الصورة التالية", ar)} onClick={() => slider.current?.slickNext()} className="absolute end-3 top-1/2 -translate-y-1/2 z-10 !bg-black/50 !text-white hover:!bg-black/70">
                  {ar ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
                </IconButton>
              </>
            )}
            </div>
            {n > 1 && (
              /* Phones: a plain strip under the photo (the photo keeps its own height). From lg: overlaid on the photo's foot. */
              <div className="flex justify-center gap-2 flex-wrap px-3 py-3 bg-mk-bg lg:absolute lg:inset-x-0 lg:bottom-0 lg:pb-6 lg:pt-12 lg:bg-transparent lg:bg-gradient-to-t lg:from-black/60 lg:to-transparent">
                {photos.map((p, i) => (
                  <button key={i} type="button" title={p.label} onClick={() => slider.current?.slickGoTo(i)}
                    className="w-16 h-12 rounded-sm overflow-hidden p-0 border-2 transition-all cursor-pointer shrink-0"
                    style={{ borderColor: i === index ? "var(--color-mk-blue-500)" : "rgba(255,255,255,0.35)", opacity: i === index ? 1 : 0.75 }}>
                    <img src={p.src} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
