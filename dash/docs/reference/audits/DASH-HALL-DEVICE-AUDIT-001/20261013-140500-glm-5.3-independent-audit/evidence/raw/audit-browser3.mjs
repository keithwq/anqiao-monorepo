// 独立审计浏览器验证脚本 3（DASH-HALL-DEVICE-AUDIT-001）—— API 已停止，验证 005 停服后前端错误态
// 运行前提：npm run dev:api 已停止（vite 仍在运行）
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = 'http://localhost:5173';
const SCREENSHOTS = 'D:/Project/中科安樵/dash/docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/evidence/screenshots/';
const OUT = { auditSession: '20261013-140500-glm-5.3-independent-audit', ranAt: new Date().toISOString(), assertions: [] };
let failures = 0;
function record(name, ok, detail) { OUT.assertions.push({ name, ok, detail }); if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)}`); }
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080', '--hide-scrollbars'],
    defaultViewport: { width: 1920, height: 1080 },
  });
  const page = await browser.newPage();
  const apiRequests = [];
  const failedRequests = [];
  page.on('request', (r) => { if (r.url().includes('/api/')) apiRequests.push(r.url()); });
  page.on('requestfailed', (r) => { if (r.url().includes('/api/')) failedRequests.push({ url: r.url(), error: r.failure()?.errorText }); });
  page.on('response', (r) => { if (r.url().includes('/api/')) failedRequests.push({ url: r.url(), status: r.status() }); });

  // 直接访问设备维度（API 已停）
  await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await sleep(1200);
  const body = await page.evaluate(() => document.body.innerText);
  record('P1-error-shown', body.includes('数据加载失败'), '数据加载失败 shown with API down');
  record('P1-no-stale-numbers', !body.includes('90.0%') && !body.includes('12 台') && !body.includes('324'), 'no stale snapshot numbers');
  record('P1-dimension-kept', body.includes('大厅 - 核心设备维度'), 'dimension stays device (no ops fallback)');
  await page.screenshot({ path: SCREENSHOTS + 'device-005-backend-stopped.png' });
  console.log('✓ device-005-backend-stopped.png saved');

  // 切到运营维度也要保持错误，不回退
  await page.goto(`${VITE}/?perspective=operations`, { waitUntil: 'networkidle0' });
  await sleep(1200);
  const bodyOps = await page.evaluate(() => document.body.innerText);
  record('P2-ops-error', bodyOps.includes('快照获取异常') || bodyOps.includes('数据加载失败'), 'ops error state with API down');
  await page.screenshot({ path: SCREENSHOTS + 'ops-backend-stopped.png' });
  console.log('✓ ops-backend-stopped.png saved');

  await browser.close();
  writeFileSync(new URL('./browser3.out.json', import.meta.url), JSON.stringify({ ...OUT, apiRequests, failedRequests }, null, 2));
  console.log(`\nSUMMARY: ${OUT.assertions.length - failures}/${OUT.assertions.length} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((err) => { console.error('BROWSER3 AUDIT ERROR:', err); process.exit(2); });