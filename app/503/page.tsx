"use client";

import Image from "next/image";
import { Button } from "@/components/ui";
import { ServerCrash } from "lucide-react";

// Real route (/503), not a Next.js file-convention error page — 503 is a
// server/infra-level status, not something Next.js maps to a special
// file the way it does 404 (not-found.tsx). Light theme, same as 404.
export default function ServiceUnavailable() {
  return (
    <div dir="rtl" className="min-h-screen flex flex-col items-center justify-center bg-mk-bg px-6 text-center gap-6">
      <Image src="/assets/logo-arabic.png" alt="مركبة" width={96} height={96} className="h-10 w-auto" priority />

      <div className="w-14 h-14 rounded-full bg-mk-warning-100 flex items-center justify-center text-mk-warning-700">
        <ServerCrash size={26} />
      </div>

      <div className="flex flex-col items-center gap-2">
        <span className="mk-display-lg text-mk-warning-700">503</span>
        <h1 className="mk-h2 text-mk-ink-900">الخدمة مش متاحة دلوقتي</h1>
        <p className="mk-body text-mk-ink-500 max-w-[46ch]">
          إحنا بنعمل صيانة سريعة أو الخادم مشغول مؤقتًا. جرّب تاني بعد شوية.
        </p>
      </div>

      <Button size="lg" onClick={() => window.location.reload()}>
        إعادة المحاولة
      </Button>
    </div>
  );
}
