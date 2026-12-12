/**
 * يبني ملفّي عروض تنفيذ (عربي وإنجليزي) HTML ثمّ PDF.
 *
 * التصميم هوية المنتج نفسها («سليت وليف»): أخضر الشعار، حدودٌ شعرية، بلا ظلال
 * ولا أيقونات زينة — ورقةٌ حكومية تُطبع وتُرسل، لا شريحة تسويق.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import puppeteer from "/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js";

import { GROUPS, PLANS, POSITIONING } from "./plans-content.mjs";

const OUT = dirname(fileURLToPath(import.meta.url));
const GREEN = "#00665E";
const FOREST = "#337349";
const INK = "#111A1B";
const LINE = "#E1E5E3";
const MIST = "#F4F5F4";

const T = {
  ar: {
    dir: "rtl", lang: "ar",
    font: "'IBM Plex Sans Arabic'",
    display: "'Alexandria'",
    title: "عروض منصّة تنفيذ",
    subtitle: "ثلاث شرائح لدورة المنافسات والعقود الحكومية — من الطلب إلى إقفال العقد",
    product: "تنفيذ · منصّة المنافسات والعقود",
    priceUnit: "ريال سعودي",
    features: "الخصائص",
    limited: "نطاق محدود",
    date: new Intl.DateTimeFormat("ar-SA-u-nu-arab", { dateStyle: "long" }).format(new Date()),
    num: (n) => new Intl.NumberFormat("ar-SA-u-nu-arab").format(n),
    page: "صفحة",
  },
  en: {
    dir: "ltr", lang: "en",
    font: "'IBM Plex Sans'",
    display: "'Alexandria'",
    title: "Tanfeeth Plans",
    subtitle: "Three tiers for the government competition-and-contract cycle — from request to contract closeout",
    product: "Tanfeeth · Competitions & Contracts Platform",
    priceUnit: "SAR",
    features: "Capabilities",
    limited: "limited scope",
    date: new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(new Date()),
    num: (n) => new Intl.NumberFormat("en-US").format(n),
    page: "Page",
  },
};

/** علامة تنفيذ — نفس هندسة شعار المنتج (شيفرونات متدرّجة). */
const MARK = (size = 34) => `
<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <path d="M8 16 L24 32 L8 48" stroke="#6CB56E" stroke-width="9" stroke-linecap="square"/>
  <path d="M24 16 L40 32 L24 48" stroke="${FOREST}" stroke-width="9" stroke-linecap="square"/>
  <path d="M40 16 L56 32 L40 48" stroke="${GREEN}" stroke-width="9" stroke-linecap="square"/>
</svg>`;

/** ما تشمله هذه الشريحة من مجموعةٍ ما — ٠٫٥ يُذكر بنطاقه لا يُخفى. */
const groupRowsFor = (group, planKey, locale, t) =>
  group.rows
    .filter((row) => row[planKey] === 1 || row[planKey] === 0.5)
    .map((row) => `<li>${row[locale]}${row[planKey] === 0.5 ? ` <em>(${t.limited})</em>` : ""}</li>`)
    .join("");

const planCard = (plan, t, locale) => `
  <article class="plan ${plan.key === "pro" ? "featured" : ""}">
    <div class="plan-head">
      <span class="tag">${plan[locale].tag}</span>
      <h3>${plan[locale].name}</h3>
    </div>
    <div class="price"><strong>${t.num(plan.price)}</strong><span>${t.priceUnit}</span></div>
    <p class="who">${POSITIONING[plan.key][locale]}</p>
  </article>`;

/** صفحةُ شريحةٍ واحدة: اسمُها وسعرُها ثمّ خصائصُها كاملةً بمجموعاتها. */
const planSection = (plan, t, locale) => {
  const groups = GROUPS.map((group) => {
    const rows = groupRowsFor(group, plan.key, locale, t);
    return rows ? `<section class="group"><h3>${group[locale]}</h3><ul class="features">${rows}</ul></section>` : "";
  }).join("");

  return `
  <section class="plan-page">
    <header class="plan-header">
      <div>
        <span class="tag">${plan[locale].tag}</span>
        <h2>${plan[locale].name}</h2>
        <p class="who">${POSITIONING[plan.key][locale]}</p>
      </div>
      <div class="price big"><strong>${t.num(plan.price)}</strong><span>${t.priceUnit}</span></div>
    </header>
    <h3 class="features-title">${t.features}</h3>
    <div class="groups">${groups}</div>
  </section>`;
};

