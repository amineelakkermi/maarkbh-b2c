import type { ReactNode } from "react";
import { RiyalSymbol } from "./RiyalSymbol";

interface MoneyProps {
  children: ReactNode;
  /** Symbol size in px; defaults to a hair larger than the surrounding text. */
  size?: number;
  className?: string;
}

/** An amount with the Saudi riyal symbol. Always dir="ltr" so the symbol sits
 * on the left of the (Latin-digit) number in both Arabic and English — the
 * bidi algorithm would otherwise flip it to the right inside an RTL page. */
function Money({ children, size = 14, className = "" }: MoneyProps) {
  return (
    <span dir="ltr" className={`inline-flex items-center gap-1 whitespace-nowrap ${className}`}>
      <RiyalSymbol size={size} />
      <span>{children}</span>
    </span>
  );
}

export { Money };
export type { MoneyProps };
