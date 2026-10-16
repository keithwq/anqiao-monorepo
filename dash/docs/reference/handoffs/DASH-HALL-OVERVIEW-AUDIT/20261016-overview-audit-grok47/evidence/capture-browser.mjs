/**
 * 独立审计浏览器取证（只读，不改业务代码）。
 * 依赖已在本机启动的 Vite（代理到带 --demo-scenarios 的本地 API）。
 */
import puppeteer from 'puppeteer-core';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = process.env.AUDIT_PAGE_URL ?? 'http://127.0.0.1:5199/';

function clickByText(page, selector, needle) {
  return page.evaluate(
    (sel, text) => {
      const nodes = Array.from(document.querySelectorAll(sel));
      const hit = nodes.find((node) => (node.textContent ?? '').includes(text));
      if (!hit) return false;
      hit.click();
      return true;
    },
    selector,
    needle
  );
}

async function readFacts(page) {
  return page.evaluate(() => {
    const text = document.body?.innerText ?? '';
    const kpi = Array.from(document.querySelectorAll('.kpi-value')).map((el) =>
      (el.textContent ?? '').replace(/\s+/g, '')
    );
    const ring = document.querySelector('.ring-value')?.textContent?.replace(/\s+/g, '') ?? null;
    const title = document.querySelector('.brand-t1')?.textContent?.trim() ?? null;
    const bar = document.querySelector('.bar-stack');
    const segs = bar
      ? Array.from(bar.querySelectorAll('.bar-seg')).map((el) => el.getAttribute('style'))
      : [];
    const nums = Array.from(document.querySelectorAll('.kpi-value')).map((el) => {
      const size = window.getComputedStyle(el).fontSize;
      return size;
    });
    return {
      title,
      kpi,
      ring,
      segs,
      kpiFontPx: nums,
      hasExpired: text.includes('已过期'),
      hasEmpty: text.includes('零床位'),
      hasNotConnected: text.includes('真实数据未接入'),
      hasError: text.includes('快照获取异常'),
      hasInvalid: text.includes('数据校验未通过'),
      hasDemo40: text.includes('40') && text.includes('24'),
      snippet: text.replace(/\s+/g, ' ').slice(0, 500),
    };
  });
}

async function shot(page, name) {
  const path = resolve(__dirname, name);
  await page.screenshot({ path, fullPage: false });
  const facts = await readFacts(page);
  console.log(JSON.stringify({ name, facts }));
  return facts;
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const page = await browser.newPage();
  const notes = [];

  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.goto(baseUrl, { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 600));
  notes.push(await shot(page, 'browser-1920-demo.png'));

  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await page.goto(baseUrl, { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 600));
  notes.push(await shot(page, 'browser-1280-demo.png'));

  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.goto(baseUrl, { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 400));

  const realClicked = await clickByText(page, '.toggle-btn', '真实数据');
  await new Promise((r) => setTimeout(r, 700));
  const realFacts = await shot(page, 'browser-real-not-connected.png');
  notes.push({ realClicked, ...realFacts });

  const demoBack = await clickByText(page, '.toggle-btn', '演示数据');
  await new Promise((r) => setTimeout(r, 700));

  const emptyClicked = await clickByText(page, '.test-btn', '零床位空态');
  await new Promise((r) => setTimeout(r, 700));
  const emptyFacts = await shot(page, 'browser-empty.png');

  const expiredClicked = await clickByText(page, '.test-btn', '过期快照');
  await new Promise((r) => setTimeout(r, 700));
  const expiredFacts = await shot(page, 'browser-expired.png');

  const errorClicked = await clickByText(page, '.test-btn', '网络错误');
  await new Promise((r) => setTimeout(r, 700));
  const errorFacts = await shot(page, 'browser-error.png');

  const invalidClicked = await clickByText(page, '.test-btn', '校验失败');
  await new Promise((r) => setTimeout(r, 700));
  const invalidFacts = await shot(page, 'browser-invalid.png');

  console.log(
    JSON.stringify({
      clicks: { realClicked, demoBack, emptyClicked, expiredClicked, errorClicked, invalidClicked },
      summary: {
        real: { notConnected: realFacts.hasNotConnected, kpi: realFacts.kpi },
        empty: { empty: emptyFacts.hasEmpty, ring: emptyFacts.ring, kpi: emptyFacts.kpi },
        expired: { expired: expiredFacts.hasExpired, kpi: expiredFacts.kpi, ring: expiredFacts.ring },
        error: { error: errorFacts.hasError, kpi: errorFacts.kpi },
        invalid: { invalid: invalidFacts.hasInvalid, kpi: invalidFacts.kpi },
      },
    })
  );

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
