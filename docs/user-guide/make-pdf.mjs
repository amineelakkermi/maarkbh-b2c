// Renders the guide to PDF (Arabic + English) with Chrome's print engine, using the guide's own @media print rules.
// Run: node docs/user-guide/make-pdf.mjs   (needs system Chrome; run build.mjs first). Outputs next to index.html and in public/user-guide/.
import { chromium } from "playwright/test";
import sharp from "sharp";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const pub = path.resolve(dir, "../../public/user-guide");
// Chrome embeds the WebP screenshots losslessly (45 MB+); for the PDF, swap in JPEGs generated on the fly:
// full capture resolution (1600px desktop / 780px phone) at q88, so small UI text stays sharp when zoomed.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "guide-pdf-"));
const jpeg = async (src) => {
  const out = path.join(tmp, src.replace(/[\/]/g, "_") + ".jpg");
  if (!fs.existsSync(out)) await sharp(path.join(dir, src)).flatten({ background: "#ffffff" }).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: "4:4:4" }).toFile(out);
  return "file://" + out;
};

// ── PDF-only design: cover, contents page, section openers, full-width screenshots ─────────────────────────────────
// Built from the guide's own design tokens (var(--…)); the web page itself is untouched.
const PRINT_CSS = `
@page{size:A4;margin:16mm 14mm 18mm}
@page :first{margin:0}
@media print{
  html,body{font-size:11.5px}
  /* cover */
  .pdf-cover{width:210mm;height:281mm;margin:0;padding:22mm 20mm;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;color:var(--fg-on-brand);
    background:var(--gradient-hero, linear-gradient(160deg,var(--midnight),var(--navy)));break-after:page;position:relative;overflow:hidden}
  .pdf-cover::before{content:"";position:absolute;inset:auto -30mm -40mm auto;width:150mm;height:150mm;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--mint-500) 38%,transparent),transparent)}
  .pdf-cover::after{content:"";position:absolute;inset:-40mm auto auto -40mm;width:130mm;height:130mm;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--blue-500) 45%,transparent),transparent)}
  .pdf-cover>*{position:relative;z-index:1}
  .pdf-cover .c-logo{width:26mm;height:auto}
  .pdf-cover .c-kicker{font-weight:var(--fw-semibold);font-size:14px;letter-spacing:var(--tracking-widest);color:var(--mint-500);margin-bottom:6mm}
  .pdf-cover .c-title{font-weight:var(--fw-bold);font-size:64px;line-height:1.15;margin:0 0 6mm}
  .pdf-cover .c-sub{font-size:18px;line-height:1.7;max-width:130mm;opacity:.88;margin:0}
  .pdf-cover .c-foot{display:flex;justify-content:space-between;align-items:flex-end;font-size:12px;opacity:.8;border-top:1px solid color-mix(in srgb,var(--fg-on-brand) 30%,transparent);padding-top:6mm}
  /* contents */
  .pdf-toc{break-after:page;padding-top:4mm}
  .pdf-toc h2{font-weight:var(--fw-bold);font-size:30px;color:var(--fg);margin:0 0 8mm;padding-bottom:4mm;border-bottom:2px solid var(--blue-500)}
  .pdf-toc ol{list-style:none;margin:0;padding:0;counter-reset:s}
  .pdf-toc li{break-inside:avoid}
  .pdf-toc a{text-decoration:none;color:var(--fg);display:block}
  .pdf-toc .l1{margin-top:6mm}
  .pdf-toc .l1 a{font-weight:var(--fw-bold);font-size:16px;padding:3mm 4mm;border-radius:var(--radius-md);background:var(--blue-50);color:var(--blue-700)}
  .pdf-toc .l2 a{font-size:13px;padding:1.6mm 4mm;padding-inline-start:10mm;color:var(--fg-muted);border-bottom:1px solid var(--border)}
  /* the web hero is replaced by the cover; nav / lead belong to the web layout */
  #hero,#hero-en{display:none!important}
  /* sections open on a new page with a brand band */
  main>section{padding-block:0!important}
  main>section:not(#hero):not(#hero-en){break-before:page}
  main>section>h2.mk-h2{margin:0 0 6mm;padding:7mm 8mm;border-radius:var(--radius-xl);color:var(--fg-on-brand);background:var(--gradient-brand);font-size:22px;line-height:1.4}
  main>section>.lead{margin-bottom:6mm}
  h3.mk-h3.sub{break-after:avoid;margin:8mm 0 5mm;padding-block-end:3mm;border-bottom:2px solid var(--mint-500);font-size:20px;color:var(--fg)}
  /* screenshots: desktop full width and sharp, phone centred beneath */
  .pair{margin:0 0 8mm;break-inside:avoid;page-break-inside:avoid}
  .pair figcaption{margin-bottom:3mm}
  .pair-row{flex-direction:column!important;align-items:center!important;gap:5mm!important}
  .frame-desktop{width:100%!important;flex:none!important;border:1px solid var(--border-strong);border-radius:var(--radius-lg);overflow:hidden;background:var(--white)}
  .frame-desktop .scroll-x{overflow:visible!important}
  .frame-desktop img{width:100%!important;height:auto!important}
  .frame-phone{width:44mm!important;flex:none!important;border:1px solid var(--border-strong);border-radius:var(--radius-xl);overflow:hidden;background:var(--white)}
  .frame-phone img{width:100%!important;height:auto!important}
  .cards{gap:var(--space-md)}
  .site-footer{break-before:page}
}`;

