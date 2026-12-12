const puppeteer = require("/Users/kareem.adel.zayed/tanfeth/backend/node_modules/puppeteer");
(async () => {
  const browser = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new" });
  for (let i = 2; i < process.argv.length; i += 2) {
    const page = await browser.newPage();
    await page.goto("file://" + process.argv[i], { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({ path: process.argv[i + 1], format: "A4", printBackground: true, displayHeaderFooter: true, headerTemplate: "<span></span>",
      footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#777;font-family:sans-serif"><span class="pageNumber"></span> / <span class="totalPages"></span></div>', margin: { top: "16mm", bottom: "16mm", left: "14mm", right: "14mm" } });
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
