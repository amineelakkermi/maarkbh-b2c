import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

export type Crumb = { label: string; href?: string };

/** The trail above a page's title: every step but the last is a link back to that level, the last is the current page.
 *  It does the job of a back button, and tells the customer where they are. Wide screens only; phones keep the round back arrow. */
export function Breadcrumb({ items, ar, className = "" }: { items: Crumb[]; ar: boolean; className?: string }) {
  const Sep = ar ? ArrowLeft : ArrowRight;
  return (
    <nav aria-label={ar ? "مسار التنقل" : "Breadcrumb"} className={`mk-body-sm flex flex-wrap items-center gap-x-2 gap-y-1 text-mk-ink-500 ${className}`}>
      {items.map((c, i) => {
        const last = i === items.length - 1;
        return (
          <span key={`${c.label}-${i}`} className="inline-flex items-center gap-2">
            {c.href ? (
              <Link href={c.href} className="text-mk-ink-500 no-underline transition-colors duration-base ease-standard hover:text-mk-ink-900">
                {c.label}
              </Link>
            ) : (
              <span aria-current={last ? "page" : undefined} className={last ? "text-mk-ink-900" : undefined}>
                {c.label}
              </span>
            )}
            {!last && <Sep size={13} aria-hidden="true" />}
          </span>
        );
      })}
    </nav>
  );
}
