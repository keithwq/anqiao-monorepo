import puppeteer from 'puppeteer-core';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const runDir = resolve(__dirname, '..');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--no-sandbox'],
  defaultViewport: { width: 1920, height: 1080 },
});
const page = await browser.newPage();
await page.goto('http://localhost:5173/?perspective=operations&cruiseDwell=600000', { waitUntil: 'networkidle2' });
await sleep(800);

async function probe(label) {
  const data = await page.evaluate(() => {
    const r = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { y: Math.round(b.y), bottom: Math.round(b.bottom), h: Math.round(b.height), opacity: cs.opacity, bg: cs.backgroundColor, position: cs.position };
    };
    return {
      page: document.querySelector('[data-cruise-page]')?.getAttribute('data-cruise-page'),
      hostFooter: r('.stage-footer'),
      hostScenario: r('.test-scenario-controls'),
      cruiseFooter: r('.rooms-footer, .plan-footer, .profile-statusline'),
      layer: r('.cruise-page-layer'),
      nav: r('.cruise-navbar'),
    };
  });
  console.log(`\n### ${label}`);
  console.log(JSON.stringify(data, null, 2));
  return data;
}

const a = await probe('默认（巡航开，页位由 dwell 长时隙固定在总览）');
// 手动点「房间」→ 房间页位，观察宿主页脚是否仍在房间页层之下
await page.evaluate(() => {
  const btn = document.querySelector('[data-nav-page="hall-rooms"]');
  const b = btn.getBoundingClientRect();
  window.__pt = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
});
const pt = await page.evaluate(() => window.__pt);
await page.mouse.click(pt.x, pt.y);
await sleep(400);
const b = await probe('点「房间」后（hall-rooms 页位）');

console.log('\n### 判定');
console.log('宿主页脚底 < 巡航页脚顶 ?', a.hostFooter.bottom, '<', b.cruiseFooter?.y, '=>', (b.cruiseFooter && a.hostFooter.bottom < b.cruiseFooter.y));
console.log('导航栏底 <= 舞台底 1080 ?', b.nav.bottom, '=>', b.nav.bottom <= 1080);

await browser.close();
