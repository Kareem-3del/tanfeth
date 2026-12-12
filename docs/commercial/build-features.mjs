/**
 * يبني عرض خصائص تنفيذ (عربي وإنجليزي): شرائح 16:9 بصيغة HTML ثمّ PDF.
 *
 *   node docs/commercial/build-features.mjs          # الملفّان
 *   node docs/commercial/build-features.mjs ar       # العربي وحده
 *
 * الهوية هوية المنتج («سليت وليف»): أخضر الشعار، خط Alexandria للعناوين،
 * وIBM Plex للنص. والصور لقطاتٌ من البيئة التجريبية (انظر `features-content.mjs`).
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import puppeteer from "/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js";

import { CLOSING, COVER, INDEX, LIFECYCLE, PLATFORM, SECTIONS, STATS, WHY } from "./features-content.mjs";

const OUT = dirname(fileURLToPath(import.meta.url));
const C = {
  green: "#00665E",
  forest: "#337349",
  leaf: "#6CB56E",
  deep: "#06302C",
  ink: "#111A1B",
  soft: "#4A5655",
  muted: "#7A8584",
  line: "#E1E5E3",
  mist: "#F4F5F4",
  mint: "#E6F2EE",
  paper: "#FBFBFA",
};

const L = {
  ar: { dir: "rtl", lang: "ar", body: "'IBM Plex Sans Arabic'", product: "تنفيذ", section: "الباب", of: "من", file: "tanfeeth-features-ar", liveSince: "", index: (i, n) => `${i} / ${n}` },
  en: { dir: "ltr", lang: "en", body: "'IBM Plex Sans'", product: "Tanfeeth", section: "Section", of: "of", file: "tanfeeth-features-en", liveSince: "", index: (i, n) => `${i} / ${n}` },
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** `u:` دليل المستخدم، `p:`/`f:` مجلد العرض، `l:` تقرير 1448. */
const src = (ref) => {
  const [kind, name] = ref.split(":");
  if (kind === "u") return `../user-manual/shots/${name}.jpg`;
  if (kind === "l") return `../law-1448-report/shots/${name}.jpg`;
  return `features-shots/${name}.jpg`;
};

const MARK = (size = 34, light = false) => `
<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <path d="M8 16 L24 32 L8 48" stroke="${C.leaf}" stroke-width="9" stroke-linecap="square"/>
  <path d="M24 16 L40 32 L24 48" stroke="${light ? "#9BD39C" : C.forest}" stroke-width="9" stroke-linecap="square"/>
  <path d="M40 16 L56 32 L40 48" stroke="${light ? "#FFFFFF" : C.green}" stroke-width="9" stroke-linecap="square"/>
</svg>`;

const CHECK = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="${C.mint}"/><path d="M7 12.5l3.2 3.2L17 9" stroke="${C.green}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const frame = (ref, cls = "") => `<div class="frame ${cls}"><img src="${src(ref)}" alt=""></div>`;

/** إطار الشريحة: العلامة واسم الباب في الأعلى، ورقم الصفحة في الأسفل. */
const chrome = (t, label) => `
  <header class="top"><span class="brand">${MARK(26)}<b>${t.product}</b></span>${label ? `<span class="label">${esc(label)}</span>` : ""}</header>
  <footer class="foot"><span class="pageno"></span></footer>`;

/* ---------------------------------------------------------------- شرائح */

const cover = (t, loc) => {
  const c = COVER[loc];
  return `<section class="slide dark cover">
    <div class="cover-text">
      <span class="brand light">${MARK(44, true)}</span>
      <span class="eyebrow">${esc(c.eyebrow)}</span>
      <h1>${esc(c.title)}</h1>
      <p class="sub">${esc(c.subtitle)}</p>
      <p class="tag">${esc(c.tagline)}</p>
    </div>
    <div class="cover-shot">${frame(COVER.shot)}</div>
  </section>`;
};

const why = (t, loc) => {
  const w = WHY[loc];
  return `<section class="slide center">${chrome(t, w.title)}
    <div class="head"><h2>${esc(w.title)}</h2><p class="lead">${esc(w.lead)}</p></div>
    <div class="pillars">${w.pillars.map(([h, b], i) => `<article><span class="num">${String(i + 1).padStart(2, "0")}</span><h3>${esc(h)}</h3><p>${esc(b)}</p></article>`).join("")}</div>
  </section>`;
};

