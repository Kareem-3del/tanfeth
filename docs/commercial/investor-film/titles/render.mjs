import puppeteer from "/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js";
import { readFileSync } from "node:fs";
const W = "/Users/kareem.adel.zayed/tanfeth/docs/commercial/investor-film/titles";
const F = "/Users/kareem.adel.zayed/tanfeth/docs/commercial/fonts";
const logo = `<img src="data:image/png;base64,${readFileSync("/Users/kareem.adel.zayed/tanfeth/docs/commercial/email-signature/tanfeeth-logo.png").toString("base64")}">`;
const b64 = (p) => readFileSync(p).toString("base64");
const css = `
@font-face{font-family:Alex;font-weight:400;src:url(data:font/ttf;base64,${b64(F + "/Alexandria-Regular.ttf")})}
@font-face{font-family:Alex;font-weight:700;src:url(data:font/ttf;base64,${b64(F + "/Alexandria-Bold.ttf")})}
@font-face{font-family:Alex;font-weight:800;src:url(data:font/ttf;base64,${b64(F + "/Alexandria-ExtraBold.ttf")})}
*{margin:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;background:transparent;font-family:Alex;direction:rtl;color:#fff}
.lower{position:absolute;inset-inline-start:110px;bottom:120px;display:flex;align-items:stretch;gap:26px}
.bar{width:8px;border-radius:4px;background:#2fd49a}
.kicker{font-size:26px;font-weight:400;color:#d9c08a;letter-spacing:0;margin-bottom:10px}
.line{font-size:62px;font-weight:800;line-height:1.25;text-shadow:0 4px 28px rgba(0,0,0,.75),0 1px 3px rgba(0,0,0,.8)}
.shade{position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.62) 0%,rgba(0,0,0,.18) 34%,rgba(0,0,0,0) 55%)}
.end{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 42%,#ffffff 0%,#f4f1e8 60%,#e6e0d0 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:44px}
.end img{width:760px;height:auto}
.tag{font-size:54px;font-weight:700;color:#02594d}
.sub{font-size:30px;font-weight:400;color:#5c6b64}
`;
const titles = [
  ["البداية", "كل مشروع يبدأ بمنافسة"],
  ["الواقع", "طريق طويل… وأوراق لا تنتهي"],
  ["الثمن", "تأخير، أخطاء، وقرارات بلا صورة كاملة"],
  ["تنفيذ", "منصة واحدة… من الطلب حتى إغلاق العقد"],
  ["الذكاء", "ذكاء اصطناعي يعمل… والقرار بيد الإنسان"],
  ["الحوكمة", "التزام نظامي، توثيق كامل، ورؤية لحظية"],
  ["النتيجة", "طرح أسرع، إنفاق أكفأ، ثقة أعلى"],
];
const browser = await puppeteer.launch({ headless: true, executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
const shot = async (body, out) => {
  await page.setContent(`<html><head><style>${css}</style></head><body>${body}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${W}/${out}`, omitBackground: true });
};
for (let i = 0; i < titles.length; i++) {
  await shot(`<div class="shade"></div><div class="lower"><div class="bar"></div><div><div class="kicker">${titles[i][0]}</div><div class="line">${titles[i][1]}</div></div></div>`, `t${i + 1}.png`);
}
await shot(`<div class="end">${logo}<div class="tag">من الطلب إلى الإنجاز</div><div class="sub">منصة المنافسات والمشتريات الحكومية</div></div>`, "end.png");
await browser.close();
