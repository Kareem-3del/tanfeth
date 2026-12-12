// يبني PDF التقرير من report.html: الغلاف بلا تذييل، والمتن بتذييل وترقيم.
const puppeteer = require('/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer-core');
const { execFileSync } = require('child_process');
const fs = require('fs');
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const D = __dirname;
(async () => {
  const b = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox', '--font-render-hinting=none'] });
  const p = await b.newPage();
  await p.goto('file://' + D + '/report.html', { waitUntil: 'networkidle0' });
  await p.evaluate(async () => { await document.fonts.ready; });
  await p.pdf({ path: D + '/cover.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true, pageRanges: '1' });
  // المتن بلا الغلاف: صفحته الأولى صارت الملخص، فتأخذ هوامش المتن لا هامش الغلاف الصفري
  await p.addStyleTag({ content: '.cover{display:none!important} @page :first { margin: 16mm 15mm 18mm; }' });
  await p.pdf({
    path: D + '/body.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<div></div>',
    footerTemplate: '<div dir="rtl" style="width:100%;font-family:Geeza Pro,Arial,sans-serif;font-size:7.5pt;color:#8A9391;padding:0 15mm;display:flex;justify-content:space-between;"><span>تنفيذ · إدارتي — تحديثات نوفمبر ٢٠٢٦</span><span class="pageNumber"></span></div>',
  });
  await b.close();
  execFileSync('pdfunite', [D + '/cover.pdf', D + '/body.pdf', D + '/Tanfeeth-My-Department-Updates-AR.pdf']);
  fs.unlinkSync(D + '/cover.pdf'); fs.unlinkSync(D + '/body.pdf');
})();
