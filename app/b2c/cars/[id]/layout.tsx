import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "تفاصيل السيارة — مركبة",
  description: "راجع مواصفات السيارة وحالتها وآراء العملاء والسعر قبل إرسال طلب الحجز.",
};

export default function B2CCarLayout({ children }: { children: ReactNode }) {
  return children;
}
