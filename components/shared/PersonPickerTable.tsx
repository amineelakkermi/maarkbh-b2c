"use client";

import type { ReactNode } from "react";
import { Star } from "lucide-react";
import { Avatar, ScrollArea } from "@/components/ui";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

export interface PersonPickerRow {
  key: string | number;
  name: string;
  /** "Saudi ID · 1077384422" — shown under the name */
  idLine: string;
  phone?: string;
  rating?: number | null;
  onPick: () => void;
}

/**
 * Results of a person search as a table: the `toolbar` (search + actions) takes the place of a header row (modal-body color at 20% with a surface blur),
 * rows are hairline-divided and clickable, and a long list scrolls inside the table.
 * `flush` drops the outer border/rounding for use edge-to-edge in a padding-less modal body.
 */
export function PersonPickerTable({ rows, ar, toolbar, flush = false }: { rows: PersonPickerRow[]; ar: boolean; toolbar?: ReactNode; flush?: boolean }) {
  return (
    <div className={flush ? "overflow-hidden" : "rounded-lg border border-mk-ink-100 overflow-hidden"}>
      {toolbar && <div className="flex items-center gap-3 px-3 py-3 bg-[color-mix(in_srgb,var(--bg-elevated)_20%,transparent)] backdrop-blur-md border-b border-mk-ink-100">{toolbar}</div>}

      <ScrollArea className="max-h-[360px]">
        {rows.length === 0 ? (
          <div className="px-4 py-10 text-center mk-caption text-mk-ink-400">{T("No results", "لا توجد نتائج", ar)}</div>
        ) : rows.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={r.onPick}
            className="flex items-center gap-4 w-full px-4 py-3 text-start border-0 border-b border-mk-ink-100 last:border-b-0 bg-transparent hover:bg-mk-blue-surface cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-3 flex-1 min-w-0">
              <Avatar name={r.name} size="sm" />
              <span className="flex flex-col min-w-0">
                <span className="mk-label text-mk-ink-900 truncate">{r.name}</span>
                <span className="mk-caption text-mk-ink-500 truncate mt-0.5">{r.idLine}</span>
              </span>
            </span>
            {r.phone && <span dir="ltr" className="mk-caption text-mk-ink-600 whitespace-nowrap shrink-0">{r.phone}</span>}
            {!r.phone && (
              <span className="flex items-center gap-1 mk-caption text-mk-warning-700 shrink-0"><Star size={12} className="fill-current" />{r.rating ?? "—"}</span>
            )}
          </button>
        ))}
      </ScrollArea>
    </div>
  );
}