const page = (locale) => {
  const t = T[locale];
  return `<!doctype html>
<html dir="${t.dir}" lang="${t.lang}">
<head>
<meta charset="utf-8">
<title>${t.title}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@400;600;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  @page { size: A4; margin: 14mm 12mm 16mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ${t.font}, system-ui, sans-serif; color: ${INK}; font-size: 10.5pt; line-height: 1.75; }
  h1, h2, h3 { font-family: ${t.display}, ${t.font}, sans-serif; margin: 0; }

  /* ── الغلاف ── */
  .cover { min-height: 250mm; display: flex; flex-direction: column; justify-content: space-between; break-after: page; }
  .brand { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 2px solid ${INK}; }
  .brand b { font-family: ${t.display}; font-weight: 800; font-size: 13pt; }
  .brand span { color: #55605E; font-size: 9pt; }
  .cover h1 { font-size: 30pt; font-weight: 800; line-height: 1.25; color: ${GREEN}; }
  .cover .sub { font-size: 12pt; color: #3B4745; max-width: 150mm; margin-top: 6px; }
  .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .plan { border: 1px solid ${LINE}; border-top: 4px solid ${LINE}; padding: 12px; break-inside: avoid; }
  .plan.featured { border-top-color: ${GREEN}; background: #F7FAF9; }
  .plan .tag { font-size: 8pt; color: ${GREEN}; font-weight: 700; letter-spacing: .2px; }
  .plan h3 { font-size: 13pt; font-weight: 800; margin-top: 2px; }
  .price { margin: 8px 0 6px; display: flex; align-items: baseline; gap: 6px; }
  .price strong { font-family: ${t.display}; font-size: 17pt; font-weight: 800; color: ${INK}; }
  .price span { font-size: 8.5pt; color: #55605E; }
  .who { font-size: 9pt; color: #3B4745; margin: 0; }
  .cover-foot { font-size: 9pt; color: #55605E; display: flex; justify-content: space-between; border-top: 1px solid ${LINE}; padding-top: 8px; }

  /* ── صفحة الشريحة ── */
  .plan-page { break-before: page; }
  .plan-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding-bottom: 10px; border-bottom: 2px solid ${GREEN}; }
  .plan-header h2 { font-size: 22pt; font-weight: 800; color: ${GREEN}; line-height: 1.2; }
  .plan-header .tag { font-size: 9pt; color: ${FOREST}; font-weight: 700; }
  .plan-header .who { font-size: 9.5pt; color: #3B4745; margin: 6px 0 0; max-width: 120mm; }
  .price.big strong { font-size: 20pt; }
  .features-title { font-size: 11pt; font-weight: 700; margin: 12px 0 8px; }
  .groups { column-count: 2; column-gap: 10mm; }
  .group { break-inside: avoid; margin-bottom: 10px; }
  .group h3 { font-size: 10pt; font-weight: 700; color: ${GREEN}; margin-bottom: 3px; }
  ul.features { margin: 0; padding-${"${locale === 'ar' ? 'right' : 'left'}"}: 0; list-style: none; }
  ul.features li { font-size: 9pt; color: #25302E; line-height: 1.6; margin-bottom: 3px; padding-${"${locale === 'ar' ? 'right' : 'left'}"}: 14px; position: relative; break-inside: avoid; }
  ul.features li::before { content: "✓"; position: absolute; ${"${locale === 'ar' ? 'right' : 'left'}"}: 0; color: ${GREEN}; font-weight: 700; }
  ul.features em { color: #8A6D1F; font-style: normal; font-size: 8pt; }
</style>
</head>
<body>
  <section class="cover">
    <div>
      <div class="brand">${MARK(38)}<div><b>${t.product.split("·")[0].trim()}</b><br><span>${t.product.split("·")[1].trim()}</span></div></div>
      <h1 style="margin-top:34mm">${t.title}</h1>
      <p class="sub">${t.subtitle}</p>
    </div>
    <div class="cards">${PLANS.map((plan) => planCard(plan, t, locale)).join("")}</div>
    <div class="cover-foot"><span>${t.date}</span><span>${t.product}</span></div>
  </section>

  ${PLANS.map((plan) => planSection(plan, t, locale)).join("")}
</body>
</html>`;
};

const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new" });
for (const locale of ["ar", "en"]) {
  const html = page(locale);
  const htmlPath = join(OUT, `tanfeeth-plans-${locale}.html`);
  writeFileSync(htmlPath, html, "utf8");

  const tab = await browser.newPage();
  await tab.setContent(html, { waitUntil: "networkidle0" });
  await tab.evaluateHandle("document.fonts.ready");
  const t = T[locale];
  await tab.pdf({
    path: join(OUT, `tanfeeth-plans-${locale}.pdf`),
    format: "A4",
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<div></div>",
    footerTemplate: `<div style="width:100%;font-size:7pt;color:#8A9391;padding:0 12mm;font-family:sans-serif;display:flex;justify-content:space-between;"><span>${t.product}</span><span>${t.page} <span class="pageNumber"></span>/<span class="totalPages"></span></span></div>`,
    margin: { top: "14mm", bottom: "16mm", left: "12mm", right: "12mm" },
  });
  await tab.close();
  console.log(`built ${locale}`);
}
await browser.close();
