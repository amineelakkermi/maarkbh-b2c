"use client";

import {
  Children, Fragment, cloneElement, isValidElement, useState,
  type HTMLAttributes, type ReactElement, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes,
} from "react";
import { useAdmin } from "@/contexts/AdminContext";
import { useScrollThumbX } from "./useScrollThumbX";
import { startThumbDrag, THUMB_DRAG_X } from "./scrollThumbDrag";
import { Pagination } from "./Pagination";

interface TableProps extends HTMLAttributes<HTMLTableElement> {
  /** Wraps the table in its own horizontal-scroll container and pins the
   * first column (name/title — whatever a row is identified by) in place
   * while the rest scrolls under it, instead of the whole table shrinking
   * its columns to fit or overflowing the page. On by default since every
   * table in this app wants this; opt out for a table that's already
   * narrow enough to never need it. */
  stickyFirstColumn?: boolean;
  /** Shows 10, 20 or 50 rows at a time (the pager under it lets the reader choose; shown only when there are more than 10 rows). On by default for
   * every table; opt out for one that is a short fixed list. The pager is built from the table's own <tbody>, so call sites
   * keep rendering all their rows. */
  paginate?: boolean;
}

/** The page of a <tbody>'s rows. Only a direct <tbody> child of the table is paged; everything else passes through. */
function pageOf(children: ReactNode, page: number, size: number): { node: ReactNode; total: number; pages: number; page: number } {
  let total = 0;
  const arr = Children.toArray(children);
  const bodyIdx = arr.findIndex((c) => isValidElement(c) && c.type === "tbody");
  if (bodyIdx === -1) return { node: children, total: 0, pages: 1, page: 1 };
  const body = arr[bodyIdx] as ReactElement<{ children?: ReactNode }>;
  const rows = Children.toArray(body.props.children).filter((r) => !(isValidElement(r) && r.type === Fragment && Children.count((r.props as { children?: ReactNode }).children) === 0));
  total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const cur = Math.min(Math.max(1, page), pages);
  const shown = total > size ? rows.slice((cur - 1) * size, cur * size) : rows;
  const next = arr.slice();
  next[bodyIdx] = cloneElement(body, undefined, shown);
  return { node: next, total, pages, page: cur };
}

function Table({ className = "", stickyFirstColumn = true, paginate = true, children, ...props }: TableProps) {
  const [wrapEl, setWrapEl] = useState<HTMLDivElement | null>(null);
  const thumb = useScrollThumbX(wrapEl);
  const { dir } = useAdmin();
  const ar = dir === "rtl";
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const paged = paginate ? pageOf(children, page, pageSize) : { node: children, total: 0, pages: 1, page: 1 };

  const table = (
    <table className={`mk-table ${stickyFirstColumn ? "mk-table-sticky-col" : ""} ${className}`} {...props}>
      {paged.node}
    </table>
  );

  const pager = paginate ? (
    <Pagination
      total={paged.total}
      page={paged.page}
      pageSize={pageSize}
      onPage={setPage}
      onPageSize={(n) => {
        setPageSize(n);
        setPage(1);
      }}
      ar={ar}
    />
  ) : null;

  if (!stickyFirstColumn)
    return (
      <>
        {/* Still scrolls sideways on a narrow screen: cells are nowrap, so without this the table overflows its card and gets clipped. */}
        <div className="overflow-x-auto mk-scrollbar-none">{table}</div>
        {pager}
      </>
    );
  // The scroll container has to be introduced here rather than left to each
  // call site's own wrapping div — `overflow-x: auto` is what lets the
  // sticky first column's `position: sticky` actually stick (a `sticky`
  // element is inert without a scrolling ancestor with a bounded size), and
  // every call site would otherwise have to remember to add it themselves.
  // The native rail is hidden (mk-scrollbar-none) in favor of the same
  // decorative overlay thumb the Drawer body scrolls with (useScrollThumbX
  // mirrors useScrollThumb) — one scrollbar look everywhere in the app
  // instead of the browser's native rail on tables and a custom one
  // everywhere else.
  return (
    <>
    <div className="relative">
      <div ref={setWrapEl} className="overflow-x-auto mk-scrollbar-none">{table}</div>
      {thumb && (
        <div
          // z-10 — above the sticky first column's own z-index:1 (see
          // .mk-table-sticky-col in globals.css), otherwise the pinned
          // column's opaque background paints over whatever portion of the
          // thumb falls under it instead of the thumb showing through.
          className={`absolute z-10 h-[4px] rounded-pill bg-mk-ink-300 transition-colors duration-base ease-standard ${THUMB_DRAG_X}`}
          style={{ insetInlineStart: thumb.left, bottom: 2, width: thumb.width }}
          onPointerDown={(e) => startThumbDrag(e, wrapEl, "x")}
        />
      )}
    </div>
    {pager}
    </>
  );
}

type TrProps = HTMLAttributes<HTMLTableRowElement>;

function Tr({ className = "", children, ...props }: TrProps) {
  return (
    <tr className={className} {...props}>
      {children}
    </tr>
  );
}

type ThProps = ThHTMLAttributes<HTMLTableCellElement>;

function Th({ className = "", children, ...props }: ThProps) {
  return (
    <th className={`mk-table-th ${className}`} {...props}>
      {children}
    </th>
  );
}

type TdProps = TdHTMLAttributes<HTMLTableCellElement>;

function Td({ className = "", children, ...props }: TdProps) {
  return (
    <td className={`mk-table-td ${className}`} {...props}>
      {children}
    </td>
  );
}

export { Table, Tr, Th, Td };
export type { TableProps, TrProps, ThProps, TdProps };
