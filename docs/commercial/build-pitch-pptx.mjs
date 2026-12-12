/**
 * يبني العرض التقديمي (Pitch deck) لمنصة تنفيذ ملفَّ PowerPoint بحركة (عربي وإنجليزي)
 * من `pitch-content.mjs`، بهوية عرض الخصائص نفسها (الألوان والخطوط والعلامة).
 *
 *   PPTX_DEPS=/path/with/node_modules node docs/commercial/build-pitch-pptx.mjs [ar|en]
 *
 * الحركة: pptxgenjs لا يكتب حركات، فبعد كتابة الملف يُحقن في كل شريحة انتقالُ
 * تلاشٍ وجدولُ حركاتِ دخولٍ (<p:timing>) تبدأ وحدها مع ظهور الشريحة بتتابعٍ
 * محسوب — لا نقرات. كل عنصرٍ متحرك يُسمّى (objectName) عند إضافته، ويُربط اسمه
 * بمعرّفه في XML الشريحة.
 *
 * الخطوط: Alexandria للعناوين وIBM Plex Sans Arabic للنص (مجلد `fonts/`)، تُثبَّت
 * على الجهاز قبل فتح الملف. المتطلبات في PPTX_DEPS:
 * `npm i --no-save pptxgenjs sharp jszip react react-dom react-icons`، وGoogle Chrome
 * لرسم الخلفيات الداكنة.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { AI, CLOSING, COVER, EXECUTION, INTEGRATION, LAW, NUMBERS, PACKAGES, PILLARS, PLATFORM, PROBLEM, PRODUCT, ROLLOUT, SECURITY, SOLUTION } from "./pitch-content.mjs";

const OUT = dirname(fileURLToPath(import.meta.url));
const DEPS = process.env.PPTX_DEPS ?? OUT;
const req = createRequire(join(DEPS, "package.json"));
const PptxGenJS = req("pptxgenjs");
const sharp = req("sharp");
const JSZip = req("jszip");
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");
const Lu = req("react-icons/lu");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const ASSETS = join(DEPS, "pitch-assets");
mkdirSync(ASSETS, { recursive: true });

const C = {
  green: "00665E", forest: "337349", leaf: "6CB56E", deep: "06302C", ink: "111A1B",
  soft: "4A5655", muted: "7A8584", line: "E1E5E3", mist: "F4F5F4", mint: "E6F2EE", paper: "FBFBFA", white: "FFFFFF",
  fog: "C7D3D0", rose: "B5473F", blush: "FBEDEB",
};
const HEAD = "Alexandria";
const BODY = "IBM Plex Sans Arabic";

/* اللوحة 1600×900 بكسل = 13.333×7.5 بوصة. */
const W = 1600;
const H = 900;
const i = (px) => px / 120;
const pt = (px) => Math.round(px * 0.6 * 10) / 10;

/* ------------------------------------------------------------- الأصول */

const srcOf = (ref) => {
  const [kind, name] = ref.split(":");
  if (kind === "u") return join(OUT, "../user-manual/shots", `${name}.jpg`);
  if (kind === "l") return join(OUT, "../law-1448-report/shots", `${name}.jpg`);
  return join(OUT, "features-shots", `${name}.jpg`);
};

/** لقطة بزوايا مستديرة وحدٍّ شعري، مقصوصةٌ من أعلاها بنسبة الإطار (PNG شفاف الزوايا). */
async function framed(ref, w, h, { radius = 18, border = C.line, borderAlpha = 1, position = "top" } = {}) {
  const s = 2;
  const [ww, hh, rr] = [Math.round(w * s), Math.round(h * s), radius * s];
  const file = join(ASSETS, `${ref.replace(":", "-")}-${ww}x${hh}-${border}${borderAlpha}-${position}.png`);
  if (existsSync(file)) return file;
  const img = await sharp(srcOf(ref)).resize(ww, hh, { fit: "cover", position }).toBuffer();
  const mask = Buffer.from(`<svg width="${ww}" height="${hh}"><rect width="${ww}" height="${hh}" rx="${rr}" ry="${rr}" fill="#fff"/></svg>`);
  const stroke = Buffer.from(`<svg width="${ww}" height="${hh}"><rect x="1" y="1" width="${ww - 2}" height="${hh - 2}" rx="${rr}" ry="${rr}" fill="none" stroke="#${border}" stroke-opacity="${borderAlpha}" stroke-width="2"/></svg>`);
  await sharp(img).composite([{ input: mask, blend: "dest-in" }, { input: stroke }]).png().toFile(file);
  return file;
}

const MARK_SVG = (light) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 64 64" fill="none">
  <path d="M8 16 L24 32 L8 48" stroke="#${C.leaf}" stroke-width="9" stroke-linecap="square"/>
  <path d="M24 16 L40 32 L24 48" stroke="${light ? "#9BD39C" : `#${C.forest}`}" stroke-width="9" stroke-linecap="square"/>
  <path d="M40 16 L56 32 L40 48" stroke="${light ? "#FFFFFF" : `#${C.green}`}" stroke-width="9" stroke-linecap="square"/></svg>`;

async function svgPng(name, svg) {
  const file = join(ASSETS, `${name}.png`);
  if (!existsSync(file)) await sharp(Buffer.from(svg)).png().toFile(file);
  return file;
}

/** أيقونة Lucide بلونٍ معيّن، PNG بدقة 256. */
const icon = (name, color) => svgPng(`ic-${name}-${color}`, renderToStaticMarkup(React.createElement(Lu[name], { size: 256, color: `#${color}`, strokeWidth: 1.75 })));

