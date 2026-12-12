// لقطات تقرير «إدارتي» من demo.tanfeeth.io — كل لقطة بحساب مديرها.
// التشغيل: node capture.cjs [name,name…]
const puppeteer = require('/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer-core');
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const BASE = 'https://demo.tanfeeth.io';
const OUT = __dirname + '/shots/';
const DEMO = 'Demo@2026x';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const JOBS = [
  { name: 'cdm-top', email: 'admin@example.com', pass: 'secret', path: '/portal/my-department', main: { h: 470 } },
  { name: 'cdm-contracts', email: 'admin@example.com', pass: 'secret', path: '/portal/my-department', panel: 'عقود الجهة' },
  { name: 'cdm-contracts-filter', email: 'admin@example.com', pass: 'secret', path: '/portal/my-department', click: ['تجاوزت تاريخ انتهائها'], panel: 'عقود الجهة' },
  { name: 'cdm-team', email: 'admin@example.com', pass: 'secret', path: '/portal/my-department', panel: 'الفريق' },
  { name: 'cdm-tasks', email: 'admin@example.com', pass: 'secret', path: '/portal/my-department', panel: 'مهام الفريق' },
  { name: 'proc-top', email: 'proc.manager@example.com', pass: DEMO, path: '/portal/my-department', main: { h: 400 } },
  { name: 'proc-work', email: 'proc.manager@example.com', pass: DEMO, path: '/portal/my-department', panel: 'مشاريع الجهة الجارية', rows: 4 },
  { name: 'dgt-top', email: 'itd.manager@example.com', pass: DEMO, path: '/portal/my-department', main: { h: 430 } },
  { name: 'dgt-queue', email: 'itd.manager@example.com', pass: DEMO, path: '/portal/my-department', panel: 'بانتظار إجرائك' },
  { name: 'dgt-plan', email: 'itd.manager@example.com', pass: DEMO, path: '/portal/my-department', panel: 'بنود خطة الإدارة' },
  { name: 'departments', email: 'admin@example.com', pass: 'secret', path: '/portal/organization/departments', main: { h: 850 } },
  { name: 'switcher', email: 'admin@example.com', pass: 'secret', path: '/portal/my-department', click: ['@usermenu', 'تبديل الحساب (عرض)'], dialog: 'الإدارات (إدارتي)' },
  { name: 'mobile-1', email: 'itd.manager@example.com', pass: DEMO, path: '/portal/my-department', w: 390, h: 844 },
  { name: 'mobile-2', email: 'itd.manager@example.com', pass: DEMO, path: '/portal/my-department', w: 390, h: 844, scrollTo: 'الفريق' },
];

async function clickText(p, txt) {
  if (txt === '@usermenu') {
    return p.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((e) => e.querySelector('.MuiAvatar-root'));
      if (b) { b.click(); return true; } return false;
    });
  }
  return p.evaluate((txt) => {
    const els = [...document.querySelectorAll('button, [role=menuitem], li, a')];
    const b = els.find((e) => e.innerText && e.innerText.trim().startsWith(txt)) || els.find((e) => e.innerText && e.innerText.includes(txt));
    if (b) { b.click(); return true; } return false;
  }, txt);
}

(async () => {
  require('fs').mkdirSync(OUT, { recursive: true });
  const only = process.argv[2] ? process.argv[2].split(',') : null;
  const b = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox'] });
  const tokens = {};
  for (const job of JOBS) {
    if (only && !only.includes(job.name)) continue;
    const ctx = await b.createBrowserContext();
    const p = await ctx.newPage();
    await p.setViewport({ width: job.w || 1440, height: job.h || 1000, deviceScaleFactor: 2 });
    await p.goto(BASE + '/auth/login', { waitUntil: 'networkidle2', timeout: 60000 });
    if (!tokens[job.email]) {
      tokens[job.email] = await p.evaluate(async (email, pass) => {
        const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: pass }) });
        const j = await r.json(); if (!r.ok) throw new Error(r.status + ' ' + JSON.stringify(j));
        return j.data ?? j;
      }, job.email, job.pass);
    }
    const d = tokens[job.email];
    await p.evaluate((d) => localStorage.setItem('tanfeeth-auth', JSON.stringify({ state: { accessToken: d.tokens.accessToken, refreshToken: d.tokens.refreshToken, user: d.user }, version: 0 })), d);
    await p.goto(BASE + job.path, { waitUntil: 'networkidle2', timeout: 60000 });
    await sleep(2500);
    // أخفِ أزرار المساعد العائمة، وفكّ تثبيت الشريط العلوي في لقطات الأقسام كي لا يقصّ أعلاها
    await p.addStyleTag({ content: '.MuiFab-root{display:none!important}' + (job.panel ? ' header,.MuiAppBar-root{position:static!important}' : '') });
    for (const c of job.click || []) { const ok = await clickText(p, c); if (!ok) console.log('  click miss', job.name, c); await sleep(900); }
    const file = OUT + job.name + '.png';
    if (job.panel) {
      const handle = await p.evaluateHandle((title) => {
        const hs = [...document.querySelectorAll('h2')].filter((e) => e.innerText && e.innerText.trim() === title && e.offsetParent);
        for (const h of hs) { const s = h.closest('section') || h.closest('.MuiPaper-root'); if (s) return s; }
        return null;
      }, job.panel);
      const el = handle.asElement();
      if (!el) { console.log('  panel miss', job.name); }
      else if (job.rows) {
        const clip = await el.evaluate((panel, n) => {
          const r = panel.getBoundingClientRect();
          const rows = [...panel.querySelectorAll('a')].filter((a) => !a.closest('[role=group]') && a.innerText.trim().length > 20);
          const last = rows[n - 1].getBoundingClientRect();
          return { x: r.left, y: r.top + window.scrollY, width: r.width, height: last.bottom - r.top };
        }, job.rows);
        await p.screenshot({ path: file, clip, captureBeyondViewport: true });
      } else { await el.screenshot({ path: file }); }
    } else if (job.dialog) {
      const g = await p.evaluateHandle((title) => {
        const h = [...document.querySelectorAll('.MuiDialog-paper *')].find((e) => e.childElementCount === 0 && e.innerText && e.innerText.trim().endsWith(title));
        if (!h) return null;
        let n = h; while (n && n.parentElement && n.parentElement.innerText.trim().length < 2000 && !(n.querySelectorAll('button').length >= 2)) n = n.parentElement;
        n.scrollIntoView({ block: 'center' }); return n;
      }, job.dialog);
      await sleep(600);
      const ge = g.asElement();
      if (!ge) console.log('  group miss', job.name); else await ge.screenshot({ path: file });
    } else if (job.main) {
      const sidebar = await p.evaluate(() => { const a = document.querySelector('nav, aside'); return a ? a.getBoundingClientRect().width : 272; });
      await p.screenshot({ path: file, clip: { x: 0, y: 0, width: 1440 - Math.max(sidebar, 272), height: job.main.h } });
    } else {
      if (job.scrollTo) { await p.evaluate((t) => { const h = [...document.querySelectorAll('h2')].find((e) => e.innerText.trim() === t && e.offsetParent); h && window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 80); }, job.scrollTo); await sleep(700); }
      await p.screenshot({ path: file });
    }
    console.log('ok', job.name);
    await ctx.close();
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
