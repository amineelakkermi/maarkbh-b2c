import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { CardIcon } from "./Card";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  /** Tonal icon chip in this colour (the design system's `CardIcon` tonal). Omit for the default quiet grey circle. */
  tone?: "blue" | "mint" | "violet" | "success" | "warning" | "danger" | "neutral";
}

// Generalized from the inline pattern NotificationsDropdown already used
// for its own "no notifications" state (icon circle + bold title + muted
// description) — same shape, reusable anywhere a list/table/dashboard can
// come back empty.
export function EmptyState({ icon: Icon, title, description, action, className = "", tone }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center text-center gap-3 py-10 px-4 ${className}`}>
      {tone ? (
        <CardIcon variant="tonal" color={tone} className="w-12 h-12">
          <Icon size={22} />
        </CardIcon>
      ) : (
        <div className="w-12 h-12 rounded-full bg-mk-ink-100/70 flex items-center justify-center text-mk-ink-400 shrink-0">
          <Icon size={22} />
        </div>
      )}
      <div className="flex flex-col gap-1">
        <div className="mk-label text-mk-ink-700">{title}</div>
        {description && <p className="mk-caption text-mk-ink-400 max-w-[280px]">{description}</p>}
      </div>
      {action}
    </div>
  );
}
