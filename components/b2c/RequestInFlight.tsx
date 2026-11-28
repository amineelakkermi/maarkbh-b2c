"use client";

import { CarFront, UserRound } from "lucide-react";

// One sweep along the track, in seconds, and the width of the light that makes it, in drawing units.
const SWEEP = 2.4;
const LIGHT = 64;

/** A request on its way: the customer on one side, the car on the other, and a thin track between them. The scene is there at once and the only
 *  thing that moves is a band of light, in the brand's gradient, sweeping along the track from the customer to the car: one slow, even motion on
 *  a quiet loop, the way an indeterminate progress bar moves. No dots, rings or bounces. It is the gradient's own (animate on its two ends), so it
 *  needs no stylesheet and re-renders nothing; for a visitor who asked for less motion the track is a still line. The customer is the mint end of
 *  the brand gradient (into blue), the car the violet end (from blue). The customer sits at the reading start (the right in Arabic). */
export function RequestInFlight({ ar }: { ar: boolean }) {
  const calm = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const you = ar ? 164 : 36;
  const car = ar ? 36 : 164;
  const from = ar ? 138 : 62;
  const to = ar ? 62 : 138;
  const dir = to > from ? 1 : -1;
  const stop = (offset: string, token: string, opacity = 1) => <stop offset={offset} style={{ stopColor: `var(--color-mk-${token}-500)`, stopOpacity: opacity }} />;
  return (
    <div className="flex w-full max-w-[12.5rem] flex-col items-center">
      <svg viewBox="0 0 200 72" className="h-auto w-full overflow-visible" role="img" aria-label={ar ? "طلبك في الطريق إلى المكتب" : "Your request is on its way to the office"}>
        <defs>
          <linearGradient id="rf-you" x1="0" y1="0" x2="1" y2="1">{stop("0%", "mint")}{stop("100%", "blue")}</linearGradient>
          <linearGradient id="rf-car" x1="0" y1="0" x2="1" y2="1">{stop("0%", "blue")}{stop("100%", "violet")}</linearGradient>
          {/* The band of light: clear at both ends, mint to violet in the middle. Its two ends travel the length of the track and a little beyond. */}
          <linearGradient id="rf-light" gradientUnits="userSpaceOnUse" x1={from - dir * LIGHT} y1="0" x2={from} y2="0">
            {stop("0%", "mint", 0)}
            {stop("35%", "mint")}
            {stop("65%", "blue")}
            {stop("100%", "violet", 0)}
            {!calm && (
              <>
                <animate attributeName="x1" values={`${from - dir * LIGHT};${to}`} dur={`${SWEEP}s`} repeatCount="indefinite" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1" />
                <animate attributeName="x2" values={`${from};${to + dir * LIGHT}`} dur={`${SWEEP}s`} repeatCount="indefinite" calcMode="spline" keyTimes="0;1" keySplines="0.4 0 0.2 1" />
              </>
            )}
          </linearGradient>
        </defs>
        <line x1={from} y1="36" x2={to} y2="36" strokeWidth="2" strokeLinecap="round" style={{ stroke: "var(--color-mk-ink-200)" }} />
        {!calm && <line x1={from} y1="36" x2={to} y2="36" strokeWidth="2" strokeLinecap="round" stroke="url(#rf-light) #4170e4" />}
        <circle cx={you} cy="36" r="22" fill="url(#rf-you) #4170e4" />
        <circle cx={car} cy="36" r="22" fill="url(#rf-car) #4170e4" />
        <UserRound x={you - 10} y="26" width="20" height="20" strokeWidth="1.75" style={{ color: "#fff" }} />
        <CarFront x={car - 10} y="26" width="20" height="20" strokeWidth="1.75" style={{ color: "#fff" }} />
      </svg>
    </div>
  );
}