/** خلفية داكنة بتدرّجٍ شعاعي (وعلامة باهتة إن طُلبت) — تُرسم بكروم. */
function darkBackground(name, ghostSide, glow = "85% 15%") {
  const file = join(ASSETS, `${name}.jpg`);
  if (existsSync(file)) return file;
  const ghost = ghostSide
    ? `<div style="position:absolute;${ghostSide}:-140px;bottom:-170px;width:620px;height:620px;opacity:.06">${MARK_SVG(true).replace('width="256" height="256"', 'width="620" height="620"')}</div>`
    : "";
  const html = join(ASSETS, `${name}.html`);
  writeFileSync(html, `<html><body style="margin:0"><div style="position:relative;width:1600px;height:900px;overflow:hidden;background:radial-gradient(1200px 760px at ${glow}, #0B5B53 0%, #${C.deep} 58%, #041F1C 100%)">${ghost}</div></body></html>`);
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

/* ------------------------------------------------------------- الحركة */

/**
 * حركات الدخول. كلها «مع السابق» بتأخيرٍ محسوب، فتبدأ مع ظهور الشريحة.
 * up = طفو من أسفل مع تلاشٍ، fade = تلاشٍ، zoom = تكبير خفيف مع تلاشٍ، wipe = مسحٌ باتجاه القراءة.
 */
function effectXml(a, spid, nid, ar) {
  const tgt = `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;
  const outer = nid();
  const kids = [];
  kids.push(`<p:set><p:cBhvr><p:cTn id="${nid()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${tgt}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`);
  const filter = (f, d) => kids.push(`<p:animEffect transition="in" filter="${f}"><p:cBhvr><p:cTn id="${nid()}" dur="${d}"/>${tgt}</p:cBhvr></p:animEffect>`);
  const prop = (attr, from, to, d) =>
    kids.push(`<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="${nid()}" dur="${d}" decel="100000" fill="hold"/>${tgt}<p:attrNameLst><p:attrName>${attr}</p:attrName></p:attrNameLst></p:cBhvr><p:tavLst><p:tav tm="0"><p:val><p:strVal val="${from}"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="${to}"/></p:val></p:tav></p:tavLst></p:anim>`);
  let preset;
  if (a.fx === "up") {
    preset = [42, 0];
    filter("fade", a.dur ?? 700);
    prop("ppt_x", "#ppt_x", "#ppt_x", a.dur ?? 700);
    prop("ppt_y", `#ppt_y+${a.dist ?? 0.05}`, "#ppt_y", a.dur ?? 700);
  } else if (a.fx === "zoom") {
    preset = [53, 16];
    prop("ppt_w", "#ppt_w*0.7", "#ppt_w", a.dur ?? 600);
    prop("ppt_h", "#ppt_h*0.7", "#ppt_h", a.dur ?? 600);
    filter("fade", a.dur ?? 600);
  } else if (a.fx === "wipe") {
    preset = ar ? [22, 2] : [22, 8];
    filter(ar ? "wipe(right)" : "wipe(left)", a.dur ?? 900);
  } else {
    preset = [10, 0];
    filter("fade", a.dur ?? 600);
  }
  return `<p:par><p:cTn id="${outer}" presetID="${preset[0]}" presetClass="entr" presetSubtype="${preset[1]}" fill="hold" grpId="0" nodeType="withEffect"><p:stCondLst><p:cond delay="${Math.round(a.delay)}"/></p:stCondLst><p:childTnLst>${kids.join("")}</p:childTnLst></p:cTn></p:par>`;
}

const TRANSITION = `<p:transition spd="slow"><p:fade/></p:transition>`;

/** يحقن الانتقال وجدول الحركات في كل شريحة من الملف المكتوب. */
async function animate(file, perSlide, ar) {
  const zip = await JSZip.loadAsync(readFileSync(file));
  for (const [k, list] of perSlide.entries()) {
    const path = `ppt/slides/slide${k + 1}.xml`;
    let xml = await zip.file(path).async("string");
    const ids = new Map();
    const shapes = new Set();
    for (const m of xml.matchAll(/<p:(nvSpPr|nvPicPr)><p:cNvPr id="(\d+)" name="([^"]+)"/g)) {
      ids.set(m[3], m[2]);
      if (m[1] === "nvSpPr") shapes.add(m[2]);
    }
    let timing = "";
    if (list.length) {
      let n = 4;
      const nid = () => ++n;
      const effects = list
        .slice()
        .sort((a, b) => a.delay - b.delay)
        .map((a) => {
          const spid = ids.get(a.name);
          if (!spid) throw new Error(`slide ${k + 1}: no shape named ${a.name}`);
          return effectXml(a, spid, nid, ar);
        })
        .join("");
      const bld = list.map((a) => ids.get(a.name)).filter((id) => shapes.has(id)).map((id) => `<p:bldP spid="${id}" grpId="0" animBg="1"/>`).join("");
      timing =
        `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>` +
        `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>` +
        `<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>` +
        `<p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${effects}</p:childTnLst></p:cTn></p:par>` +
        `</p:childTnLst></p:cTn></p:par>` +
        `</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst><p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>` +
        `</p:childTnLst></p:cTn></p:par></p:tnLst>${bld ? `<p:bldLst>${bld}</p:bldLst>` : ""}</p:timing>`;
    }
    const inject = TRANSITION + timing;
    xml = xml.includes("</p:clrMapOvr>") ? xml.replace("</p:clrMapOvr>", `</p:clrMapOvr>${inject}`) : xml.replace("</p:sld>", `${inject}</p:sld>`);
    zip.file(path, xml);
  }
  writeFileSync(file, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

/* ------------------------------------------------------------- البناء */

async function build(loc) {
  const ar = loc === "ar";
  const pres = new PptxGenJS();
  pres.layout = "LAYOUT_WIDE";
  pres.rtlMode = ar;
  pres.theme = { headFontFace: HEAD, bodyFontFace: BODY };
  pres.title = ar ? "تنفيذ — العرض التقديمي" : "Tanfeeth — Pitch deck";
  pres.author = "Tanfeeth";

  /** يعكس الموضع الأفقي في العربي: «البداية» يمين. */
  const X = (x, w) => (ar ? W - x - w : x);
  const align = ar ? "right" : "left";
  const T = (extra = {}) => ({ isTextBox: true, margin: 0, align, rtlMode: ar, lang: ar ? "ar-SA" : "en-US", fontFace: BODY, valign: "top", ...extra });

  const mark = await svgPng("mark", MARK_SVG(false));
  const markLight = await svgPng("mark-light", MARK_SVG(true));
  const check = await svgPng("check", `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="11" fill="#${C.mint}"/><path d="M7 12.5l3.2 3.2L17 9" stroke="#${C.green}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  const checkDark = await svgPng("check-dark", `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="11" fill="#${C.leaf}" fill-opacity=".22"/><path d="M7 12.5l3.2 3.2L17 9" stroke="#${C.leaf}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);

  const numPos = (color) => ({ x: i(ar ? 70 : W - 70 - 60), y: i(840), w: i(60), h: i(24), fontFace: BODY, fontSize: pt(16), color, align: ar ? "left" : "right" });
  pres.defineSlideMaster({ title: "LIGHT", background: { color: C.paper }, slideNumber: numPos(C.muted) });
  pres.defineSlideMaster({ title: "DARK", background: { path: darkBackground(`pbg-dark-${loc}`, ar ? "left" : "right", ar ? "15% 15%" : "85% 15%") }, slideNumber: numPos("8FA6A2") });
  pres.defineSlideMaster({ title: "COVER", background: { path: darkBackground(`pbg-cover-${loc}`, null, ar ? "25% 40%" : "75% 40%") } });

  /* كل شريحة تحمل قائمة حركاتها؛ an() يسمّي العنصر ويسجّل حركته. */
  const anims = [];
  let cur = null;
  let oid = 0;
  const an = (opts, fx, delay = 0, extra = {}) => {
    const name = `tf${++oid}`;
    cur.push({ name, fx, delay, ...extra });
    return { ...opts, objectName: name };
  };
  const slide = (master, notes) => {
    const s = pres.addSlide({ masterName: master });
    cur = [];
    anims.push(cur);
    if (notes) s.addNotes(notes);
    return s;
  };

  /** العلامة واسم المنتج أعلى البداية. */
  const brand = (s, dark = false) => {
    const product = ar ? "تنفيذ" : "Tanfeeth";
    const pw = textW(product, 20, true) + 8;
    s.addImage({ path: dark ? markLight : mark, x: i(X(80, 28)), y: i(40), w: i(28), h: i(28) });
    s.addText(product, T({ x: i(X(80 + 28 + 10, pw)), y: i(38), w: i(pw), h: i(32), fontFace: HEAD, bold: true, fontSize: pt(20), color: dark ? C.white : C.green, valign: "middle" }));
  };

  /** قرصٌ صغير فوق العنوان. */
  const kicker = (s, text, x, y, dark, d = 0) => {
    const w = textW(text, 19, true) + 40;
    s.addText(text, an(T({ shape: pres.ShapeType.roundRect, rectRadius: i(18), x: i(X(x, w)), y: i(y), w: i(w), h: i(36), fontSize: pt(19), bold: true, color: dark ? C.leaf : C.green, fill: dark ? { color: C.leaf, transparency: 84 } : { color: C.mint }, align: "center", valign: "middle" }), "fade", d));
    return 36 + 18;
  };

  /** قرصٌ ثمّ عنوان في عرضٍ معيّن؛ يعيد y بعد العنوان. */
  const head = (s, { kick, title }, x, y, w, { dark = false, size = 60, d = 0 } = {}) => {
    let yy = y;
    if (kick) yy += kicker(s, kick, x, yy, dark, d);
    const th = size * 1.32 * lines(title, size, w, true);
    s.addText(title, an(T({ x: i(X(x, w)), y: i(yy), w: i(w), h: i(th), fontFace: HEAD, bold: true, fontSize: pt(size), color: dark ? C.white : C.ink, lineSpacingMultiple: 1.02 }), "up", d + 150));
    return yy + th;
  };

  /** صورةٌ بإطارها وظلّ PowerPoint تحتها. */
  const shot = async (s, ref, x, y, w, h, { dark = false, d = 300, position } = {}) => {
    const sh = { type: "outer", color: dark ? "000000" : C.deep, opacity: dark ? 0.45 : 0.24, blur: 30, offset: 18, angle: 90 };
    s.addShape(pres.ShapeType.roundRect, an({ x: i(X(x, w)), y: i(y), w: i(w), h: i(h), rectRadius: i(18), fill: { color: C.white }, line: { color: C.line, width: 0.75 }, shadow: sh }, "up", d, { dur: 1000, dist: 0.04 }));
    const img = await framed(ref, w, h, dark ? { border: "FFFFFF", borderAlpha: 0.15, position } : { position });
    s.addImage(an({ path: img, x: i(X(x, w)), y: i(y), w: i(w), h: i(h) }, "up", d, { dur: 1000, dist: 0.04 }));
  };

  /** أيقونة داخل دائرة. */
  const badge = async (s, name, x, y, size, d, { dark = false, fx = "zoom" } = {}) => {
    s.addShape(pres.ShapeType.ellipse, an({ x: i(X(x, size)), y: i(y), w: i(size), h: i(size), fill: dark ? { color: C.leaf, transparency: 80 } : { color: C.mint }, line: { type: "none" } }, fx, d));
    const ic = Math.round(size * 0.5);
    s.addImage(an({ path: await icon(name, dark ? C.leaf : C.green), x: i(X(x + (size - ic) / 2, ic)), y: i(y + (size - ic) / 2), w: i(ic), h: i(ic) }, fx, d));
  };

  /** أقراصٌ تلتفّ في سطورٍ داخل عرضٍ معيّن. */
  const chips = (s, items, x, y, maxW, { size = 20, dark = false, gap = 12, hgt = 46, d = 0, step = 70, muted = false } = {}) => {
    let cx = 0;
    let cy = y;
    for (const [k, item] of items.entries()) {
      const w = textW(item, size, true) + 44;
      if (cx > 0 && cx + w > maxW) {
        cx = 0;
        cy += hgt + gap;
      }
      const look = dark
        ? { color: C.white, fill: { color: C.white, transparency: 90 }, line: { color: C.white, transparency: 78, width: 0.75 } }
        : muted
          ? { color: C.muted, fill: { color: C.mist }, line: { color: C.line, width: 0.75, dashType: "dash" } }
          : { color: C.soft, fill: { color: C.white }, line: { color: C.line, width: 0.75 } };
      s.addText(item, an(T({ shape: pres.ShapeType.roundRect, rectRadius: i(hgt / 2), x: i(X(x + cx, w)), y: i(cy), w: i(w), h: i(hgt), fontSize: pt(size), bold: true, align: "center", valign: "middle", ...look }), "zoom", d + k * step, { dur: 450 }));
      cx += w + gap;
    }
    return cy + hgt;
  };

  /* ================================================ 1. الغلاف */
  {
    const c = COVER[loc];
    const s = slide("COVER", c.notes);
    const sw = 1040;
    const sh = 650;
    const img = await framed(COVER.shot, sw, sh, { border: "FFFFFF", borderAlpha: 0.18 });
    const sx = ar ? -110 : W - sw + 110;
    s.addShape(pres.ShapeType.roundRect, an({ x: i(sx), y: i(150), w: i(sw), h: i(sh), rectRadius: i(18), fill: { color: C.deep }, line: { type: "none" }, shadow: { type: "outer", color: "000000", opacity: 0.5, blur: 40, offset: 24, angle: 90 } }, "up", 500, { dur: 1400, dist: 0.08 }));
    s.addImage(an({ path: img, x: i(sx), y: i(150), w: i(sw), h: i(sh) }, "up", 500, { dur: 1400, dist: 0.08 }));
    const x0 = 90;
    const tw = 560;
    s.addImage(an({ path: markLight, x: i(X(x0, 56)), y: i(232), w: i(56), h: i(56) }, "zoom", 0, { dur: 700 }));
    s.addText(c.eyebrow, an(T({ x: i(X(x0, tw)), y: i(310), w: i(tw), h: i(34), fontSize: pt(21), bold: true, color: C.leaf }), "fade", 250));
    s.addText(c.title, an(T({ x: i(X(x0, tw)), y: i(352), w: i(tw), h: i(160), fontFace: HEAD, bold: true, fontSize: pt(ar ? 132 : 104), color: C.white, valign: "middle" }), "up", 350, { dur: 900, dist: 0.06 }));
    const hh = 34 * 1.4 * lines(c.headline, 34, 520, true);
    s.addText(c.headline, an(T({ x: i(X(x0, 520)), y: i(530), w: i(520), h: i(hh), fontSize: pt(34), bold: true, color: C.fog, lineSpacingMultiple: 1.15 }), "up", 800, { dur: 800 }));
  }

  /* ================================================ 2. المشكلة */
  {
    const c = PROBLEM[loc];
    const s = slide("LIGHT", c.notes);
    brand(s);
    const y = head(s, { kick: c.kicker, title: c.title }, 80, 110, 1440) + 40;
    const cw = 760;
    let yy = y;
    for (const [k, [h3, p]] of c.pains.entries()) {
      const d = 500 + k * 220;
      s.addText(String(k + 1).padStart(2, "0"), an(T({ shape: pres.ShapeType.ellipse, x: i(X(80, 56)), y: i(yy), w: i(56), h: i(56), fill: { color: C.blush }, color: C.rose, fontFace: HEAD, bold: true, fontSize: pt(21), align: "center", valign: "middle", rtlMode: false }), "zoom", d));
      s.addText(h3, an(T({ x: i(X(160, cw - 80)), y: i(yy - 2), w: i(cw - 80), h: i(40), fontFace: HEAD, bold: true, fontSize: pt(28), color: C.ink }), "up", d + 60));
      const ph = 23 * 1.45 * lines(p, 23, cw - 80);
      s.addText(p, an(T({ x: i(X(160, cw - 80)), y: i(yy + 42), w: i(cw - 80), h: i(ph), fontSize: pt(23), color: C.soft, lineSpacingMultiple: 1.2 }), "up", d + 120));
      yy += 42 + ph + 30;
    }
    // الأدوات المبعثرة: بطاقاتٌ متفرقة تظهر واحدةً بعد الأخرى.
    const toolIcons = ["LuLandmark", "LuMail", "LuFileSpreadsheet", "LuFileText", "LuMessageCircle", "LuFolderOpen"];
    const spots = [[930, y + 6], [1236, y + 66], [990, y + 150], [1270, y + 228], [950, y + 316], [1222, y + 392]];
    for (const [k, name] of c.tools.entries()) {
      const [tx, ty] = spots[k];
      const tw = 250;
      const d = 300 + k * 130;
      s.addShape(pres.ShapeType.roundRect, an({ x: i(X(tx, tw)), y: i(ty), w: i(tw), h: i(78), rectRadius: i(16), fill: { color: C.white }, line: { color: C.line, width: 0.75 }, shadow: { type: "outer", color: C.deep, opacity: 0.12, blur: 18, offset: 8, angle: 90 } }, "zoom", d));
      s.addImage(an({ path: await icon(toolIcons[k], C.muted), x: i(X(tx + 22, 34)), y: i(ty + 22), w: i(34), h: i(34) }, "zoom", d));
      s.addText(name, an(T({ x: i(X(tx + 70, tw - 86)), y: i(ty + 18), w: i(tw - 86), h: i(42), fontSize: pt(23), bold: true, color: C.soft, valign: "middle" }), "zoom", d));
    }
  }

  /* ================================================ 3. الحل: المسار */
  {
    const c = SOLUTION[loc];
    const s = slide("DARK", c.notes);
    brand(s, true);
    let y = head(s, { kick: c.kicker, title: c.title }, 80, 110, 1440, { dark: true });
    const lh = 25 * 1.5 * lines(c.lead, 25, 1180);
    s.addText(c.lead, an(T({ x: i(X(80, 1180)), y: i(y + 10), w: i(1180), h: i(lh), fontSize: pt(25), color: C.fog, lineSpacingMultiple: 1.25 }), "up", 350));
    y += 10 + lh;
    const n = c.stages.length;
    const x0 = 140;
    const x1 = 1460;
    const step = (x1 - x0) / (n - 1);
    const ly = Math.max(y + 175, 590);
    s.addShape(pres.ShapeType.line, an({ x: i(x0), y: i(ly), w: i(x1 - x0), h: 0, line: { color: C.leaf, width: 2.5, transparency: 30 } }, "wipe", 800, { dur: 2000 }));
    for (let k = 0; k < n; k += 1) {
      const cx = X(x0 + k * step, 0);
      const end = k === 0 || k === n - 1;
      const r = end ? 30 : 23;
      const d = 900 + k * 150;
      s.addText(end ? "" : String(k), an(T({ shape: pres.ShapeType.ellipse, x: i(cx - r), y: i(ly - r), w: i(2 * r), h: i(2 * r), fill: { color: end ? C.leaf : C.green }, line: { color: end ? C.leaf : "9BD39C", width: 1.25 }, color: C.white, fontFace: HEAD, bold: true, fontSize: pt(19), align: "center", valign: "middle", rtlMode: false }), "zoom", d, { dur: 450 }));
      const above = k % 2 === 0;
      const bw = 230;
      const bh = 96;
      s.addText(c.stages[k], an(T({ x: i(cx - bw / 2), y: i(above ? ly - r - 14 - bh : ly + r + 14), w: i(bw), h: i(bh), fontSize: pt(end ? 21 : 19), bold: true, color: end ? C.leaf : C.white, align: "center", valign: above ? "bottom" : "top", lineSpacingMultiple: 1.05 }), "fade", d + 80));
    }
  }

  /* ================================================ 4. تجربة العمل */
  {
    const c = PRODUCT[loc];
    const s = slide("LIGHT", c.notes);
    brand(s);
    const cw = 520;
    const th = 54 * 1.32 * lines(c.title, 54, cw, true);
    const total = 54 + th + 30 + c.points.length * 92;
    let y = Math.max(120, 470 - total / 2);
    y = head(s, { kick: c.kicker, title: c.title }, 80, y, cw, { size: 54 }) + 30;
    for (const [k, p] of c.points.entries()) {
      const d = 700 + k * 200;
      s.addImage(an({ path: check, x: i(X(80, 32)), y: i(y + 2), w: i(32), h: i(32) }, "zoom", d));
      const ph = 24 * 1.45 * lines(p, 24, cw - 50);
      s.addText(p, an(T({ x: i(X(130, cw - 50)), y: i(y), w: i(cw - 50), h: i(ph), fontSize: pt(24), color: C.ink, lineSpacingMultiple: 1.2 }), "up", d));
      y += Math.max(ph, 36) + 26;
    }
    const vw = 880;
    const vh = 560;
    await shot(s, PRODUCT.shot, 660, 470 - vh / 2 + 10, vw, vh, { d: 250 });
  }

  /* ================================================ 5. المبادئ */
  {
    const c = PILLARS[loc];
    const s = slide("LIGHT", c.notes);
    brand(s);
    const y = head(s, { kick: c.kicker, title: c.title }, 80, 110, 1440) + 40;
    const cw = 708;
    const ch = 250;
    for (const [k, [h3, p]] of c.cards.entries()) {
      const x = 80 + (k % 2) * (cw + 24);
      const yy = y + Math.floor(k / 2) * (ch + 24);
      const d = 400 + k * 200;
      s.addShape(pres.ShapeType.roundRect, an({ x: i(X(x, cw)), y: i(yy), w: i(cw), h: i(ch), rectRadius: i(22), fill: { color: C.white }, line: { color: C.line, width: 0.75 } }, "up", d));
      await badge(s, PILLARS.icons[k], x + 36, yy + 36, 68, d + 100);
      const tx = x + 36 + 68 + 24;
      const tw = cw - (tx - x) - 36;
      const hh = 28 * 1.3 * lines(h3, 28, tw, true);
      s.addText(h3, an(T({ x: i(X(tx, tw)), y: i(yy + 34), w: i(tw), h: i(hh), fontFace: HEAD, bold: true, fontSize: pt(28), color: C.ink }), "up", d + 100));
      s.addText(p, an(T({ x: i(X(tx, tw)), y: i(yy + 34 + hh + 10), w: i(tw), h: i(ch - hh - 64), fontSize: pt(23), color: C.soft, lineSpacingMultiple: 1.2 }), "up", d + 160));
    }
  }

  /* ================================================ 6. الذكاء */
  {
    const c = AI[loc];
    const s = slide("DARK", c.notes);
    brand(s, true);
    const cw = 700;
    let y = head(s, { kick: c.kicker, title: c.title }, 80, 120, cw, { dark: true, size: 58 }) + 40;
    const gap = 112;
    s.addShape(pres.ShapeType.line, an({ x: i(X(80 + 30, 0)), y: i(y + 60), w: 0, h: i(gap * (c.steps.length - 1) - 60), line: { color: C.leaf, width: 2, transparency: 45, dashType: "dash" } }, "fade", 1300));
    for (const [k, [h3, p]] of c.steps.entries()) {
      const d = 600 + k * 350;
      const yy = y + k * gap;
      s.addText(String(k + 1), an(T({ shape: pres.ShapeType.ellipse, x: i(X(80, 60)), y: i(yy), w: i(60), h: i(60), fill: { color: k === 2 ? C.leaf : C.green }, line: { color: "9BD39C", width: 1.25 }, color: C.white, fontFace: HEAD, bold: true, fontSize: pt(24), align: "center", valign: "middle", rtlMode: false }), "zoom", d));
      s.addText(h3, an(T({ x: i(X(166, cw - 86)), y: i(yy - 2), w: i(cw - 86), h: i(40), fontFace: HEAD, bold: true, fontSize: pt(29), color: k === 2 ? C.leaf : C.white }), "up", d + 60));
      s.addText(p, an(T({ x: i(X(166, cw - 86)), y: i(yy + 40), w: i(cw - 86), h: i(36), fontSize: pt(23), color: C.fog }), "up", d + 120));
    }
    y += gap * c.steps.length + 6;
    chips(s, c.chips, 80, y, cw, { dark: true, size: 19, hgt: 44, d: 1700, step: 90 });
    await shot(s, AI.shot, 850, 150, 680, 640, { dark: true, d: 300 });
  }

  /* ================================================ 7. التكامل */
  {
    const c = INTEGRATION[loc];
    const g = PLATFORM.integrations[loc];
    const s = slide("LIGHT", c.notes);
    brand(s);
    const y = head(s, { kick: c.kicker, title: c.title }, 80, 110, 1440) + 40;
    const sw = 700;
    const sh = 520;
    await shot(s, INTEGRATION.shot, 80, y, sw, sh, { d: 250 });
    const rx = 80 + sw + 60;
    const rw = 1520 - rx;
    s.addText(g.liveLabel, an(T({ x: i(X(rx, rw)), y: i(y), w: i(rw), h: i(32), fontSize: pt(21), bold: true, color: C.green }), "fade", 500));
    let yy = y + 48;
    for (const [k, [h3, p]] of g.live.entries()) {
      const d = 650 + k * 180;
      s.addImage(an({ path: check, x: i(X(rx, 30)), y: i(yy + 2), w: i(30), h: i(30) }, "zoom", d));
      s.addText(h3, an(T({ x: i(X(rx + 46, rw - 46)), y: i(yy), w: i(rw - 46), h: i(34), fontFace: HEAD, bold: true, fontSize: pt(24), color: C.ink }), "up", d));
      const ph = 19 * 1.4 * lines(p, 19, rw - 46);
      s.addText(p, an(T({ x: i(X(rx + 46, rw - 46)), y: i(yy + 36), w: i(rw - 46), h: i(ph), fontSize: pt(19), color: C.soft, lineSpacingMultiple: 1.1 }), "up", d + 60));
      yy += 36 + ph + 12;
    }
    yy += 8;
    s.addText(g.nextLabel, an(T({ x: i(X(rx, rw)), y: i(yy), w: i(rw), h: i(30), fontSize: pt(20), bold: true, color: C.muted }), "fade", 1500));
    chips(s, g.next, rx, yy + 42, rw, { size: 18, hgt: 40, gap: 10, d: 1600, step: 80, muted: true });
  }

  /* ================================================ 8. نظام 1448 */
  {
    const c = LAW[loc];
    const s = slide("DARK", c.notes);
    brand(s, true);
    const cw = 700;
    let y = head(s, { kick: c.kicker, title: c.title }, 80, 120, cw, { dark: true, size: 56 }) + 34;
    const sw = (cw - 24) / 2;
    for (const [k, [num, label]] of c.stats.entries()) {
      const x = 80 + k * (sw + 24);
      const d = 600 + k * 250;
      s.addShape(pres.ShapeType.roundRect, an({ x: i(X(x, sw)), y: i(y), w: i(sw), h: i(176), rectRadius: i(20), fill: { color: C.white, transparency: 92 }, line: { color: C.white, transparency: 80, width: 0.75 } }, "zoom", d));
      s.addText(num, an(T({ x: i(X(x + 28, sw - 56)), y: i(y + 18), w: i(sw - 56), h: i(90), fontFace: HEAD, bold: true, fontSize: pt(80), color: C.leaf, valign: "middle", rtlMode: false }), "zoom", d + 100));
      s.addText(label, an(T({ x: i(X(x + 28, sw - 56)), y: i(y + 110), w: i(sw - 56), h: i(56), fontSize: pt(20), color: C.fog, lineSpacingMultiple: 1.1 }), "fade", d + 200));
    }
    y += 176 + 36;
    for (const [k, p] of c.points.entries()) {
      const d = 1300 + k * 200;
      s.addImage(an({ path: checkDark, x: i(X(80, 30)), y: i(y + 2), w: i(30), h: i(30) }, "zoom", d));
      const ph = 22 * 1.4 * lines(p, 22, cw - 46);
      s.addText(p, an(T({ x: i(X(126, cw - 46)), y: i(y), w: i(cw - 46), h: i(ph), fontSize: pt(22), color: C.white, lineSpacingMultiple: 1.15 }), "up", d));
      y += Math.max(ph, 34) + 16;
    }
    await shot(s, LAW.shot, 850, 150, 680, 640, { dark: true, d: 300, position: ar ? "right top" : "left top" });
  }

  /* ================================================ 9. تنفيذ العقود */
  {
    const c = EXECUTION[loc];
    const s = slide("LIGHT", c.notes);
    brand(s);
    const cw = 640;
    let y = head(s, { kick: c.kicker, title: c.title }, 80, 130, cw, { size: 56 }) + 40;
    const colW = (cw - 24) / 2;
    for (const [k, label] of c.items.entries()) {
      const x = 80 + (k % 2) * (colW + 24);
      const yy = y + Math.floor(k / 2) * 112;
      const d = 500 + k * 140;
      s.addShape(pres.ShapeType.roundRect, an({ x: i(X(x, colW)), y: i(yy), w: i(colW), h: i(96), rectRadius: i(16), fill: { color: C.white }, line: { color: C.line, width: 0.75 } }, "up", d));
      await badge(s, EXECUTION.icons[k], x + 18, yy + 20, 56, d);
      s.addText(label, an(T({ x: i(X(x + 90, colW - 106)), y: i(yy + 10), w: i(colW - 106), h: i(76), fontSize: pt(21), bold: true, color: C.ink, valign: "middle", lineSpacingMultiple: 1.05 }), "up", d));
    }
    await shot(s, EXECUTION.shot, 790, 140, 730, 660, { d: 250 });
  }

  /* ================================================ 10. الأرقام */
  {
    const c = NUMBERS[loc];
    const s = slide("DARK", c.notes);
    brand(s, true);
    const y = head(s, { title: c.title }, 80, 130, 1440, { dark: true }) + 50;
    const cw = (1440 - 2 * 26) / 3;
    const ch = 250;
    for (const [k, [num, d0]] of c.items.entries()) {
      const x = 80 + (k % 3) * (cw + 26);
      const yy = y + Math.floor(k / 3) * (ch + 26);
      const d = 400 + k * 180;
      s.addShape(pres.ShapeType.roundRect, an({ x: i(X(x, cw)), y: i(yy), w: i(cw), h: i(ch), rectRadius: i(22), fill: { color: C.white, transparency: 92 }, line: { color: C.white, transparency: 80, width: 0.75 } }, "up", d));
      s.addText(num, an(T({ x: i(X(x + 40, cw - 80)), y: i(yy + 30), w: i(cw - 80), h: i(110), fontFace: HEAD, bold: true, fontSize: pt(92), color: C.leaf, valign: "middle", rtlMode: false, align }), "zoom", d + 120, { dur: 700 }));
      s.addText(d0, an(T({ x: i(X(x + 40, cw - 80)), y: i(yy + 150), w: i(cw - 80), h: i(80), fontSize: pt(22), color: C.fog, lineSpacingMultiple: 1.2 }), "fade", d + 250));
    }
  }

  /* ================================================ 11. الأمان */
  {
    const c = SECURITY[loc];
    const s = slide("LIGHT", c.notes);
    brand(s);
    const y = head(s, { kick: c.kicker, title: c.title }, 80, 110, 1440) + 40;
    const cw = (1440 - 2 * 24) / 3;
    const ch = 262;
    for (const [k, [h3, p]] of c.cards.entries()) {
      const x = 80 + (k % 3) * (cw + 24);
      const yy = y + Math.floor(k / 3) * (ch + 20);
      const d = 400 + k * 150;
      s.addShape(pres.ShapeType.roundRect, an({ x: i(X(x, cw)), y: i(yy), w: i(cw), h: i(ch), rectRadius: i(22), fill: { color: C.white }, line: { color: C.line, width: 0.75 } }, "up", d));
      await badge(s, SECURITY.icons[k], x + 32, yy + 28, 56, d + 80);
      const hh = 25 * 1.3 * lines(h3, 25, cw - 64, true);
      s.addText(h3, an(T({ x: i(X(x + 32, cw - 64)), y: i(yy + 100), w: i(cw - 64), h: i(hh), fontFace: HEAD, bold: true, fontSize: pt(25), color: C.ink }), "up", d + 80));
      s.addText(p, an(T({ x: i(X(x + 32, cw - 64)), y: i(yy + 100 + hh + 8), w: i(cw - 64), h: i(ch - 100 - hh - 20), fontSize: pt(20), color: C.soft, lineSpacingMultiple: 1.15 }), "up", d + 140));
    }
  }

  /* ================================================ 12. الباقات */
  {
    const c = PACKAGES[loc];
    const s = slide("LIGHT", c.notes);
    brand(s);
    const y = head(s, { kick: c.kicker, title: c.title }, 80, 110, 1440) + 56;
    const cw = (1440 - 2 * 30) / 3;
    const ch = 430;
    for (const [k, plan] of PACKAGES.plans.entries()) {
      const p = plan[loc];
      const hot = plan.key === PACKAGES.featured;
      const x = 80 + k * (cw + 30);
      const yy = hot ? y - 16 : y;
      const hgt = hot ? ch + 32 : ch;
      const d = 400 + k * 220;
      s.addShape(pres.ShapeType.roundRect, an({ x: i(X(x, cw)), y: i(yy), w: i(cw), h: i(hgt), rectRadius: i(24), fill: { color: hot ? C.deep : C.white }, line: hot ? { type: "none" } : { color: C.line, width: 0.75 }, shadow: hot ? { type: "outer", color: C.deep, opacity: 0.3, blur: 30, offset: 16, angle: 90 } : undefined }, "up", d));
      let ty = yy + 40;
      if (hot) {
        const bw = textW(c.badge, 17, true) + 34;
        s.addText(c.badge, an(T({ shape: pres.ShapeType.roundRect, rectRadius: i(16), x: i(X(x + 40, bw)), y: i(ty), w: i(bw), h: i(32), fontSize: pt(17), bold: true, color: C.deep, fill: { color: C.leaf }, align: "center", valign: "middle" }), "zoom", d + 300));
      }
      ty += 52;
      s.addText(p.name, an(T({ x: i(X(x + 40, cw - 80)), y: i(ty), w: i(cw - 80), h: i(50), fontFace: HEAD, bold: true, fontSize: pt(36), color: hot ? C.white : C.ink }), "up", d + 100));
      s.addText(p.tag, an(T({ x: i(X(x + 40, cw - 80)), y: i(ty + 56), w: i(cw - 80), h: i(32), fontSize: pt(21), bold: true, color: hot ? C.leaf : C.green }), "up", d + 140));
      s.addText(p.body, an(T({ x: i(X(x + 40, cw - 80)), y: i(ty + 112), w: i(cw - 80), h: i(hgt - (ty - yy) - 140), fontSize: pt(20), color: hot ? C.fog : C.soft, lineSpacingMultiple: 1.25 }), "up", d + 200));
    }
    s.addText(c.foot, an(T({ x: i(X(80, 1440)), y: i(y + ch + 34), w: i(1440), h: i(30), fontSize: pt(18), color: C.muted }), "fade", 1300));
  }

  /* ================================================ 13. الإطلاق */
  {
    const c = ROLLOUT[loc];
    const s = slide("LIGHT", c.notes);
    brand(s);
    const top = head(s, { kick: c.kicker, title: c.title }, 80, 110, 1440);
    const y = Math.max(top + 90, (top + 830) / 2 - 150);
    const n = c.steps.length;
    const colW = (1440 - (n - 1) * 40) / n;
    const r = 38;
    const cy = y + r;
    s.addShape(pres.ShapeType.line, an({ x: i(X(80 + r, 1440 - colW)), y: i(cy), w: i(1440 - colW), h: 0, line: { color: C.green, width: 2, transparency: 40 } }, "wipe", 500, { dur: 1800 }));
    for (const [k, [h3, p]] of c.steps.entries()) {
      const x = 80 + k * (colW + 40);
      const d = 600 + k * 400;
      s.addText(String(k + 1), an(T({ shape: pres.ShapeType.ellipse, x: i(X(x, 2 * r)), y: i(y), w: i(2 * r), h: i(2 * r), fill: { color: k === n - 1 ? C.leaf : C.green }, line: { color: C.paper, width: 6 }, color: C.white, fontFace: HEAD, bold: true, fontSize: pt(30), align: "center", valign: "middle", rtlMode: false }), "zoom", d));
      s.addText(h3, an(T({ x: i(X(x, colW)), y: i(y + 2 * r + 30), w: i(colW), h: i(44), fontFace: HEAD, bold: true, fontSize: pt(29), color: C.ink }), "up", d + 100));
      s.addText(p, an(T({ x: i(X(x, colW - 10)), y: i(y + 2 * r + 84), w: i(colW - 10), h: i(120), fontSize: pt(22), color: C.soft, lineSpacingMultiple: 1.25 }), "up", d + 180));
    }
  }

  /* ================================================ 14. الختام */
  {
    const c = CLOSING[loc];
    const s = slide("COVER", c.body);
    const cTxt = (text, y, h, opts, fx, d) => s.addText(text, an(T({ x: i(160), y: i(y), w: i(1280), h: i(h), align: "center", ...opts }), fx, d));
    s.addImage(an({ path: markLight, x: i(W / 2 - 48), y: i(170), w: i(96), h: i(96) }, "zoom", 0, { dur: 800 }));
    cTxt(c.title, 278, 140, { fontFace: HEAD, bold: true, fontSize: pt(ar ? 120 : 100), color: C.white, valign: "middle" }, "up", 250);
    cTxt(c.line, 432, 56, { fontSize: pt(36), bold: true, color: C.leaf, valign: "middle" }, "up", 550);
    cTxt(c.body, 506, 76, { fontSize: pt(25), color: C.fog, lineSpacingMultiple: 1.2 }, "fade", 850);
    const cw = textW(c.cta, 24, true) + 80;
    s.addText(c.cta, an(T({ shape: pres.ShapeType.roundRect, rectRadius: i(32), x: i(W / 2 - cw / 2), y: i(626), w: i(cw), h: i(64), fontSize: pt(24), bold: true, color: C.deep, fill: { color: C.leaf }, align: "center", valign: "middle" }), "zoom", 1200, { dur: 600 }));
  }

  const file = join(OUT, `tanfeeth-pitch-${loc}.pptx`);
  await pres.writeFile({ fileName: file });
  await animate(file, anims, ar);
  console.log(`${loc}: ${pres.slides.length} slides, ${anims.flat().length} animations → ${file}`);
}

const only = process.argv[2];
for (const loc of ["ar", "en"].filter((l) => !only || l === only)) await build(loc);
