import { test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { FIXED_TIME, WEBP, SESSIONS, SHOTS, VIEWPORTS, type Lang, type ViewportName } from "./capture.config";

// GUIDE_OUT / GUIDE_MANIFEST send a run to its own folder and manifest (version 2 of the guide uses screenshots/v2 and manifest-v2.json), so it never touches version 1's files.
const OUT = path.resolve(__dirname, "../screenshots", process.env.GUIDE_OUT ?? "");
const MANIFEST = path.resolve(__dirname, "..", process.env.GUIDE_MANIFEST ?? "manifest.json");
const VIEWPORT_FILTER = process.env.GUIDE_VIEWPORTS?.split(",");
const ONLY = process.env.GUIDE_ONLY?.split(",");

// Kill animations and hide any Next.js dev/error portal.
const FREEZE_CSS = `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}
nextjs-portal{display:none!important}`;

type Entry = { file: string; lang: string; theme: string; alt_en: string; caption_en: string; shot: string; step: string; role: string; viewport: string; width: number; height: number; alt_ar: string; caption_ar: string };

function loadManifest(): Entry[] {
  try { return JSON.parse(fs.readFileSync(MANIFEST, "utf8")); } catch { return []; }
}

const THEMES = (process.env.GUIDE_THEMES?.split(",") as ("light" | "dark")[] | undefined) ?? ["light", "dark"];
const LANGS: Lang[] = (process.env.GUIDE_LANGS?.split(",") as Lang[] | undefined) ?? ["ar", "en"];

for (const shot of SHOTS.filter((s) => !ONLY || ONLY.includes(s.id) || ONLY.includes(s.step))) {
  for (const theme of THEMES) for (const lang of LANGS) for (const vp of shot.viewports.filter((v) => !VIEWPORT_FILTER || VIEWPORT_FILTER.includes(v))) {
    test(`${shot.id} ${vp} ${lang} ${theme}`, async ({ browser }) => {
      const cfg = VIEWPORTS[vp as ViewportName];
      const context = await browser.newContext({
        viewport: vp === "desktop" && process.env.GUIDE_DESKTOP_VP ? { width: Number(process.env.GUIDE_DESKTOP_VP.split("x")[0]), height: Number(process.env.GUIDE_DESKTOP_VP.split("x")[1]) } : vp === "desktop" && shot.desktopViewport ? shot.desktopViewport : cfg.viewport,
        deviceScaleFactor: cfg.deviceScaleFactor,
        isMobile: cfg.isMobile,
        hasTouch: cfg.hasTouch,
        // nu-latn: Arabic UI, Western digits (same numerals as the English shots)
        locale: lang === "ar" ? "ar-SA-u-nu-latn" : "en-US",
        timezoneId: "Asia/Riyadh",
        colorScheme: theme,
        reducedMotion: "reduce",
      });
      // The app defaults to dark and ignores prefers-color-scheme; its own switch
      // is sessionStorage.mk_dark_mode, so pin light mode explicitly.
      const s = shot.role === "none" ? null : SESSIONS[shot.role];
      await context.addInitScript(([sess, dir, theme]) => {
        sessionStorage.setItem("mk_dark_mode", theme === "dark" ? "true" : "false");
        sessionStorage.setItem("mk_dir", dir as string);
        if (sess) {
          sessionStorage.setItem("mk_logged", "true");
          sessionStorage.setItem("mk_role", sess.role);
          sessionStorage.setItem("mk_username", sess.username);
        }
      }, [s, lang === "ar" ? "rtl" : "ltr", theme] as const);
      const page = await context.newPage();
      await page.clock.setFixedTime(new Date(FIXED_TIME));
      if (shot.route.startsWith("/employee")) {
        // employee/layout.tsx bounces to "/" on a hard load (auth state is restored
        // in an effect that runs after the guard). Load a public-safe entry, wait for
        // the session to restore, then navigate client-side like a real user.
        await page.goto("/employee/today", { waitUntil: "networkidle" });
        await page.waitForSelector("nav, aside, [aria-label=\"Open menu\"]", { state: "attached" });
        await page.evaluate((r) => (window as unknown as { next: { router: { push: (u: string) => void } } }).next.router.push(r), shot.route);
        await page.waitForURL((u) => u.pathname + u.search === shot.route);
        await page.waitForLoadState("networkidle");
      } else {
        await page.goto(shot.route, { waitUntil: "networkidle" });
      }
      await page.addStyleTag({ content: FREEZE_CSS });
      if (shot.waitFor) await page.waitForSelector(shot.waitFor);
      await page.evaluate(() => document.fonts.ready);
      // Fail loudly if Madani Arabic did not load (no silent fallback glyphs).
      // Faces load lazily per weight, so request all three before checking.
      const fontOk = await page.evaluate(async () => {
        const faces = ["400", "600", "700"].map((w) => `${w} 16px "Madani Arabic"`);
        await Promise.all(faces.map((f) => document.fonts.load(f, "مركبة")));
        return faces.every((f) => document.fonts.check(f, "مركبة"));
      });
      if (!fontOk) throw new Error("Madani Arabic did not load");
      // Only visible images (hidden/lazy ones never settle); capped so one bad image can't hang the run.
      await page.evaluate(() => Promise.race([
        Promise.all(Array.from(document.images).filter((i) => i.getBoundingClientRect().width > 0).map((i) => i.decode().catch(() => {}))),
        new Promise((r) => setTimeout(r, 5000)),
      ]));
      if (shot.actions) { await shot.actions(page, vp as ViewportName, lang); await page.waitForTimeout(600); await page.evaluate(() => document.fonts.ready); }
      // The role switcher in the top bar ("Owner", "Front Desk"…) is a demo control, not part of the product: keep it out of the pictures.
      await page.evaluate(() => {
        for (const b of Array.from(document.querySelectorAll("button"))) {
          if (b.getBoundingClientRect().top < 110 && /^(مالك|مدير|موظف|Owner|Manager|Front Desk|Operator)/.test((b.textContent || "").trim())) ((b.closest("div.shrink-0") as HTMLElement | null) ?? (b as HTMLElement)).style.visibility = "hidden";
        }
      });
      // In a full-page picture the contract wizard's sticky action bar would float in the middle of the page; let it sit where it belongs, at the end of the form.
      if (process.env.GUIDE_FULLPAGE === "1") await page.evaluate(() => document.querySelectorAll("div.sticky.bottom-4").forEach((e) => ((e as HTMLElement).style.position = "static")));
      await page.waitForTimeout(300);

      const raw = await page.screenshot({
        fullPage: process.env.GUIDE_FULLPAGE === "1" || !!shot.fullPage?.includes(vp as ViewportName),
        mask: (shot.mask ?? []).map((m) => page.locator(m)),
      });
      const dir = path.join(OUT, shot.step.split("-")[0]);
      fs.mkdirSync(dir, { recursive: true });
      const multi = SHOTS.filter((x) => x.step === shot.step).length > 1;
      const file = `${shot.step}-${shot.slug}${multi ? "-" + shot.id.slice(-1) : ""}-${vp}${lang === "en" ? "-en" : ""}${theme === "dark" ? "-dark" : ""}.webp`;
      const maxWidth = vp === "desktop" && process.env.GUIDE_DESKTOP_MAXW ? Number(process.env.GUIDE_DESKTOP_MAXW) : cfg.maxWidth;
      const img = sharp(raw).resize({ width: maxWidth, withoutEnlargement: true });
      const { data, info } = await img.webp(WEBP).toBuffer({ resolveWithObject: true });
      fs.writeFileSync(path.join(dir, file), data);

      const rel = `${shot.step.split("-")[0]}/${file}`;
      const m = loadManifest().filter((e) => e.file !== rel);
      m.push({ file: rel, lang, theme, shot: shot.id, step: shot.step, role: shot.role, viewport: vp, width: info.width, height: info.height, alt_ar: shot.altAr, caption_ar: shot.captionAr, alt_en: shot.altEn, caption_en: shot.captionEn });
      m.sort((a, b) => a.file.localeCompare(b.file));
      fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 2) + "\n");
      console.log(`${rel} ${info.width}x${info.height} ${(data.length / 1024).toFixed(0)}KB`);
      await context.close();
    });
  }
}
