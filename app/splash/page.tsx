"use client";

import { useEffect, useRef } from "react";

export default function SplashPage() {
  // "قريباً": the word near the cursor is gently pulled toward it and brightens.
  const lettersRef = useRef<(HTMLSpanElement | null)[]>([]);
  // The photo inside the logo tiles drifts slightly against the cursor, so the tiles read as windows onto it.
  const photoRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let mx = -9999;
    let my = -9999;
    const state: { x: number; y: number }[] = [];
    const pp = { x: 0, y: 0 };
    const onMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
    };
    const onLeave = () => {
      mx = -9999;
      my = -9999;
    };
    const RADIUS = 220;
    const PULL = 0.12;
    const tick = () => {
      lettersRef.current.forEach((el, i) => {
        if (!el) return;
        const st = (state[i] ??= { x: 0, y: 0 });
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2 - st.x;
        const cy = r.top + r.height / 2 - st.y;
        const dx = cx - mx;
        const dy = cy - my;
        // Distance from the cursor to the word's box (not its centre): a word as big as this one must react as soon as the cursor is near it.
        const ex = Math.max(r.left - st.x - mx, 0, mx - (r.right - st.x));
        const ey = Math.max(r.top - st.y - my, 0, my - (r.bottom - st.y));
        const d = Math.hypot(ex, ey);
        const k = d < RADIUS ? 1 - d / RADIUS : 0;
        st.x += (-dx * PULL * k - st.x) * 0.14;
        st.y += (-dy * PULL * k * 0.6 - st.y) * 0.14;
        el.style.transform = `translate3d(${st.x.toFixed(2)}px, ${st.y.toFixed(2)}px, 0)`;
        el.style.color = k > 0.02 ? `rgb(${Math.round(225 + 30 * k)}, ${Math.round(235 + 20 * k)}, 255)` : "";
      });
      if (photoRef.current) {
        const nx = mx < -9000 ? 0 : (mx / window.innerWidth - 0.5) * 2;
        const ny = my < -9000 ? 0 : (my / window.innerHeight - 0.5) * 2;
        pp.x += (nx * -0.55 - pp.x) * 0.08;
        pp.y += (ny * -0.35 - pp.y) * 0.08;
        photoRef.current.setAttribute("transform", `translate(${pp.x.toFixed(3)} ${pp.y.toFixed(3)})`);
      }
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("mousemove", onMove);
    document.addEventListener("mouseleave", onLeave);
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <main dir="rtl" lang="ar" className="sp-mesh relative isolate grid min-h-[100svh] grid-rows-[auto_auto] content-center overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-1 lg:content-stretch">
      <style>{`
        @keyframes sp-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        @keyframes sp-line { to { transform: scaleX(1); } }
        .sp-mesh { background-color: #3B63D8; background-image: radial-gradient(90% 80% at 0% 0%, rgba(127,67,221,0.95) 0%, rgba(127,67,221,0) 62%), radial-gradient(80% 70% at 100% 100%, rgba(105,218,209,0.9) 0%, rgba(105,218,209,0) 60%), radial-gradient(70% 60% at 100% 0%, rgba(65,113,226,0.9) 0%, rgba(65,113,226,0) 60%); }
        .sp-rise { opacity: 0; animation: sp-rise 1.4s cubic-bezier(.25,.6,.25,1) forwards; }
        .sp-line { transform: scaleX(0); transform-origin: right; animation: sp-line 1.2s cubic-bezier(.65,0,.2,1) 2.4s forwards; }
        .sp-draw { fill: #fff; fill-opacity: 0; stroke: #fff; stroke-width: 0.22; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; animation: sp-draw 1s cubic-bezier(.4,0,.2,1) forwards, sp-blue .6s ease-out forwards; }
        @keyframes sp-draw { to { stroke-dashoffset: 0; } }
        .sp-trace { fill: none; stroke: #fff; stroke-width: 0.22; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; animation: sp-draw 1s cubic-bezier(.4,0,.2,1) forwards, sp-trace-out .8s ease-out forwards; }
        @keyframes sp-trace-out { to { stroke-opacity: 0; } }
        .sp-reveal { opacity: 0; animation: sp-fade-in .9s ease-out 2.1s forwards; }
        @keyframes sp-fade-in { to { opacity: 1; } }
        @keyframes sp-blue { to { fill: #fff; stroke: #fff; fill-opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .sp-rise, .sp-draw, .sp-line, .sp-trace, .sp-reveal { animation-duration: .01s; animation-delay: 0s; }
        }
      `}</style>

      {/* The photo as a bento of the Maarkbh logo (the end side on desktop, left in Arabic; a band at the top on phones): the mark's four shapes are the tiles, each showing its own part of the one picture. */}
      <div className={`relative order-first flex items-center justify-center p-4 pb-10 lg:order-last lg:p-4`}>
        <svg viewBox="-0.5 -0.5 29 13" role="img" aria-label="مركبة" className="h-auto w-full overflow-visible">
          <defs>
            <clipPath id="sp-logo-tiles">
              <path d="M11.1572 0.956495C9.99212 -0.275111 8.05484 -0.323737 6.83009 0.847772L0.951224 6.47092C-0.273529 7.64242 -0.321948 9.59045 0.842918 10.8221C2.00804 12.0537 3.94532 12.1025 5.17007 10.931L11.0489 5.30764C12.2739 4.13613 12.3224 2.1881 11.1572 0.956495Z" /><path d="M21.8505 1.22548C20.6853 -0.00612873 18.7481 -0.0547548 17.5233 1.11675L12.0433 6.35837C10.8185 7.52988 10.7701 9.47816 11.935 10.7095C13.1001 11.9409 15.0374 11.99 16.2621 10.8185L21.7422 5.57662C22.9672 4.40511 23.0156 2.45708 21.8505 1.22548Z" /><path d="M16.2619 10.8183C17.4866 9.64681 17.5351 7.69879 16.3702 6.46718L11.1572 0.956495C9.99236 -0.275111 8.05507 -0.323737 6.83032 0.847773C5.60531 2.01928 5.55689 3.96731 6.72201 5.19892L11.9347 10.7096C13.0999 11.9412 15.0371 11.9898 16.2619 10.8183Z" /><path d="M24.7581 11.9988C22.9982 12.0457 21.571 10.6874 21.5696 8.96484C21.5679 7.24228 22.9935 5.80777 24.7531 5.76118C26.5128 5.71433 27.94 7.07259 27.9414 8.79516C27.9431 10.5177 26.5178 11.952 24.7581 11.9988Z" />
            </clipPath>
          </defs>
          <g clipPath="url(#sp-logo-tiles)" className="sp-reveal">
            <g ref={photoRef}>
              <image href="/assets/hero-luxury-cars.webp" x="-1.5" y="-1" width="31" height="15" preserveAspectRatio="xMidYMid slice" />
            </g>
            {/* The landing hero's brand treatment, inside the tiles. */}
            <rect x="-0.5" y="-0.5" width="29" height="13" style={{ fill: "#4171E2", opacity: 0.35, mixBlendMode: "color" }} />
            <rect x="-0.5" y="-0.5" width="29" height="13" fill="url(#sp-logo-wash)" style={{ mixBlendMode: "soft-light" }} />
          </g>
          {/* The logo drawing itself, as in the mark above: each shape is traced in turn, then the picture fills them. */}
          <path className="sp-trace" pathLength="1" style={{ animationDelay: "0.50s, 2.10s" }} d="M11.1572 0.956495C9.99212 -0.275111 8.05484 -0.323737 6.83009 0.847772L0.951224 6.47092C-0.273529 7.64242 -0.321948 9.59045 0.842918 10.8221C2.00804 12.0537 3.94532 12.1025 5.17007 10.931L11.0489 5.30764C12.2739 4.13613 12.3224 2.1881 11.1572 0.956495Z" />
          <path className="sp-trace" pathLength="1" style={{ animationDelay: "0.70s, 2.10s" }} d="M21.8505 1.22548C20.6853 -0.00612873 18.7481 -0.0547548 17.5233 1.11675L12.0433 6.35837C10.8185 7.52988 10.7701 9.47816 11.935 10.7095C13.1001 11.9409 15.0374 11.99 16.2621 10.8185L21.7422 5.57662C22.9672 4.40511 23.0156 2.45708 21.8505 1.22548Z" />
          <path className="sp-trace" pathLength="1" style={{ animationDelay: "0.90s, 2.10s" }} d="M16.2619 10.8183C17.4866 9.64681 17.5351 7.69879 16.3702 6.46718L11.1572 0.956495C9.99236 -0.275111 8.05507 -0.323737 6.83032 0.847773C5.60531 2.01928 5.55689 3.96731 6.72201 5.19892L11.9347 10.7096C13.0999 11.9412 15.0371 11.9898 16.2619 10.8183Z" />
          <path className="sp-trace" pathLength="1" style={{ animationDelay: "1.10s, 2.10s" }} d="M24.7581 11.9988C22.9982 12.0457 21.571 10.6874 21.5696 8.96484C21.5679 7.24228 22.9935 5.80777 24.7531 5.76118C26.5128 5.71433 27.94 7.07259 27.9414 8.79516C27.9431 10.5177 26.5178 11.952 24.7581 11.9988Z" />
          <defs>
            <linearGradient id="sp-logo-wash" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#69DAD1" stopOpacity="0.5" />
              <stop offset="0.55" stopColor="#4171E2" stopOpacity="0.6" />
              <stop offset="1" stopColor="#7F43DD" stopOpacity="0.65" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Copy: the end half. */}
      <div className={`flex flex-col gap-5 px-6 pb-6 pt-5 sm:px-10 lg:relative lg:justify-between lg:gap-10 lg:px-16 lg:py-14`}>
        {/* Keeps the words in the middle of the column (the copyright sits at the foot). */}
        <span aria-hidden="true" className="hidden lg:block" />

        <div className="relative text-center lg:ps-16 lg:text-start">
          <h1 className="flex flex-col items-center gap-6 lg:items-start lg:gap-10">
            <span
              aria-label="قريباً"
              className="sp-rise whitespace-nowrap text-[clamp(5rem,13vw,13rem)] font-semibold leading-[1.1] text-white"
              style={{ animationDelay: "2.2s" }}
            >
              {/* One piece per word, not per letter: Arabic letters join, so they must not be pulled apart. */}
              {"قريباً".split(" ").map((word, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  ref={(el) => {
                    lettersRef.current[i] = el;
                  }}
                  className="inline-block will-change-transform"
                >
                  {word}
                </span>
              ))}
            </span>
            <span className="sp-rise text-[clamp(1.5rem,2.8vw,3rem)] font-normal text-white/85" style={{ animationDelay: "2.6s" }}>
              {/* The same pull toward the cursor as the title: the line moves as one piece (Arabic letters stay joined). */}
              <span
                ref={(el) => {
                  lettersRef.current[1] = el;
                }}
                className="inline-block will-change-transform"
              >
                تجربة مختلفة للتأجير
              </span>
            </span>
          </h1>
          <div aria-hidden="true" className="sp-line mx-auto mt-8 h-px w-24 bg-gradient-to-l from-white to-transparent lg:mx-0 lg:mt-14" />
        </div>

        {/* On a phone the line is pinned to the foot of the screen, whatever the height; on desktop it sits at the foot of its column. */}
        <p className="sp-rise absolute inset-x-0 bottom-5 text-center text-sm text-white/65 lg:relative lg:inset-x-auto lg:bottom-auto lg:text-start" style={{ animationDelay: "3s" }}>
          © 2026 مركبة
        </p>
      </div>
    </main>
  );
}
