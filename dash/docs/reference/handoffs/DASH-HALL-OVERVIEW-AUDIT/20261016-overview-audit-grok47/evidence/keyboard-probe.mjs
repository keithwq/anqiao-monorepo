import puppeteer from 'puppeteer-core';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = process.env.AUDIT_PAGE_URL ?? 'http://127.0.0.1:5199/';

async function main() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto(baseUrl, { waitUntil: 'networkidle0' });
  await page.keyboard.press('Tab');
  const seen = [];
  for (let i = 0; i < 18; i += 1) {
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        tag: el?.tagName ?? null,
        text: (el?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40),
        label: el?.getAttribute('aria-label'),
      };
    });
    seen.push(info);
    await page.keyboard.press('Tab');
  }
  const realIndex = seen.findIndex((item) => (item.text ?? '').includes('真实数据'));
  if (realIndex >= 0) {
    await page.goto(baseUrl, { waitUntil: 'networkidle0' });
    for (let i = 0; i <= realIndex; i += 1) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await new Promise((r) => setTimeout(r, 700));
  }
  const after = await page.evaluate(() => document.body.innerText.includes('真实数据未接入'));
  console.log(JSON.stringify({ realIndex, afterEnterShowsNotConnected: after, seen }, null, 2));
  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
