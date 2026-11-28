import { SkipLink } from "@/components/b2c/SkipLink";
import type { Metadata } from "next";
import { AdminProvider } from "@/contexts/AdminContext";
import { GlobalTooltip, PageScrollbar, ToastProvider } from "@/components/ui";
import { HandoverStorage } from "@/components/shared/HandoverStorage";
import "./globals.css";

export const metadata: Metadata = {
  title: "Maarkbh · مركبة — Portal",
  description:
    "Brand identity and unified SaaS portal for Maarkbh — the KSA car rental platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="h-full antialiased">
      <body className="min-h-full">
        <AdminProvider>
          <ToastProvider>
            <SkipLink />
            <HandoverStorage>{children}</HandoverStorage>
            <GlobalTooltip />
            <PageScrollbar />
          </ToastProvider>
        </AdminProvider>
      </body>
    </html>
  );
}
