"use client";

import { Fragment } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Select, SelectOption } from "./Select";

/** Rows-per-page choices every list and table offers; the first is the default. */
const PAGE_SIZES = [10, 20, 50] as const;

interface PaginationProps {
  total: number;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  ar: boolean;
  className?: string;
}

/** The one pager under a long list: "1–10 of 44", the rows-per-page choice (10 / 20 / 50) and the page buttons. It stays visible once there
 *  are more rows than the smallest page, so the rows-per-page choice can still be changed from a long page back to a short one. */
function Pagination({ total, page, pageSize, onPage, onPageSize, ar, className = "" }: PaginationProps) {
  if (total <= PAGE_SIZES[0]) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const cur = Math.min(Math.max(1, page), pages);
  const from = (cur - 1) * pageSize + 1;
  const to = Math.min(cur * pageSize, total);
  const btn = "flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-mk-ink-700 enabled:hover:bg-mk-ink-100 disabled:opacity-40";
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 md:px-6 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-3">
          <div className="w-fit">
            <Select
              variant="outline"
              fitWidth
              size="sm"
              className="!h-8 !px-3 !border-mk-ink-300 !shadow-none"
              value={String(pageSize)}
              onChange={(e) => onPageSize(Number(e.target.value))}
              aria-label={ar ? "عدد الصفوف في الصفحة" : "Rows per page"}
            >
              {PAGE_SIZES.map((n) => (
                <SelectOption key={n} value={String(n)}>
                  {ar ? `الصفوف: ${n}` : `Rows: ${n}`}
                </SelectOption>
              ))}
            </Select>
          </div>
        </div>
        <span className="mk-body-sm font-normal text-mk-ink-600">{ar ? `${from}–${to} من ${total}` : `${from}–${to} of ${total}`}</span>
      </div>
      <nav className="flex items-center gap-1" aria-label={ar ? "الصفحات" : "Pages"}>
        <button type="button" disabled={cur <= 1} onClick={() => onPage(cur - 1)} aria-label={ar ? "السابق" : "Previous"} className={btn}>
          <ChevronRight size={16} className="ltr:hidden" />
          <ChevronLeft size={16} className="rtl:hidden" />
        </button>
        {Array.from({ length: pages }, (_, i) => i + 1)
          .filter((n) => n === 1 || n === pages || Math.abs(n - cur) <= 1)
          .map((n, i, list) => (
            <Fragment key={n}>
              {i > 0 && n - list[i - 1] > 1 && <span className="px-1 text-mk-ink-400">…</span>}
              <button
                type="button"
                onClick={() => onPage(n)}
                aria-current={n === cur ? "page" : undefined}
                className={`mk-body-sm flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md border-0 px-2 font-normal ${n === cur ? "bg-mk-ink-100 text-mk-ink-900" : "bg-transparent text-mk-ink-600 hover:bg-mk-ink-50"}`}
              >
                {n}
              </button>
            </Fragment>
          ))}
        <button type="button" disabled={cur >= pages} onClick={() => onPage(cur + 1)} aria-label={ar ? "التالي" : "Next"} className={btn}>
          <ChevronLeft size={16} className="ltr:hidden" />
          <ChevronRight size={16} className="rtl:hidden" />
        </button>
      </nav>
    </div>
  );
}

export { Pagination, PAGE_SIZES };
export type { PaginationProps };
