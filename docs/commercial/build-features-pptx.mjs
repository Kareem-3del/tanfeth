/**
 * يبني عرض خصائص تنفيذ ملفَّ PowerPoint قابلًا للتعديل (عربي وإنجليزي) من
 * المحتوى نفسه الذي يبني الـPDF (`features-content.mjs`)، وبالتصميم نفسه.
 *
 *   PPTX_DEPS=/path/with/node_modules node docs/commercial/build-features-pptx.mjs [ar|en]
 *
 * النصوص صناديق نص حقيقية تُعدَّل في PowerPoint أو Keynote، والصور لقطات
 * مقصوصة الزوايا مسبقًا (sharp) وظلّها من PowerPoint نفسه. والخلفيات الداكنة
 * صورٌ (PowerPoint لا يقبل تدرّجًا شعاعيًّا من pptxgenjs).
 *
 * الخطوط: Alexandria للعناوين وIBM Plex Sans Arabic للنص — في مجلد `fonts/`،
 * وتُثبَّت على الجهاز قبل فتح الملف وإلا عوّضها PowerPoint بغيرها.
 *
 * المتطلبات: `npm i --no-save pptxgenjs sharp` في مجلدٍ يُمرَّر في PPTX_DEPS،
 * وGoogle Chrome لرسم الخلفيات الداكنة.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { CLOSING, COVER, INDEX, LIFECYCLE, PLATFORM, SECTIONS, STATS, WHY } from "./features-content.mjs";

const OUT = dirname(fileURLToPath(import.meta.url));
const DEPS = process.env.PPTX_DEPS ?? OUT;
const req = createRequire(join(DEPS, "package.json"));
const PptxGenJS = req("pptxgenjs");
const sharp = req("sharp");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ASSETS = join(DEPS, "pptx-assets");
mkdirSync(ASSETS, { recursive: true });

const C = {
  green: "00665E", forest: "337349", leaf: "6CB56E", deep: "06302C", ink: "111A1B",
  soft: "4A5655", muted: "7A8584", line: "E1E5E3", mist: "F4F5F4", mint: "E6F2EE", paper: "FBFBFA", white: "FFFFFF",
};
const HEAD = "Alexandria";
const BODY = "IBM Plex Sans Arabic";

/* اللوحة 1600×900 بكسل كما في الـPDF = 13.333×7.5 بوصة. */
const W = 1600;
const H = 900;
const PX = 120; // بكسل لكل بوصة
const i = (px) => px / PX;
const pt = (px) => Math.round(px * 0.6 * 10) / 10; // حجم الخط: بكسل الشريحة → نقطة

/* ------------------------------------------------------------- الأصول */

const srcOf = (ref) => {
  const [kind, name] = ref.split(":");
  if (kind === "u") return join(OUT, "../user-manual/shots", `${name}.jpg`);
  if (kind === "l") return join(OUT, "../law-1448-report/shots", `${name}.jpg`);
  return join(OUT, "features-shots", `${name}.jpg`);
};

const cache = new Map();

/** لقطة بزوايا مستديرة وحدٍّ شعري، مقصوصةٌ من أعلاها بنسبة الإطار، على لون الخلفية. */
async function framed(ref, w, h, { radius = 18, bg = C.paper, png = false, border = C.line, borderAlpha = 1 } = {}) {
  const key = [ref, w, h, radius, bg, png, border, borderAlpha].join("|");
  if (cache.has(key)) return cache.get(key);
  const scale = 2;
  const [ww, hh, rr] = [Math.round(w * scale), Math.round(h * scale), radius * scale];
  const img = await sharp(srcOf(ref)).resize(ww, hh, { fit: "cover", position: "top" }).toBuffer();
  const mask = Buffer.from(`<svg width="${ww}" height="${hh}"><rect width="${ww}" height="${hh}" rx="${rr}" ry="${rr}" fill="#fff"/></svg>`);
  const stroke = Buffer.from(`<svg width="${ww}" height="${hh}"><rect x="1" y="1" width="${ww - 2}" height="${hh - 2}" rx="${rr}" ry="${rr}" fill="none" stroke="#${border}" stroke-opacity="${borderAlpha}" stroke-width="2"/></svg>`);
  let pipe = sharp(img).composite([{ input: mask, blend: "dest-in" }, { input: stroke }]);
  const file = join(ASSETS, `${ref.replace(":", "-")}-${ww}x${hh}${png ? ".png" : ".jpg"}`);
  pipe = png ? pipe.png() : pipe.flatten({ background: `#${bg}` }).jpeg({ quality: 86 });
  await pipe.toFile(file);
  cache.set(key, file);
  return file;
}