function buildFrontMatter({ lang, logo }) {
  const ar = lang === "ar";
  const main = document.querySelector("main");
  const lead = document.querySelector(".layout:not([hidden]) .hero .lead")?.textContent?.trim() ?? "";
  const cover = document.createElement("section");
  cover.className = "pdf-cover";
  cover.innerHTML = `<img class="c-logo" src="${logo}" alt="">
    <div><div class="c-kicker">${ar ? "MAARKBH · دليل استخدام" : "MAARKBH · USER GUIDE"}</div>
      <h1 class="c-title">${ar ? "دليل المستخدم<br>لمنصة مركبة" : "Maarkbh<br>User guide"}</h1>
      <p class="c-sub">${lead}</p></div>
    <div class="c-foot"><span>${ar ? "منصة مركبة لتأجير السيارات" : "Maarkbh car rental platform"}</span><span>${ar ? "سبتمبر 2026" : "September 2026"}</span></div>`;
  // contents page from the real headings
  const sections = [...document.querySelectorAll(".layout:not([hidden]) main > section")].filter((s) => !s.classList.contains("hero") && s.querySelector(":scope > h2"));
  const items = [];
  sections.forEach((s) => {
    const h2 = s.querySelector(":scope > h2");
    if (!s.id) s.id = "sec-" + items.length;
    items.push(`<li class="l1"><a href="#${s.id}">${h2.textContent.trim()}</a></li>`);
    s.querySelectorAll(":scope > h3.sub").forEach((h3) => { if (h3.id) items.push(`<li class="l2"><a href="#${h3.id}">${h3.textContent.trim()}</a></li>`); });
  });
  const toc = document.createElement("section");
  toc.className = "pdf-toc";
  toc.innerHTML = `<h2>${ar ? "المحتويات" : "Contents"}</h2><ol>${items.join("")}</ol>`;
  const visibleMain = document.querySelector(".layout:not([hidden]) main") ?? main;
  visibleMain.before(cover, toc);
}
const browser = await chromium.launch({ channel: "chrome" });
for (const lang of ["ar", "en"]) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, colorScheme: "light" });
  await ctx.addInitScript((l) => { try { sessionStorage.setItem("mk_guide_lang", l); } catch {} }, lang);
  const page = await ctx.newPage();
  await page.goto("file://" + path.join(dir, "index.html"), { waitUntil: "load" });
  await page.evaluate(() => { document.documentElement.setAttribute("data-theme", "light"); document.querySelectorAll("img[loading=lazy]").forEach((i) => (i.loading = "eager")); });
  // print only the chosen language + light images: drop everything else from the DOM
  await page.evaluate(() => { document.querySelectorAll(".layout[hidden], img.th-dark, dialog, .hero-mark").forEach((e) => e.remove()); });
  await page.addStyleTag({ content: PRINT_CSS });
  await page.evaluate(buildFrontMatter, { lang, logo: "file://" + path.resolve(dir, "../../public/assets/logo-symbol-white-v2.png") });
  const srcs = await page.evaluate(() => [...document.querySelectorAll(".layout:not([hidden]) img.th-light")].map((i) => i.getAttribute("src")));
  const map = {};
  for (const src of new Set(srcs)) map[src] = await jpeg(src);
  await page.evaluate((m) => document.querySelectorAll("img.th-light").forEach((i) => { const s = i.getAttribute("src"); if (m[s]) i.src = m[s]; }), map);
  await page.evaluate(() => Promise.all([...document.images].filter((i) => i.offsetParent).map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  const file = `maarkbh-user-guide-${lang}.pdf`;
  await page.pdf({ path: path.join(dir, file), format: "A4", printBackground: true, preferCSSPageSize: true, outline: true, tagged: true, displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;padding:0 14mm;font:8px 'Madani Arabic',sans-serif;color:#6E738F;display:flex;justify-content:space-between;direction:${lang === "ar" ? "rtl" : "ltr"}"><span>${lang === "ar" ? "مركبة · دليل المستخدم" : "Maarkbh · User guide"}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>` });
  fs.copyFileSync(path.join(dir, file), path.join(pub, file));
  console.log(file, (fs.statSync(path.join(dir, file)).size / 1024 / 1024).toFixed(1) + " MB");
  await ctx.close();
}
await browser.close();
