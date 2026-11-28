import type { Metadata } from "next";
import type { ReactNode } from "react";

/* The page itself is a client component (language/theme toggles, fleet
   filter), so its metadata lives here. */
export const metadata: Metadata = {
  title: "مركبة — استأجر سيارتك بسهولة",
  description:
    "ابحث وقارن واحجز سيارتك من مكاتب تأجير موثّقة في أنحاء المملكة، وادفع بمدى أو فيزا أو Apple Pay، وتابع حجزك خطوة بخطوة.",
};

export default function B2CLayout({ children }: { children: ReactNode }) {
  return children;
}
