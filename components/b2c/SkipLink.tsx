"use client";

import { useAdmin } from "@/contexts/AdminContext";

/** First thing a keyboard or screen-reader user reaches: jumps past the header to the page's <main>. Hidden until it takes focus. */
export function SkipLink() {
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  return (
    <a
      href="#main"
      onClick={(e) => {
        const main = document.querySelector("main");
        if (!main) return;
        e.preventDefault();
        main.setAttribute("tabindex", "-1");
        main.focus({ preventScroll: false });
      }}
      className="fixed start-4 top-4 z-[300] -translate-y-24 rounded-pill bg-mk-bg-elevated px-4 py-2 mk-body-sm font-medium text-mk-ink-900 no-underline shadow-[var(--shadow-md)] transition-transform focus:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-mk-blue-500"
    >
      {ar ? "تخطّي إلى المحتوى" : "Skip to content"}
    </a>
  );
}
