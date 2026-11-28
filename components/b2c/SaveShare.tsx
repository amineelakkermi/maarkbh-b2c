"use client";

import { Heart } from "lucide-react";
import { Tooltip, useToast } from "@/components/ui";
import { toggleFavorite, useFavorites } from "@/lib/b2c/favorites";

const T = (en: string, ar: string, isAr: boolean) => (isAr ? ar : en);

/** Save (heart) as a round icon button styled like the back button, for the vehicle details header row. Saving is local to the page until
 *  customer accounts exist, like the heart on the results cards. */
export function SaveShare({ ar, favoriteKey }: { ar: boolean; favoriteKey: string }) {
  const { showToast } = useToast();
  const saved = useFavorites().includes(favoriteKey);

  // The same button as the back button (BackNav): a disc on the same glass surface as the header's language / theme switches.
  const round = "flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full mk-round-btn transition-colors";
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Tooltip label={saved ? T("Remove from saved", "إزالة من المحفوظات", ar) : T("Save", "حفظ", ar)}>
        <button
          type="button"
          aria-pressed={saved}
          aria-label={saved ? T("Remove from saved", "إزالة من المحفوظات", ar) : T("Save", "حفظ", ar)}
          className={`${round} ${saved ? "!text-mk-danger" : ""}`}
          onClick={() => {
            toggleFavorite(favoriteKey);
            showToast(saved ? T("Removed from saved.", "تمت الإزالة من المحفوظات.", ar) : T("Saved.", "تم الحفظ.", ar), { variant: "outline", kind: "success" });
          }}
        >
          <Heart size={18} fill={saved ? "currentColor" : "none"} className={saved ? "mk-heart-pop" : ""} />
        </button>
      </Tooltip>
    </div>
  );
}
