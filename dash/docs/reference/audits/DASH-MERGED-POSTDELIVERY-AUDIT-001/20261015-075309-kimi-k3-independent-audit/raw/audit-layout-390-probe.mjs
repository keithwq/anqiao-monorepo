/**
 * DASH-MERGED-POSTDELIVERY-AUDIT-001 补充（v2）：390×844 移动可滚动性探针
 * 小屏自然流：html/body overflow:auto + height:100%，滚动容器是 body；
 * 验证 body.scrollHeight > clientHeight 且可实际滚动到底部，无横向溢出。
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const evidenceDir = fileURLToPath(new URL('.', import.meta.url));
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5183';

async function main() {
  const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--disable-gpu'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.goto(`${viteUrl}/?perspective=device`, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForFunction(() => document.querySelectorAll('.rtabs .rtab').length === 2, { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 800));

  const before = await page.evaluate(() => {
    const body = document.body;
    const stage = document.querySelector('.hall-stage');
    const viewport = document.querySelector('.hall-stage-viewport');
    const cs = viewport ? getComputedStyle(viewport) : null;
    return {
      bodyScrollHeight: body.scrollHeight,
      bodyClientHeight: body.clientHeight,
      docScrollHeight: document.documentElement.scrollHeight,
      docClientHeight: document.documentElement.clientHeight,
      docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodyOverflowX: body.scrollWidth - body.clientWidth,
      bodyOverflowY: getComputedStyle(body).overflowY,
      htmlOverflowY: getComputedStyle(document.documentElement).overflowY,
      viewportOverflow: cs?.overflow ?? null,
      stageBottom: stage ? stage.getBoundingClientRect().bottom : null,
      innerHeight: window.innerHeight,
    };
  });

  // 尝试在 body 滚动容器中滚动到最底部
  const scrolled = await page.evaluate(async () => {
    const body = document.body;
    body.scrollTop = 99999;
    window.scrollTo(0, 99999);
    await new Promise((r) => setTimeout(r, 400));
    return { bodyScrollTop: body.scrollTop, winScrollY: window.scrollY };
  });

  const info = { ...before, afterScroll: scrolled };
  console.log(JSON.stringify(info, null, 2));
  writeFileSync(join(evidenceDir, 'audit-layout-390-probe.json'), JSON.stringify({ meta: { executedAt: new Date().toISOString() }, info }, null, 2), 'utf8');

  const bodyScrollable = before.bodyScrollHeight > before.bodyClientHeight;
  // 实际判据：
  const verdict =
    before.docOverflowX <= 0 &&
    before.bodyOverflowX <= 0 &&
    (bodyScrollable || before.docScrollHeight > before.docClientHeight) &&
    (scrolled.bodyScrollTop > 0 || scrolled.winScrollY > 0);
  console.log(verdict ? 'PASS: 390×844 自然流可滚动（body 滚动容器）且无横向溢出' : 'FAIL: 390×844 不可滚动或横向溢出');
  await browser.close();
  if (!verdict) process.exitCode = 1;
}

main().catch((err) => { console.error(err); process.exitCode = 1; });