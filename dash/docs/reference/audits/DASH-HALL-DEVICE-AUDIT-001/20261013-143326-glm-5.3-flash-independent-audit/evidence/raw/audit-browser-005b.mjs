// DASH-HALL-DEVICE-AUDIT-001 005b：真实停服后浏览器刷新验证（审计会话 20261013-143326-glm-5.3-flash-independent-audit）
// 前置：API 已停止（AUDIT_STOPPED_API=1），仅 Vite 仍在运行。
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = 'http://localhost:5173';
const RUN = '20261013-143326-glm-5.3-flash-independent-audit';
const SHOTS = `D:/Project/中科安樵/dash/docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/${RUN}/evidence/screenshots/`;
const OUT = { auditSession: RUN, ranAt: new Date().toISOString(), assertions: [], requests: [] };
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
  page.on('response', (res) => { if (res.url().includes('/api/')) OUT.requests.push({ url: res.url(), status: res.status() }); });

  await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await sleep(1500);
  const t = await page.evaluate(() => document.body.innerText);
  record('005b-error-shown', t.includes('数据加载失败'), '数据加载失败 shown after API stop');
  record('005b-no-snapshot-values', !t.includes('12 台') && !t.includes('90.0%') && !t.includes('324 次'), 'no stale values');
  record('005b-still-device', t.includes('大厅 - 核心设备维度'), 'still device dimension (no fallback to ops)');
  record('005b-error-message', t.includes('数据加载失败（') , 'error detail present');
  await page.screenshot({ path: SHOTS + 'device-005-stopped.png' });
  console.log('✓ device-005-stopped.png');

  await browser.close();
  writeFileSync(new URL(`./browser-005b.out.json`, import.meta.url), JSON.stringify(OUT, null, 2));
  console.log(`\nSUMMARY-005b: ${OUT.assertions.length - failures}/${OUT.assertions.length} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}
main().catch((err) => { console.error('005b ERROR:', err); process.exit(2); });