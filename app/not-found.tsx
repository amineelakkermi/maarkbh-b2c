import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui";
import { Compass } from "lucide-react";

// Next.js renders this automatically for any unmatched route — no
// wiring needed elsewhere. Light theme per the requested error-page style
// (not the splash page's dark hero treatment).
export default function NotFound() {
  return (
    <div dir="rtl" className="min-h-screen flex flex-col items-center justify-center bg-mk-bg px-6 text-center gap-6">
      <Image src="/assets/logo-arabic.png" alt="مركبة" width={96} height={96} className="h-10 w-auto" priority />

      <div className="w-14 h-14 rounded-full bg-mk-blue-50 flex items-center justify-center text-mk-blue-500">
        <Compass size={26} />
      </div>

      <div className="flex flex-col items-center gap-2">
        <span className="mk-display-lg text-mk-blue-500">404</span>
        <h1 className="mk-h2 text-mk-ink-900">الصفحة اللي بتدوّر عليها مش موجودة</h1>
        <p className="mk-body text-mk-ink-500 max-w-[46ch]">
          يمكن الرابط اتغيّر أو الصفحة اتشالت. ارجع للرئيسية وكمّل من هناك.
        </p>
      </div>

      <Link href="/b2c" className="no-underline">
        <Button size="lg">ارجع للرئيسية</Button>
      </Link>
    </div>
  );
}
