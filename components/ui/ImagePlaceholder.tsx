import { forwardRef, type HTMLAttributes } from "react";
import { ImageIcon } from "lucide-react";

interface ImagePlaceholderProps extends HTMLAttributes<HTMLDivElement> {
  /** What photo eventually goes here, e.g. "Small office — exterior or
   *  reception photo" — shown under the icon so whoever sources the real
   *  asset later knows what to shoot without guessing from the layout. */
  label?: string;
  /** Drops the card-ish frame (rounded corners, dashed border, tinted fill)
   *  down to just the icon + caption — for a full-bleed placeholder (e.g.
   *  a hero background) where the frame itself would look like a stray box
   *  rather than a background. Appending override utilities via className
   *  can't reliably beat the frame classes since Tailwind resolves
   *  conflicting utilities by their position in the generated stylesheet,
   *  not by source order, so this is a real prop rather than a class
   *  string trick. */
  bare?: boolean;
}

/**
 * Stand-in for a real photo the design calls for but doesn't have yet —
 * a plain dashed frame + icon + caption, never mistakable for finished
 * content. Give it an aspect-ratio/height via className at the call site
 * (e.g. `aspect-[4/3]`); this component only owns the placeholder look.
 */
const ImagePlaceholder = forwardRef<HTMLDivElement, ImagePlaceholderProps>(
  ({ label, bare = false, className = "", ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`flex flex-col items-center justify-center gap-2 text-center ${
          bare ? "" : "rounded-lg border border-dashed border-mk-ink-300 bg-mk-ink-50 p-4"
        } ${className}`}
        {...props}
      >
        <ImageIcon size={22} className="text-mk-ink-400" />
        {label && <span className="mk-caption text-mk-ink-400">{label}</span>}
      </div>
    );
  }
);

ImagePlaceholder.displayName = "ImagePlaceholder";
export { ImagePlaceholder };
export type { ImagePlaceholderProps };
