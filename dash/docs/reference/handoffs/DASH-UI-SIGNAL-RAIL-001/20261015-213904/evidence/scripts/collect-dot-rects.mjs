// DASH-UI-SIGNAL-RAIL-001 状态点坐标采集（像素抽查前置）：
// 对 5 个抽查状态收集 .signal-dot 的视口坐标与期望令牌色，供 System.Drawing 对既有截图采样比对。
// 用法（仓库根目录）：
//   node docs/reference/handoffs/DASH-UI-SIGNAL-RAIL-001/20261015-213904/evidence/scripts/collect-dot-rects.mjs
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(__dirname, '..');
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5173';

// tokens.css §2.1 令牌原值（采样期望色）
const TONE_RGB = {
  't-ok': { r: 46, g: 230, b: 168 },   // --dk-ok  #2EE6A8
  't-warn': { r: 255, g: 180, b: 84 },  // --dk-warn #FFB454
  't-danger': { r: 255, g: 92, b: 116 },// --dk-danger #FF5C74
  't-mut': { r: 95, g: 114, b: 143 },   // --dk-ink-3 #5F728F
  't-brand': { r: 46, g: 124, b: 246 }, // --dk-brand-deep #2E7CF6
};

const CASES = [
  { state: 'ready', trigger: 'standard' },
  { state: 'expired', trigger: 'button:过期快照' },
  { state: 'invalid-data', trigger: 'button:校验失败' },
  { state: 'not-connected', trigger: 'button:真实数据' },
  { state: 'error', trigger: 'button:网络错误' },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function clickButtonByText(page, text, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const clicked = await page.evaluate((t) => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').trim().includes(t));
      if (!btn) return false;
      btn.click();
      return true;
    }, text);
    if (clicked) return;
    await sleep(200);
  }
  throw new Error(`button not found: ${text}`);
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const dots = [];
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

    for (const c of CASES) {
      await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 20000 });
      await sleep(300);
      if (c.trigger !== 'standard') {
        await clickButtonByText(page, c.trigger.slice(7));
        await sleep(500);
      }
      const stateDots = await page.evaluate(() => {
        return Array.from(document.querySelectorAll('.signal-rail .signal-item')).map((el) => {
          const dot = el.querySelector('.signal-dot');
          const r = dot.getBoundingClientRect();
          return {
            text: (el.textContent || '').trim(),
            dotClass: (dot.className || '').trim(),
            cx: Math.round(r.left + r.width / 2),
            cy: Math.round(r.top + r.height / 2),
          };
        });
      });
      for (const d of stateDots) {
        const tone = d.dotClass.replace('signal-dot', '').trim();
        dots.push({
          state: c.state,
          itemText: d.text,
          tone,
          cx: d.cx,
          cy: d.cy,
          expected: TONE_RGB[tone] ?? null,
          shot: `evidence/screenshots/signal-${c.state}-1920x1080.png`,
        });
      }
    }
  } finally {
    await browser.close();
  }

  const payload = {
    collectedAt: new Date().toISOString(),
    viewport: '1920x1080 @ deviceScaleFactor 1（页面坐标即像素坐标）',
    tokenSource: 'docs/design/tokens.css §2.1（--dk-ok/--dk-warn/--dk-danger/--dk-ink-3/--dk-brand-deep）',
    dots,
  };
  writeFileSync(resolve(outDir, 'dot-rects.json'), JSON.stringify(payload, null, 2), 'utf-8');
  console.log(`collected ${dots.length} dot coordinates for ${CASES.length} states`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
