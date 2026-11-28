import type { ReactNode } from "react";
import { BackButton } from "@/components/b2c/BackNav";
import { Breadcrumb, type Crumb } from "@/components/b2c/Breadcrumb";

/** The heading of a results page (search results, a model's offices, one car), the same on all of them: the trail on wide screens, then one row
 *  with the title level with the round buttons at its sides, and under the title a line of short facts with dots between them.
 *  `back` puts the round back arrow before the title on phones; the facts then start where the title does (past the 40px button and its 12px
 *  gap) and may run under the buttons at the other side, so they stay on one line. */
export function PageHeading({
  ar,
  crumbs,
  back,
  title,
  facts = [],
  actions,
}: {
  ar: boolean;
  crumbs: Crumb[];
  back?: { href: string; label: string };
  title: ReactNode;
  /** One fact per item; empty ones (false / null) are left out. */
  facts?: ReactNode[];
  /** The buttons at the end of the title row. */
  actions?: ReactNode;
}) {
  const shown = facts.filter(Boolean);
  return (
    <>
      <Breadcrumb ar={ar} className="mb-3 max-md:hidden" items={crumbs} />
      <div className="flex items-start gap-3">
        {back && (
          <div className="md:hidden">
            <BackButton href={back.href} ar={ar} label={back.label} />
          </div>
        )}
        <div className="flex min-h-10 min-w-0 flex-1 items-center">
          <h1 className="mk-h2-responsive max-sm:!text-[length:var(--fs-h4)] max-sm:!leading-[var(--lh-h4)] text-pretty text-mk-ink-900">{title}</h1>
        </div>
        {actions}
      </div>
      {shown.length > 0 && (
        <ul
          className={`mk-body-sm mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-mk-ink-600 max-sm:!text-[length:var(--fs-caption)] md:mt-2 [&>li:not(:first-child)]:before:me-2 [&>li:not(:first-child)]:before:text-mk-ink-400 [&>li:not(:first-child)]:before:content-['•'] max-[360px]:gap-x-1 max-[360px]:[&>li:not(:first-child)]:before:me-1 ${back ? "max-md:ms-[52px]" : ""}`}
        >
          {shown.map((fact, i) => (
            <li key={i} className="inline-flex items-center gap-1 whitespace-nowrap">
              {fact}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
