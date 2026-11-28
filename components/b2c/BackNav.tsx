"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Tooltip } from "@/components/ui/Tooltip";

const ROUND =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full mk-round-btn no-underline transition-colors";

/** Round icon back button used on every B2C screen and on the fleet vehicle screen (arrow points back in the reading direction).
 *  Meant to sit in the page header beside the title; `label` is its accessible name and tooltip. Pass `href` to navigate,
 *  or `onClick` for a step inside a page. */
export function BackButton({ href, onClick, label, ar }: { href?: string; onClick?: () => void; label: string; ar: boolean }) {
  const icon = ar ? <ArrowRight size={18} /> : <ArrowLeft size={18} />;
  return (
    <Tooltip label={label}>
      {href ? (
        <Link href={href} aria-label={label} className={ROUND}>
          {icon}
        </Link>
      ) : (
        <button type="button" onClick={onClick} aria-label={label} className={`${ROUND} cursor-pointer`}>
          {icon}
        </button>
      )}
    </Tooltip>
  );
}