const lifecycle = (t, loc) => {
  const l = LIFECYCLE[loc];
  return `<section class="slide center">${chrome(t, l.title)}
    <div class="head"><h2>${esc(l.title)}</h2><p class="lead">${esc(l.lead)}</p></div>
    <div class="cycle">
      <div class="bookend">${esc(l.before)}</div>
      <ol>${l.stages.map((s, i) => `<li><span>${i + 1}</span><b>${esc(s)}</b></li>`).join("")}</ol>
      <div class="bookend end">${esc(l.after)}</div>
    </div>
  </section>`;
};

const stats = (t, loc) => {
  const s = STATS[loc];
  return `<section class="slide center">${chrome(t, s.title)}
    <div class="head"><h2>${esc(s.title)}</h2></div>
    <div class="stats">${s.items.map(([n, d]) => `<article><strong>${esc(n)}</strong><p>${esc(d)}</p></article>`).join("")}</div>
  </section>`;
};

const divider = (t, loc, section, n) => {
  const s = section[loc];
  return `<section class="slide dark divider">
    <span class="ghost">${MARK(560, true)}</span>
    <span class="secno">${String(n).padStart(2, "0")}</span>
    <h2>${esc(s.title)}</h2>
    <p class="lead">${esc(s.lead)}</p>
    <ul class="chips">${s.chips.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
  </section>`;
};

const hero = (t, loc, slide, label) => {
  const s = slide[loc];
  return `<section class="slide">${chrome(t, label)}
    <div class="hero">
      <div class="copy">
        ${s.kicker ? `<span class="kicker">${esc(s.kicker)}</span>` : ""}
        <h2>${esc(s.title)}</h2>
        <p class="body">${esc(s.body)}</p>
        <ul class="points">${s.points.map((p) => `<li>${CHECK}<span>${esc(p)}</span></li>`).join("")}</ul>
      </div>
      <div class="visual">${frame(slide.shot)}</div>
    </div>
  </section>`;
};

const duo = (t, loc, slide, label) => {
  const s = slide[loc];
  return `<section class="slide">${chrome(t, label)}
    <div class="head compact">${s.kicker ? `<span class="kicker">${esc(s.kicker)}</span>` : ""}<h2>${esc(s.title)}</h2><p class="lead">${esc(s.body)}</p></div>
    <div class="duo">${slide.shots.map((ref, i) => `<figure>${frame(ref)}<figcaption><b>${esc(s.caps[i][0])}</b><span>${esc(s.caps[i][1])}</span></figcaption></figure>`).join("")}</div>
  </section>`;
};

const phones = (t, loc, slide, label) => {
  const s = slide[loc];
  return `<section class="slide">${chrome(t, label)}
    <div class="hero phones-wrap">
      <div class="copy">
        <h2>${esc(s.title)}</h2>
        <p class="body">${esc(s.body)}</p>
        <ul class="points">${s.points.map((p) => `<li>${CHECK}<span>${esc(p)}</span></li>`).join("")}</ul>
      </div>
      <div class="phones">${slide.shots.map((ref) => frame(ref, "phone")).join("")}</div>
    </div>
  </section>`;
};

const cards = (t, loc, slide, label) => {
  const s = slide[loc];
  const cols = s.cards.length > 4 ? 3 : 2;
  return `<section class="slide center">${chrome(t, label)}
    <div class="head">${s.kicker ? `<span class="kicker">${esc(s.kicker)}</span>` : ""}<h2>${esc(s.title)}</h2><p class="lead">${esc(s.body)}</p></div>
    <div class="cards cols-${cols}">${s.cards.map(([h, b], i) => `<article><span class="num">${String(i + 1).padStart(2, "0")}</span><h3>${esc(h)}</h3><p>${esc(b)}</p></article>`).join("")}</div>
  </section>`;
};

const integrations = (t, loc) => {
  const s = PLATFORM.integrations[loc];
  return `<section class="slide center">${chrome(t, s.title)}
    <div class="head"><h2>${esc(s.title)}</h2><p class="lead">${esc(s.body)}</p></div>
    <div class="integr">
      <div><h3 class="grp live">${esc(s.liveLabel)}</h3><div class="cards cols-2 tight">${s.live.map(([h, b]) => `<article><h3>${esc(h)}</h3><p>${esc(b)}</p></article>`).join("")}</div></div>
      <div class="roadmap"><h3 class="grp">${esc(s.nextLabel)}</h3><ul class="chips outline">${s.next.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>
    </div>
  </section>`;
};

const security = (t, loc) => {
  const s = PLATFORM.security[loc];
  return cards(t, loc, { [loc]: { title: s.title, body: s.body, cards: s.cards } }, s.title);
};

