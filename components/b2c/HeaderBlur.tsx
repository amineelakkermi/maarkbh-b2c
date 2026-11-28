"use client";

import { useEffect, useRef } from "react";

/** The carousel's soft edge, on the header side: what scrolls up under the header is blurred and faded from the top of the screen downwards, the
 *  strongest at the very top and gone ~10rem lower, so the page never meets the header in a hard line. Five stacked backdrop-blur layers (0.5 to 8px),
 *  each masked to a shorter band than the one before, make the blur grow smoothly instead of in steps. It sits just under the header (z 105 against its
 *  110), takes no pointer events, and leaves with the header when that hides. It is not there at the top of the page (see below). */
const LAYERS = [
  { blur: 0.5, to: 100 },
  { blur: 1, to: 78 },
  { blur: 2, to: 58 },
  { blur: 4, to: 40 },
  { blur: 8, to: 24 },
];

export function HeaderBlur({ hidden = false }: { hidden?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  // Nothing is under the header at the top of the page, so the band is not there either: it fades in over the first 96px of scrolling and fades out
  // again, the same way, on the way back up. Written onto the element on scroll (no re-render); the transition smooths the steps between scroll events.
  useEffect(() => {
    const sync = () => {
      if (box.current) box.current.style.opacity = hidden ? "0" : String(Math.min(1, Math.max(0, window.scrollY / 96)));
    };
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    return () => window.removeEventListener("scroll", sync);
  }, [hidden]);
  return (
    <div
      ref={box}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[105] h-40 opacity-0 transition-opacity duration-base ease-standard"
    >
      {LAYERS.map((l) => (
        <div
          key={l.blur}
          className="absolute inset-0"
          style={{
            backdropFilter: `blur(${l.blur}px)`,
            WebkitBackdropFilter: `blur(${l.blur}px)`,
            WebkitMaskImage: `linear-gradient(to bottom, #000 0%, transparent ${l.to}%)`,
            maskImage: `linear-gradient(to bottom, #000 0%, transparent ${l.to}%)`,
          }}
        />
      ))}
      {/* The fade: the page colour, solid-ish at the top and clear at the bottom. */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, color-mix(in srgb, var(--bg) 55%, transparent), transparent)" }} />
    </div>
  );
}
