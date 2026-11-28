import type { ReactNode } from "react";

/** Hover / focus label for an icon-only control. It only marks the wrapper: the one <GlobalTooltip> shows the bubble, with the dropdown's motion
 *  and the side (below or above) picked from the room there is. The wrapped control should still carry its own aria-label. */
export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span data-mk-tip={label} className="inline-flex">
      {children}
    </span>
  );
}