/** جوال: إطارٌ أسود بزوايا مستديرة والشاشة داخله. */
async function phone(ref, w, h) {
  const key = `phone|${ref}|${w}|${h}`;
  if (cache.has(key)) return cache.get(key);
  const s = 2;
  const [ww, hh, b] = [w * s, h * s, 8 * s];
  const inner = await sharp(srcOf(ref)).resize(ww - 2 * b, hh - 2 * b, { fit: "cover", position: "top" }).toBuffer();
  const innerMask = Buffer.from(`<svg width="${ww - 2 * b}" height="${hh - 2 * b}"><rect width="100%" height="100%" rx="${26 * s}" fill="#fff"/></svg>`);
  const screen = await sharp(inner).composite([{ input: innerMask, blend: "dest-in" }]).png().toBuffer();
  const body = Buffer.from(`<svg width="${ww}" height="${hh}"><rect width="${ww}" height="${hh}" rx="${34 * s}" fill="#${C.ink}"/></svg>`);
  const file = join(ASSETS, `phone-${ref.replace(":", "-")}.jpg`);
  await sharp({ create: { width: ww, height: hh, channels: 4, background: `#${C.paper}` } })
    .composite([{ input: body }, { input: screen, left: b, top: b }])
    .flatten({ background: `#${C.paper}` })
    .jpeg({ quality: 88 })
    .toFile(file);
  cache.set(key, file);
  return file;
}

const MARK_SVG = (light) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 64 64" fill="none">
  <path d="M8 16 L24 32 L8 48" stroke="#${C.leaf}" stroke-width="9" stroke-linecap="square"/>
  <path d="M24 16 L40 32 L24 48" stroke="${light ? "#9BD39C" : `#${C.forest}`}" stroke-width="9" stroke-linecap="square"/>
  <path d="M40 16 L56 32 L40 48" stroke="${light ? "#FFFFFF" : `#${C.green}`}" stroke-width="9" stroke-linecap="square"/></svg>`;
const CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="11" fill="#${C.mint}"/><path d="M7 12.5l3.2 3.2L17 9" stroke="#${C.green}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

async function svgPng(name, svg) {
  const file = join(ASSETS, `${name}.png`);
  await sharp(Buffer.from(svg)).png().toFile(file);
  return file;
}

/** خلفية داكنة بتدرّجٍ شعاعي (وعلامة باهتة إن طُلبت) — تُرسم بكروم. */
function darkBackground(name, ghostSide) {
  const file = join(ASSETS, `${name}.jpg`);
  if (existsSync(file)) return file;
  const ghost = ghostSide
    ? `<div style="position:absolute;${ghostSide}:-120px;bottom:-150px;width:560px;height:560px;opacity:.06">${MARK_SVG(true).replace('width="256" height="256"', 'width="560" height="560"')}</div>`
    : "";
  const html = join(ASSETS, `${name}.html`);
  writeFileSync(html, `<html><body style="margin:0"><div style="position:relative;width:1600px;height:900px;overflow:hidden;background:radial-gradient(1200px 700px at 85% 15%, #0B5B53 0%, #${C.deep} 60%, #041F1C 100%)">${ghost}</div></body></html>`);
  const png = join(ASSETS, `${name}.png`);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", `--screenshot=${png}`, "--window-size=1600,900", `file://${html}`], { stdio: "ignore" });
  execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "90", png, "--out", file], { stdio: "ignore" });
  return file;
}

/* ------------------------------------------------------------- النص */

