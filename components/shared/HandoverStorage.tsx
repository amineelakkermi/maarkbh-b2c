"use client";

import { Fragment, useSyncExternalStore, type ReactNode } from "react";
import { initHandoverStorage } from "@/lib/handover";

const subscribe = () => () => {};

/** Loads the saved handover data (tasks, snapshots, disputes, closes, notifications, fleet edits) from localStorage after hydration.
 * The server snapshot is always generation 0, so the first render matches the server's seed data; when saved data replaces the seeds
 * the generation changes and the page below re-renders once with it. */
export function HandoverStorage({ children }: { children: ReactNode }) {
  const generation = useSyncExternalStore(subscribe, initHandoverStorage, () => 0);
  return <Fragment key={generation}>{children}</Fragment>;
}
