import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "نتائج البحث — مركبة",
  description: "قارن السيارات المتاحة وأسعارها اليومية من مكاتب تأجير موثّقة، ثم احجز بخطوات بسيطة.",
};

export default function B2CSearchLayout({ children }: { children: ReactNode }) {
  return children;
}