const isAr = (s) => /[؀-ۿ]/.test(s);
/** تقدير عرض النص بالبكسل — يكفي لحجز الأسطر والأقراص بهامش. */
const textW = (s, fontPx, bold = false) => String(s).length * fontPx * (isAr(s) ? 0.5 : 0.53) * (bold ? 1.06 : 1);
const lines = (s, fontPx, boxW, bold) => Math.max(1, Math.ceil((textW(s, fontPx, bold) * 1.08) / boxW));

/* ------------------------------------------------------------- البناء */

async function build(loc) {
  const ar = loc === "ar";
  const pres = new PptxGenJS();
  pres.layout = "LAYOUT_WIDE";
  pres.rtlMode = ar;
  pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };
  pres.title = ar ? "خصائص منصة تنفيذ" : "Tanfeeth Features";
  pres.author = "Tanfeeth";

  /** يعكس الموضع الأفقي في العربي: «البداية» يمين. */
  const X = (x, w) => (ar ? W - x - w : x);
  const align = ar ? "right" : "left";
  const T = (extra = {}) => ({ isTextBox: true, margin: 0, align, rtlMode: ar, lang: ar ? "ar-SA" : "en-US", fontFace: BODY, valign: "top", ...extra });

  const mark = await svgPng("mark", MARK_SVG(false));
  const markLight = await svgPng("mark-light", MARK_SVG(true));
  const check = await svgPng("check", CHECK_SVG);
  const coverBg = darkBackground("bg-cover", null);
  const darkBg = darkBackground(`bg-dark-${loc}`, ar ? "left" : "right");

  const numPos = { x: i(ar ? 80 : W - 80 - 60), y: i(848), w: i(60), h: i(24), fontFace: BODY, fontSize: pt(14), color: C.muted, align: ar ? "left" : "right" };
  pres.defineSlideMaster({ title: "CONTENT", background: { color: C.paper }, slideNumber: numPos });
  pres.defineSlideMaster({ title: "DARK", background: { path: darkBg } });
  pres.defineSlideMaster({ title: "COVER", background: { path: coverBg } });

  let section = null;
  const slide = (master = "CONTENT") => pres.addSlide({ masterName: master, ...(section ? { sectionTitle: section } : {}) });

  /** العلامة واسم المنتج أعلى البداية، واسم الباب في قرصٍ أعلى النهاية. */
  const chrome = (s, label) => {
    const product = ar ? "تنفيذ" : "Tanfeeth";
    const pw = textW(product, 18, true) + 6;
    s.addImage({ path: mark, x: i(X(80, 26)), y: i(34), w: i(26), h: i(26) });
    s.addText(product, T({ x: i(X(80 + 26 + 10, pw)), y: i(33), w: i(pw), h: i(28), fontFace: HEAD, bold: true, fontSize: pt(18), color: C.green, valign: "middle" }));
    if (label) {
      const lw = textW(label, 15) + 34;
      s.addText(label, T({ shape: pres.ShapeType.roundRect, rectRadius: i(16), x: i(X(W - 80 - lw, lw)), y: i(30), w: i(lw), h: i(32), fontSize: pt(15), color: C.muted, bold: true, align: "center", valign: "middle", fill: { color: C.white }, line: { color: C.line, width: 0.75 } }));
    }
  };

  /** صورةٌ بإطارها وظلّ PowerPoint تحتها (شكلٌ مستدير خلفها يحمل الظل). */
  const shot = async (s, ref, x, y, w, h) => {
    s.addShape(pres.ShapeType.roundRect, { x: i(X(x, w)), y: i(y), w: i(w), h: i(h), rectRadius: i(18), fill: { color: C.white }, line: { color: C.line, width: 0.75 }, shadow: { type: "outer", color: C.deep, opacity: 0.28, blur: 26, offset: 16, angle: 90 } });
    s.addImage({ path: await framed(ref, w, h), x: i(X(x, w)), y: i(y), w: i(w), h: i(h) });
  };

  const kicker = (s, text, x, y) => {
    const w = textW(text, 15, true) + 32;
    s.addText(text, T({ shape: pres.ShapeType.roundRect, rectRadius: i(15), x: i(X(x, w)), y: i(y), w: i(w), h: i(30), fontSize: pt(15), bold: true, color: C.green, fill: { color: C.mint }, align: "center", valign: "middle" }));
    return 30 + 16;
  };

  /** عناوين وفقرة الرأس عبر عرض الشريحة. */
  const head = (s, { title, lead, kick }, y, { size = 46, leadSize = 21, gap = 14 } = {}) => {
    let yy = y;
    if (kick) yy += kicker(s, kick, 80, yy);
    const th = size * 1.3 * lines(title, size, 1440, true);
    s.addText(title, T({ x: i(X(80, 1440)), y: i(yy), w: i(1440), h: i(th), fontFace: HEAD, bold: true, fontSize: pt(size), color: C.ink }));
    yy += th;
    if (lead) {
      const lh = leadSize * 1.75 * lines(lead, leadSize, 1180);
      s.addText(lead, T({ x: i(X(80, 1180)), y: i(yy + gap), w: i(1180), h: i(lh), fontSize: pt(leadSize), color: C.soft, lineSpacingMultiple: 1.3 }));
      yy += gap + lh;
    }
    return yy;
  };

  /** بطاقة: رقم، عنوان، نص — بإطارٍ شعري على أبيض. */
  const card = (s, n, h3, p, x, y, w, h, { h3Size = 26, pSize = 19, pad = 34, num = true } = {}) => {
    s.addShape(pres.ShapeType.roundRect, { x: i(X(x, w)), y: i(y), w: i(w), h: i(h), rectRadius: i(22), fill: { color: C.white }, line: { color: C.line, width: 0.75 } });
    let yy = y + pad - 4;
    if (num) {
      s.addText(String(n).padStart(2, "0"), T({ x: i(X(x + pad, 60)), y: i(yy), w: i(60), h: i(22), fontFace: HEAD, bold: true, fontSize: pt(16), color: C.leaf }));
      yy += 30;
    }
    const hh = h3Size * 1.35 * lines(h3, h3Size, w - 2 * pad, true);
    s.addText(h3, T({ x: i(X(x + pad, w - 2 * pad)), y: i(yy), w: i(w - 2 * pad), h: i(hh), fontFace: HEAD, bold: true, fontSize: pt(h3Size), color: C.ink }));
    yy += hh + 8;
    s.addText(p, T({ x: i(X(x + pad, w - 2 * pad)), y: i(yy), w: i(w - 2 * pad), h: i(Math.max(30, y + h - yy - pad / 2)), fontSize: pt(pSize), color: C.soft, lineSpacingMultiple: 1.25 }));
  };

  /** أقراصٌ تلتفّ في سطورٍ داخل عرضٍ معيّن. */
  const chips = (s, items, x, y, maxW, { size = 17, dark = false, gap = 12, hgt = 40 } = {}) => {
    let cx = 0;
    let cy = y;
    for (const item of items) {
      const w = textW(item, size, true) + 40;
      if (cx > 0 && cx + w > maxW) {
        cx = 0;
        cy += hgt + gap;
      }
      s.addText(item, T({ shape: pres.ShapeType.roundRect, rectRadius: i(hgt / 2), x: i(X(x + cx, w)), y: i(cy), w: i(w), h: i(hgt), fontSize: pt(size), bold: true, align: "center", valign: "middle", color: dark ? C.white : C.soft, fill: dark ? { color: C.white, transparency: 92 } : { color: C.white }, line: dark ? { color: C.white, transparency: 82, width: 0.75 } : { color: C.line, width: 0.75 } }));
      cx += w + gap;
    }
    return cy + hgt;
  };

  /** نقاطٌ بعلامة صح، كل نقطة صندوق نصٍ مستقل. */
  const points = (s, list, x, y, w, size = 18) => {
    let yy = y;
    for (const p of list) {
      const lh = size * 1.6 * lines(p, size, w - 34);
      s.addImage({ path: check, x: i(X(x, 22)), y: i(yy + 3), w: i(22), h: i(22) });
      s.addText(p, T({ x: i(X(x + 34, w - 34)), y: i(yy), w: i(w - 34), h: i(lh), fontSize: pt(size), color: C.ink, lineSpacingMultiple: 1.2 }));
      yy += lh + 14;
    }
    return yy;
  };

  /* ---------------------------------------------- الغلاف */
  {
    const c = COVER[loc];
    const s = slide("COVER");
    const img = await framed(COVER.shot, 1000, 625, { png: true, border: "FFFFFF", borderAlpha: 0.15 });
    s.addImage({ path: img, x: i(ar ? -72 : W - 928), y: i(150), w: i(1000), h: i(625) });
    // موضع النص من البداية: يمين الشريحة في العربي، ويسارها في الإنجليزي.
    const x0 = 80;
    const tw = ar ? 480 : 560;
    s.addImage({ path: markLight, x: i(X(x0, 44)), y: i(246), w: i(44), h: i(44) });
    s.addText(c.eyebrow, T({ x: i(X(x0, tw)), y: i(304), w: i(tw), h: i(30), fontSize: pt(18), bold: true, color: C.leaf }));
    s.addText(c.title, T({ x: i(X(x0, tw)), y: i(336), w: i(tw), h: i(150), fontFace: HEAD, bold: true, fontSize: pt(ar ? 124 : 96), color: C.white, valign: "middle" }));
    const subH = 32 * 1.35 * lines(c.subtitle, 32, tw, true);
    s.addText(c.subtitle, T({ x: i(X(x0, tw)), y: i(494), w: i(tw), h: i(subH), fontSize: pt(32), bold: true, color: C.white, lineSpacingMultiple: 1.1 }));
    s.addText(c.tagline, T({ x: i(X(x0, 520)), y: i(494 + subH + 16), w: i(520), h: i(120), fontSize: pt(21), color: "C7D3D0", lineSpacingMultiple: 1.35 }));
  }

  /* ---------------------------------------------- لماذا */
  {
    const w = WHY[loc];
    const s = slide();
    chrome(s, w.title);
    const y = head(s, { title: w.title, lead: w.lead }, 140) + 40;
    w.pillars.forEach(([h3, p], k) => card(s, k + 1, h3, p, 80 + (k % 2) * 732, y + Math.floor(k / 2) * 224, 708, 200));
  }

  /* ---------------------------------------------- الدورة */
  {
    const l = LIFECYCLE[loc];
    const s = slide();
    chrome(s, l.title);
    let y = head(s, { title: l.title, lead: l.lead }, 110) + 30;
    const bw = textW(l.before, 18, true) + 48;
    s.addText(l.before, T({ shape: pres.ShapeType.roundRect, rectRadius: i(22), x: i(X(80, bw)), y: i(y), w: i(bw), h: i(44), fontSize: pt(18), bold: true, color: C.green, fill: { color: C.mint }, align: "center", valign: "middle" }));
    y += 66;
    const cw = (1440 - 4 * 18) / 5;
    l.stages.forEach((stage, k) => {
      const cx = 80 + (k % 5) * (cw + 18);
      const cy = y + Math.floor(k / 5) * (180 + 18);
      s.addShape(pres.ShapeType.roundRect, { x: i(X(cx, cw)), y: i(cy), w: i(cw), h: i(180), rectRadius: i(20), fill: { color: C.white }, line: { color: C.line, width: 0.75 } });
      s.addText(String(k + 1), T({ shape: pres.ShapeType.ellipse, x: i(X(cx + 22, 40)), y: i(cy + 24), w: i(40), h: i(40), fill: { color: C.green }, color: C.white, fontFace: HEAD, bold: true, fontSize: pt(18), align: "center", valign: "middle" }));
      s.addText(stage, T({ x: i(X(cx + 22, cw - 44)), y: i(cy + 82), w: i(cw - 44), h: i(80), fontFace: HEAD, bold: true, fontSize: pt(21), color: C.ink, lineSpacingMultiple: 1.15 }));
    });
    y += 2 * 180 + 18 + 22;
    const aw = textW(l.after, 18, true) + 48;
    s.addText(l.after, T({ shape: pres.ShapeType.roundRect, rectRadius: i(22), x: i(X(W - 80 - aw, aw)), y: i(y), w: i(aw), h: i(44), fontSize: pt(18), bold: true, color: C.white, fill: { color: C.green }, align: "center", valign: "middle" }));
  }

  /* ---------------------------------------------- الأرقام */
  {
    const st = STATS[loc];
    const s = slide();
    chrome(s, st.title);
    const y = head(s, { title: st.title }, 160) + 44;
    const cw = (1440 - 2 * 26) / 3;
    st.items.forEach(([n, d], k) => {
      const cx = 80 + (k % 3) * (cw + 26);
      const cy = y + Math.floor(k / 3) * (250 + 26);
      s.addShape(pres.ShapeType.roundRect, { x: i(X(cx, cw)), y: i(cy), w: i(cw), h: i(250), rectRadius: i(22), fill: { color: C.white }, line: { color: C.line, width: 0.75 } });
      s.addText(n, T({ x: i(X(cx + 40, cw - 80)), y: i(cy + 34), w: i(cw - 80), h: i(110), fontFace: HEAD, bold: true, fontSize: pt(92), color: C.green, rtlMode: false, valign: "middle" }));
      s.addText(d, T({ x: i(X(cx + 40, cw - 80)), y: i(cy + 154), w: i(cw - 80), h: i(80), fontSize: pt(21), color: C.soft, lineSpacingMultiple: 1.25 }));
    });
  }

  /* ---------------------------------------------- الأبواب */
  const label = (sec) => sec[loc].title;
  for (const [n, sec] of SECTIONS.entries()) {
    section = sec[loc].title;
    pres.addSection({ title: section });
    {
      const d = sec[loc];
      const s = slide("DARK");
      const x0 = 110;
      const tw = 1180;
      const lh = 26 * 1.6 * lines(d.lead, 26, 1000);
      const total = 130 + 100 + 18 + lh + 40 + 2 * 52;
      let y = (H - total) / 2;
      s.addText(String(n + 1).padStart(2, "0"), T({ x: i(X(x0, 400)), y: i(y), w: i(400), h: i(130), fontFace: HEAD, bold: true, fontSize: pt(120), color: C.leaf, valign: "middle" }));
      y += 130;
      s.addText(d.title, T({ x: i(X(x0, tw)), y: i(y), w: i(tw), h: i(100), fontFace: HEAD, bold: true, fontSize: pt(76), color: C.white, valign: "middle" }));
      y += 118;
      s.addText(d.lead, T({ x: i(X(x0, 1000)), y: i(y), w: i(1000), h: i(lh), fontSize: pt(26), color: "C7D3D0", lineSpacingMultiple: 1.3 }));
      y += lh + 40;
      chips(s, d.chips, x0, y, tw, { dark: true });
    }

    for (const sl of sec.slides) {
      const c = sl[loc];
      const s = slide();
      chrome(s, label(sec));
      if (sl.layout === "hero" || sl.layout === "phones") {
        const cx = 80;
        const cw = 500;
        const th = 46 * 1.28 * lines(c.title, 46, cw, true);
        const bh = 20 * 1.8 * lines(c.body, 20, cw);
        const ph = c.points.reduce((acc, p) => acc + 18 * 1.6 * lines(p, 18, cw - 34) + 14, 0);
        const total = (c.kicker ? 46 : 0) + th + 18 + bh + 26 + ph;
        let y = Math.max(100, (92 + 830) / 2 - total / 2);
        if (c.kicker) y += kicker(s, c.kicker, cx, y);
        s.addText(c.title, T({ x: i(X(cx, cw)), y: i(y), w: i(cw), h: i(th), fontFace: HEAD, bold: true, fontSize: pt(46), color: C.ink, lineSpacingMultiple: 1.05 }));
        y += th + 18;
        s.addText(c.body, T({ x: i(X(cx, cw)), y: i(y), w: i(cw), h: i(bh), fontSize: pt(20), color: C.soft, lineSpacingMultiple: 1.4 }));
        y += bh + 26;
        points(s, c.points, cx, y, cw);
        if (sl.layout === "hero") {
          const vw = 876;
          const vh = vw / 1.6;
          await shot(s, sl.shot, 644, (92 + 830) / 2 - vh / 2, vw, vh);
        } else {
          const pw = 270;
          const phh = 586;
          const n2 = sl.shots.length;
          const span = n2 * pw + (n2 - 1) * 32;
          let px = 644 + (876 - span) / 2;
          for (const ref of sl.shots) {
            s.addImage({ path: await phone(ref, pw, phh), x: i(X(px, pw)), y: i((92 + 830) / 2 - phh / 2), w: i(pw), h: i(phh) });
            px += pw + 32;
          }
        }
      } else if (sl.layout === "duo") {
        let y = 92;
        if (c.kicker) y += kicker(s, c.kicker, 80, y);
        const th = 40 * 1.3;
        s.addText(c.title, T({ x: i(X(80, 1440)), y: i(y), w: i(1440), h: i(th), fontFace: HEAD, bold: true, fontSize: pt(40), color: C.ink }));
        y += th + 10;
        const lh = 19 * 1.7 * lines(c.body, 19, 1180);
        s.addText(c.body, T({ x: i(X(80, 1180)), y: i(y), w: i(1180), h: i(lh), fontSize: pt(19), color: C.soft, lineSpacingMultiple: 1.3 }));
        y += lh + 28;
        const fw = 700;
        const fh = fw / 1.6;
        for (const [k, ref] of sl.shots.entries()) {
          const fx = 80 + k * (fw + 40);
          await shot(s, ref, fx, y, fw, fh);
          s.addText(c.caps[k][0], T({ x: i(X(fx, fw)), y: i(y + fh + 18), w: i(fw), h: i(28), fontFace: HEAD, bold: true, fontSize: pt(19), color: C.ink }));
          s.addText(c.caps[k][1], T({ x: i(X(fx, fw)), y: i(y + fh + 50), w: i(fw), h: i(28), fontSize: pt(16), color: C.soft }));
        }
      } else if (sl.layout === "cards") {
        cardsSlide(s, c);
      }
    }
  }
  section = null;

  /** شريحة بطاقات: رأسٌ ثمّ شبكةٌ من عمودين أو ثلاثة، في وسط الشريحة. */
  function cardsSlide(s, c) {
    const cols = c.cards.length > 4 ? 3 : 2;
    const ch = cols === 3 ? 230 : 200;
    const rows = Math.ceil(c.cards.length / cols);
    const headH = 46 * 1.3 + (c.body ? 14 + 21 * 1.75 * lines(c.body, 21, 1180) : 0) + (c.kicker ? 46 : 0);
    const total = headH + 40 + rows * ch + (rows - 1) * 24;
    const y0 = Math.max(100, (100 + 820) / 2 - total / 2);
    const y = head(s, { title: c.title, lead: c.body, kick: c.kicker }, y0) + 40;
    const cw = (1440 - (cols - 1) * 24) / cols;
    c.cards.forEach(([h3, p], k) => card(s, k + 1, h3, p, 80 + (k % cols) * (cw + 24), y + Math.floor(k / cols) * (ch + 24), cw, ch));
  }

  /* ---------------------------------------------- التكامل */
  section = ar ? "المنصة" : "Platform";
  pres.addSection({ title: section });
  {
    const g = PLATFORM.integrations[loc];
    const s = slide();
    chrome(s, g.title);
    const y = head(s, { title: g.title, lead: g.body }, 180) + 44;
    const lw = 824;
    const rw = 568;
    s.addText(g.liveLabel, T({ x: i(X(80, lw)), y: i(y), w: i(lw), h: i(28), fontSize: pt(18), bold: true, color: C.green }));
    const cw = (lw - 24) / 2;
    g.live.forEach(([h3, p], k) => card(s, k + 1, h3, p, 80 + (k % 2) * (cw + 24), y + 44 + Math.floor(k / 2) * (170 + 24), cw, 170, { h3Size: 22, pSize: 17, pad: 28, num: false }));
    const rx = 80 + lw + 48;
    const rh = 44 + 2 * 170 + 24;
    s.addShape(pres.ShapeType.roundRect, { x: i(X(rx, rw)), y: i(y), w: i(rw), h: i(rh), rectRadius: i(22), fill: { color: C.mist }, line: { color: C.mist } });
    s.addText(g.nextLabel, T({ x: i(X(rx + 34, rw - 68)), y: i(y + 34), w: i(rw - 68), h: i(28), fontSize: pt(18), bold: true, color: C.muted }));
    chips(s, g.next, rx + 34, y + 80, rw - 68, { size: 19, hgt: 46 });
  }

  /* ---------------------------------------------- الأمان */
  {
    const g = PLATFORM.security[loc];
    const s = slide();
    chrome(s, g.title);
    cardsSlide(s, { title: g.title, body: g.body, cards: g.cards });
  }

  /* ---------------------------------------------- الفهرس */
  {
    const x = INDEX[loc];
    const pages = [x.groups.slice(0, 6), x.groups.slice(6)];
    for (const [p, groups] of pages.entries()) {
      const s = slide();
      chrome(s, x.title);
      s.addText(`${x.title}  ${p + 1}/${pages.length}`, T({ x: i(X(80, 1440)), y: i(92), w: i(1440), h: i(52), fontFace: HEAD, bold: true, fontSize: pt(40), color: C.ink }));
      const cw = (1440 - 2 * 34) / 3;
      const rowH = (row) => Math.max(...groups.slice(row * 3, row * 3 + 3).map(([, items]) => 44 + items.length * 26));
      let y = 176;
      for (let row = 0; row < 2; row += 1) {
        groups.slice(row * 3, row * 3 + 3).forEach(([h3, items], k) => {
          const gx = 80 + k * (cw + 34);
          s.addShape(pres.ShapeType.line, { x: i(X(gx, cw)), y: i(y), w: i(cw), h: 0, line: { color: C.green, width: 2.25 } });
          s.addText(h3, T({ x: i(X(gx, cw)), y: i(y + 12), w: i(cw), h: i(28), fontFace: HEAD, bold: true, fontSize: pt(21), color: C.green }));
          s.addText(
            items.map((it, j) => ({ text: it, options: { bullet: { indent: 14 }, breakLine: j < items.length - 1 } })),
            T({ x: i(X(gx, cw)), y: i(y + 46), w: i(cw), h: i(items.length * 26), fontSize: pt(15), color: C.ink, paraSpaceAfter: 2, lineSpacingMultiple: 1.0 }),
          );
        });
        y += rowH(row) + 22;
      }
    }
  }

  /* ---------------------------------------------- الختام */
  {
    const c = CLOSING[loc];
    const s = slide("DARK");
    const cTxt = (text, y, h, opts) => s.addText(text, T({ x: i(200), y: i(y), w: i(1200), h: i(h), align: "center", ...opts }));
    s.addImage({ path: markLight, x: i(W / 2 - 44), y: i(190), w: i(88), h: i(88) });
    cTxt(c.title, 284, 130, { fontFace: HEAD, bold: true, fontSize: pt(96), color: C.white, valign: "middle" });
    cTxt(c.line, 438, 52, { fontSize: pt(34), bold: true, color: C.leaf, valign: "middle" });
    cTxt(c.body, 508, 70, { fontSize: pt(24), color: "C7D3D0" });
    const cw = textW(c.cta, 22, true) + 72;
    s.addText(c.cta, T({ shape: pres.ShapeType.roundRect, rectRadius: i(28), x: i(W / 2 - cw / 2), y: i(610), w: i(cw), h: i(56), fontSize: pt(22), bold: true, color: C.white, align: "center", valign: "middle", line: { color: C.white, transparency: 70, width: 0.75 } }));
  }

  const file = join(OUT, `tanfeeth-features-${loc}.pptx`);
  await pres.writeFile({ fileName: file });
  console.log(`${loc}: ${pres.slides.length} slides → ${file}`);
}

const only = process.argv[2];
for (const loc of ["ar", "en"].filter((l) => !only || l === only)) await build(loc);