const index = (t, loc) => {
  const x = INDEX[loc];
  const pages = [x.groups.slice(0, 6), x.groups.slice(6)];
  return pages
    .map(
      (groups, p) => `<section class="slide">${chrome(t, x.title)}
    <div class="head compact"><h2>${esc(x.title)}${pages.length > 1 ? ` <small>${p + 1}/${pages.length}</small>` : ""}</h2></div>
    <div class="index">${groups.map(([h, items]) => `<article><h3>${esc(h)}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></article>`).join("")}</div>
  </section>`,
    )
    .join("");
};

const closing = (t, loc) => {
  const c = CLOSING[loc];
  return `<section class="slide dark closing">
    <span class="ghost">${MARK(560, true)}</span>
    ${MARK(88, true)}
    <h2>${esc(c.title)}</h2>
    <p class="line">${esc(c.line)}</p>
    <p class="lead">${esc(c.body)}</p>
    <p class="cta">${esc(c.cta)}</p>
  </section>`;
};

/* ---------------------------------------------------------------- الأنماط */

const css = (t) => `
@page { size: 1600px 900px; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: ${C.paper}; }
body { font-family: ${t.body}, system-ui, sans-serif; color: ${C.ink}; counter-reset: page; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
h1, h2, h3, .secno, .stats strong, .num { font-family: 'Alexandria', ${t.body}, sans-serif; }
.slide { position: relative; width: 1600px; height: 900px; overflow: hidden; padding: 92px 80px 70px; page-break-after: always; break-after: page; background: ${C.paper}; counter-increment: page; }
.slide:last-child { page-break-after: auto; }
.slide.center { display: flex; flex-direction: column; justify-content: center; padding-top: 100px; padding-bottom: 80px; }

.top { position: absolute; inset-inline: 80px; top: 34px; display: flex; justify-content: space-between; align-items: center; }
.brand { display: inline-flex; align-items: center; gap: 10px; font-size: 18px; color: ${C.green}; }
.brand b { font-family: 'Alexandria'; font-weight: 800; }
.label { font-size: 15px; font-weight: 600; color: ${C.muted}; border: 1px solid ${C.line}; border-radius: 999px; padding: 6px 16px; background: #fff; }
.foot { position: absolute; inset-inline: 80px; bottom: 28px; display: flex; justify-content: flex-end; font-size: 14px; color: ${C.muted}; }
.foot .pageno::before { content: counter(page); font-variant-numeric: tabular-nums; }

h2 { font-size: 46px; font-weight: 800; line-height: 1.25; letter-spacing: -0.01em; color: ${C.ink}; }
h2 small { font-size: 22px; color: ${C.muted}; font-weight: 600; }
.lead { font-size: 21px; line-height: 1.75; color: ${C.soft}; max-width: 1180px; margin-top: 14px; }
.head { margin-bottom: 40px; }
.head.compact { margin-bottom: 28px; }
.head.compact h2 { font-size: 40px; }
.head.compact .lead { font-size: 19px; margin-top: 10px; }
.kicker { display: inline-block; font-size: 15px; font-weight: 700; color: ${C.green}; background: ${C.mint}; border-radius: 999px; padding: 6px 16px; margin-bottom: 16px; }

.frame { position: relative; z-index: 1; border-radius: 18px; overflow: hidden; border: 1px solid ${C.line}; background: #fff; }
/*
 * الظل تدرّجٌ شعاعي خلف الصورة لا box-shadow: Chrome يحوّل الظل المضبَّب في
 * الـPDF إلى صورةٍ نصف شفافة، فيرسمها Preview في ماك مستطيلًا رماديًّا فوق
 * الشريحة. والتدرّج يبقى رسمًا متجهيًّا يظهر كما هو في كل قارئ.
 */
.visual, .duo figure { position: relative; }
.visual::before, .duo figure::before { content: ""; position: absolute; z-index: 0; left: 6%; right: 6%; top: 46px; aspect-ratio: 1.6; border-radius: 40px; background: radial-gradient(closest-side, rgba(6, 48, 44, 0.30), rgba(6, 48, 44, 0.12) 60%, rgba(6, 48, 44, 0)); }
.visual::before { top: auto; bottom: -34px; }
.frame img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; }

/* hero */
.hero { display: grid; grid-template-columns: 500px 1fr; gap: 64px; align-items: center; height: 100%; }
.copy h2 { margin-bottom: 18px; }
.copy .body { font-size: 20px; line-height: 1.8; color: ${C.soft}; }
.points { list-style: none; margin-top: 26px; display: grid; gap: 14px; }
.points li { display: flex; gap: 12px; align-items: flex-start; font-size: 18px; line-height: 1.6; font-weight: 500; }
.points svg { flex: none; margin-top: 2px; }
.visual .frame { aspect-ratio: 1.6; }

/* duo */
.duo { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
.duo .frame { aspect-ratio: 1.6; }
.duo figcaption { margin-top: 18px; display: grid; gap: 4px; }
.duo figcaption b { font-size: 19px; }
.duo figcaption span { font-size: 16px; color: ${C.soft}; line-height: 1.6; }

/* phones */
.phones { display: flex; gap: 32px; justify-content: center; align-items: center; }
.frame.phone { width: 270px; height: 586px; border-radius: 34px; border: 8px solid ${C.ink}; }

/* cards */
.cards { display: grid; gap: 24px; }
.cards.cols-2 { grid-template-columns: 1fr 1fr; }
.cards.cols-3 { grid-template-columns: 1fr 1fr 1fr; }
.cards article, .pillars article { background: #fff; border: 1px solid ${C.line}; border-radius: 22px; padding: 34px 36px; min-height: 200px; }
.cards.cols-3 article { min-height: 230px; }
.cards h3, .pillars h3 { font-size: 26px; font-weight: 700; margin: 12px 0 12px; line-height: 1.4; }
.cards p, .pillars p { font-size: 19px; line-height: 1.75; color: ${C.soft}; }
.cards.tight article { padding: 26px 28px; min-height: 170px; }
.cards.tight h3 { margin-top: 0; font-size: 22px; }
.cards.tight p { font-size: 17px; }
.num { font-size: 16px; font-weight: 800; color: ${C.leaf}; letter-spacing: 0.04em; }
.pillars { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
.pillars article { border-top: 4px solid ${C.green}; }

/* lifecycle */
.cycle { display: grid; gap: 22px; }
.cycle ol { list-style: none; display: grid; grid-template-columns: repeat(5, 1fr); gap: 18px; }
.cycle li { background: #fff; border: 1px solid ${C.line}; border-radius: 20px; padding: 26px 22px; min-height: 190px; display: flex; flex-direction: column; gap: 14px; }
.cycle li span { width: 40px; height: 40px; border-radius: 50%; background: ${C.green}; color: #fff; display: grid; place-items: center; font-family: 'Alexandria'; font-weight: 800; font-size: 18px; }
.cycle li b { font-size: 22px; line-height: 1.45; }
.bookend { justify-self: start; background: ${C.mint}; color: ${C.green}; font-weight: 700; font-size: 18px; border-radius: 999px; padding: 10px 24px; }
.bookend.end { justify-self: end; background: ${C.green}; color: #fff; }

/* stats */
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 26px; margin-top: 10px; }
.stats article { background: #fff; border: 1px solid ${C.line}; border-radius: 22px; padding: 40px 40px; min-height: 250px; }
.stats strong { display: block; font-size: 92px; font-weight: 800; color: ${C.green}; line-height: 1.1; direction: ltr; text-align: start; }
[dir="rtl"] .stats strong { text-align: right; }
.stats p { font-size: 21px; line-height: 1.65; color: ${C.soft}; margin-top: 12px; }

/* integrations */
.integr { display: grid; grid-template-columns: 1.45fr 1fr; gap: 48px; }
.grp { font-size: 18px; font-weight: 700; color: ${C.muted}; margin-bottom: 16px; }
.grp.live { color: ${C.green}; }
.roadmap { background: ${C.mist}; border-radius: 22px; padding: 34px; }
.roadmap .chips li { font-size: 19px; padding: 11px 22px; }

/* index */
.index { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px 34px; }
.index article { border-top: 3px solid ${C.green}; padding-top: 14px; }
.index h3 { font-size: 21px; font-weight: 800; color: ${C.green}; margin-bottom: 10px; }
.index ul { list-style: none; display: grid; gap: 5px; }
.index li { font-size: 16px; line-height: 1.45; padding-inline-start: 18px; position: relative; }
.index li::before { content: ""; position: absolute; inset-inline-start: 0; top: 9px; width: 7px; height: 7px; border-radius: 2px; background: ${C.leaf}; }

/* chips */
.chips { list-style: none; display: flex; flex-wrap: wrap; gap: 12px; }
.chips li { font-size: 17px; font-weight: 600; border-radius: 999px; padding: 9px 20px; }
.chips.outline li { border: 1px solid ${C.line}; background: #fff; color: ${C.soft}; }

/* dark slides */
.slide.dark { background: radial-gradient(1200px 700px at 85% 15%, #0B5B53 0%, ${C.deep} 60%, #041F1C 100%); color: #fff; }
.slide.dark h1, .slide.dark h2 { color: #fff; }
.slide.dark .lead { color: rgba(255,255,255,0.78); }
.ghost { position: absolute; inset-inline-end: -120px; bottom: -150px; opacity: 0.06; }

.cover { display: grid; grid-template-columns: 560px 1fr; gap: 40px; align-items: center; padding: 80px 0 80px 80px; }
[dir="rtl"] .cover { padding: 80px 80px 80px 0; }
.cover-text { display: flex; flex-direction: column; gap: 18px; }
.eyebrow { font-size: 18px; font-weight: 700; color: ${C.leaf}; letter-spacing: 0.04em; }
.cover h1 { font-size: 124px; font-weight: 800; line-height: 1; }
.cover .sub { font-size: 32px; font-weight: 600; color: #fff; line-height: 1.4; }
.cover .tag { font-size: 21px; line-height: 1.8; color: rgba(255,255,255,0.75); max-width: 520px; }
.cover-shot { height: 100%; display: flex; align-items: center; }
.cover-shot .frame { width: 1000px; aspect-ratio: 1.6; border: 1px solid rgba(255,255,255,0.15); }
.brand.light { margin-bottom: 8px; }

.divider { display: flex; flex-direction: column; justify-content: center; padding: 80px 110px; }
.secno { font-size: 120px; font-weight: 800; color: ${C.leaf}; line-height: 1; margin-bottom: 18px; }
.divider h2 { font-size: 76px; }
.divider .lead { font-size: 26px; max-width: 1000px; margin-top: 18px; }
.divider .chips { margin-top: 40px; max-width: 1180px; }
.divider .chips li { background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.18); color: #fff; }

.closing { display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 18px; }
.closing h2 { font-size: 96px; }
.closing .line { font-size: 34px; font-weight: 600; color: ${C.leaf}; }
.closing .lead { font-size: 24px; max-width: 900px; }
.closing .cta { margin-top: 26px; font-size: 22px; font-weight: 700; border: 1px solid rgba(255,255,255,0.3); border-radius: 999px; padding: 14px 34px; }
`;

