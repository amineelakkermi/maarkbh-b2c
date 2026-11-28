import { ButtonHTMLAttributes, forwardRef } from "react";

type IconButtonSize = "sm" | "md" | "lg";
type IconButtonVariant = "surface" | "ghost" | "active" | "outline" | "tonal";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  size?: IconButtonSize;
  variant?: IconButtonVariant;
}

const sizeClasses: Record<IconButtonSize, string> = {
  sm: "w-8 h-8",
  md: "w-10 h-10",
  lg: "w-12 h-12",
};

const variantClasses: Record<IconButtonVariant, string> = {
  // Default recurring pattern across topbars/sidebars/modals: a circular
  // white surface with the shared card shadow.
  surface: "bg-white shadow-card text-mk-ink-600 hover:text-mk-ink-900",
  ghost: "bg-transparent text-mk-ink-500 hover:bg-mk-ink-100 hover:text-mk-ink-900",
  active: "bg-mk-blue-100 text-mk-blue-700",
  // True neutral greys (no blue cast — the ink scale leans blue): the close button of dialogs and drawers.
  tonal:
    "bg-[#F1F1F1] text-[#737373] hover:bg-[#E5E5E5] hover:text-[#525252] [[data-theme=dark]_&]:bg-white/10 [[data-theme=dark]_&]:text-[#A3A3A3] [[data-theme=dark]_&]:hover:bg-white/15 [[data-theme=dark]_&]:hover:text-[#D4D4D4]",
  // Same outline look as Button/Chip: card surface, neutral border.
  outline: "bg-white border border-mk-ink-200 text-mk-ink-900 hover:border-mk-ink-300",
};

const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ size = "md", variant = "surface", className = "", children, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      className={`inline-flex items-center justify-center rounded-full cursor-pointer transition-[color,background-color,border-color,transform,scale] duration-base ease-standard active:scale-[0.98] shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mk-blue-500/50 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
);

IconButton.displayName = "IconButton";
export { IconButton };
export type { IconButtonProps, IconButtonSize, IconButtonVariant };
