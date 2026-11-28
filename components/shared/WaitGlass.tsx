"use client";

import { useEffect, useId, useRef } from "react";

/** The sand glass for waiting that ends in an answer or a timeout (a request with an office, a customer's reply): not for a countdown, which has the
 *  timer icon. It runs on its own, in a loop: the sand pours from the upper bulb into the lower one, then the glass turns over (half a turn, eased)
 *  and pours again. It is drawn in the brand's gradient (mint, blue, violet) and glows, the glow breathing with the loop. Everything is drawn straight
 *  onto the SVG each frame, so it re-renders nothing. A visitor who asked for less motion gets it still, with the upper bulb full and a steady glow. */
export function WaitGlass({ size = 14, className = "", glow: glows = true }: { size?: number; className?: string; /** The breathing glow (on by default); off where something else around it already glows. */ glow?: boolean }) {
  // useId gives ":r1:" (or with « » in newer React): not safe inside url(#…), so only letters, digits and dashes are kept.
  const id = `wg-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const svg = useRef<SVGSVGElement>(null);
  const turn = useRef<SVGGElement>(null);
  const top = useRef<SVGPolygonElement>(null);
  const bottom = useRef<SVGPolygonElement>(null);
  const glow = (strength: number) => {
    if (glows && svg.current) svg.current.style.filter = `drop-shadow(0 0 ${(size / 14) * (0.8 + 1.2 * strength)}px color-mix(in srgb, var(--color-mk-blue-500) ${Math.round(30 + 30 * strength)}%, transparent))`;
  };
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      glow(0.5);
      return;
    }
    const POUR = 1600;
    const TURN = 400;
    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const elapsed = now - start;
      const t = elapsed % (POUR + TURN);
      const pouring = t < POUR;
      const f = pouring ? 1 - t / POUR : 0; // share of the sand still in the upper bulb
      const e = pouring ? 0 : (t - POUR) / TURN;
      const eased = e < 0.5 ? 2 * e * e : 1 - Math.pow(-2 * e + 2, 2) / 2;
      turn.current?.setAttribute("transform", `rotate(${180 * eased} 12 12)`);
      // Each bulb is a triangle (apex at y=12, base 10 wide at y=2 / y=22): the sand is the part of it below / above its level.
      const ty = 12 - 10 * f;
      const th = 5 - (5 * (ty - 2)) / 10;
      const by = 22 - 10 * (1 - f);
      const bh = (5 * (by - 12)) / 10;
      top.current?.setAttribute("points", f > 0.02 ? `${12 - th},${ty} ${12 + th},${ty} 12,12` : "");
      bottom.current?.setAttribute("points", f < 0.98 ? `${12 - bh},${by} ${12 + bh},${by} 17,22 7,22` : "");
      glow((Math.sin(elapsed / 300) + 1) / 2);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the loop reads only refs and the size, which does not change while it runs
  }, []);
  // The colour after the reference is what is drawn if the gradient can not be found.
  // Large, the glass is drawn with a thin line (a 2-unit stroke is right at 14px but heavy at 72px).
  const gradient = `url(#${id}) #4170e4`;
  return (
    <svg ref={svg} width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth={size >= 32 ? 0.9 : 2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <defs>
        {/* In the drawing's own units (a bulb is flat at its rim, so a per-shape gradient would have no height to run over). */}
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="21" y2="22">
          <stop offset="0%" style={{ stopColor: "var(--color-mk-mint-500)" }} />
          <stop offset="50%" style={{ stopColor: "var(--color-mk-blue-500)" }} />
          <stop offset="100%" style={{ stopColor: "var(--color-mk-violet-500)" }} />
        </linearGradient>
      </defs>
      <g ref={turn} stroke={gradient}>
        <polygon ref={top} points="7,2 17,2 12,12" fill={gradient} stroke="none" opacity="0.85" />
        <polygon ref={bottom} points="" fill={gradient} stroke="none" opacity="0.85" />
        <path d="M5 22h14" />
        <path d="M5 2h14" />
        <path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22" />
        <path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" />
      </g>
    </svg>
  );
}