/* ---------------------------------------------------------------- البناء */

const page = (loc) => {
  const t = L[loc];
  const body = [cover(t, loc), why(t, loc), lifecycle(t, loc), stats(t, loc)];
  SECTIONS.forEach((section, i) => {
    body.push(divider(t, loc, section, i + 1));
    const label = section[loc].title;
    for (const slide of section.slides) {
      if (slide.layout === "hero") body.push(hero(t, loc, slide, label));
      else if (slide.layout === "duo") body.push(duo(t, loc, slide, label));
      else if (slide.layout === "phones") body.push(phones(t, loc, slide, label));
      else if (slide.layout === "cards") body.push(cards(t, loc, slide, label));
    }
  });
  body.push(integrations(t, loc), security(t, loc), index(t, loc), closing(t, loc));
  return `<!doctype html><html lang="${t.lang}" dir="${t.dir}"><head><meta charset="utf-8">
<title>${loc === "ar" ? "خصائص منصّة تنفيذ" : "Tanfeeth Features"}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@400;600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${css(t)}</style></head><body>${body.join("\n")}</body></html>`;
};

const only = process.argv[2];
const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new", args: ["--allow-file-access-from-files"] });
for (const loc of ["ar", "en"].filter((l) => !only || l === only)) {
  const htmlFile = join(OUT, `${L[loc].file}.html`);
  writeFileSync(htmlFile, page(loc));
  const tab = await browser.newPage();
  await tab.setViewport({ width: 1600, height: 900 });
  await tab.goto(pathToFileURL(htmlFile).href, { waitUntil: "networkidle0", timeout: 120000 });
  await tab.evaluate(() => document.fonts.ready);
  await tab.pdf({ path: join(OUT, `${L[loc].file}.pdf`), width: "1600px", height: "900px", printBackground: true, preferCSSPageSize: true });
  const slides = await tab.evaluate(() => document.querySelectorAll(".slide").length);
  console.log(`${loc}: ${slides} slides → ${L[loc].file}.pdf`);
  await tab.close();
}
await browser.close();
