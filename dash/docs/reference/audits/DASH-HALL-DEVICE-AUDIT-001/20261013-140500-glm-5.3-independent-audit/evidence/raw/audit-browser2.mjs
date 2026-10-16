// 独立审计浏览器验证脚本 2（DASH-HALL-DEVICE-AUDIT-001）
// 覆盖：005 供数故障（场景按钮 + API 停止后刷新）、006 运营页真实数据对照、空数据/分母0 UI 渲染（配合文件替换）
// 运行：node evidence/raw/audit-browser2.mjs

import puppeteer from 'puppeteer-core';
import { writeFileSync, copyFileSync, readFileSync, existsSync } from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = 'http://localhost:5173';
const SCREENSHOTS = 'D:/Project/中科安樵/dash/docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/evidence/screenshots/';
const DEVICE_JSON = 'D:/Project/中科安樵/dash/server/data/demo-devices.json';
const BACKUP = 'D:/Project/中科安樵/dash/server/data/demo-devices.json.audit-bak';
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

  // ===== 005a：场景按钮 模拟供数故障 (HTTP 503) =====
  await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await sleep(700);
  await page.click('.test-btn-err');
  await sleep(900);
  const t5a = await page.evaluate(() => document.body.innerText);
  record('005a-error-shown', t5a.includes('数据加载失败'), '数据加载失败 shown');
  record('005a-no-snapshot-values', !t5a.includes('12 台') && !t5a.includes('90.0%'), 'no stale snapshot values');
  record('005a-still-device', t5a.includes('大厅 - 核心设备维度'), 'still device dimension (no fallback to ops)');
  await page.screenshot({ path: SCREENSHOTS + 'device-005.png' });
  console.log('✓ device-005.png saved');

  // ===== 006 对照：运营页真实数据按钮（实施者截图路径，独立复跑） =====
  await page.goto(`${VITE}/?perspective=operations`, { waitUntil: 'networkidle0' });
  await sleep(700);
  const toggles = await page.$$('.toggle-btn');
  if (toggles.length >= 2) await toggles[1].click(); // 真实数据
  await sleep(800);
  const tOps = await page.evaluate(() => document.body.innerText);
  record('006-ops-real-not-connected', tOps.includes('真实数据未接入'), 'ops real shows 真实数据未接入');
  await page.screenshot({ path: SCREENSHOTS + 'ops-real-not-connected.png' });
  console.log('✓ ops-real-not-connected.png saved');

  // ===== 空数据/分母0：临时替换 demo-devices.json = []
  await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await sleep(600);
  copyFileSync(DEVICE_JSON, BACKUP); // 备份
  try {
    writeFileSync(DEVICE_JSON, '[]', 'utf-8');
    await page.reload({ waitUntil: 'networkidle0' });
    await sleep(800);
    const tEmpty = await page.evaluate(() => document.body.innerText);
    record('B-empty-no-crash', tEmpty.includes('大厅 - 核心设备维度'), 'page rendered (no crash)');
    record('B-empty-zero-and-dash', tEmpty.includes('已注册设备') && tEmpty.includes('0 台') && tEmpty.includes('覆盖率 -') && tEmpty.includes('在线率 -'), '0 devices and coverage dash');
    record('B-empty-no-stale-324', !tEmpty.includes('324 次'), 'no stale values');
    await page.screenshot({ path: SCREENSHOTS + 'scenario-empty.png' });
    console.log('✓ scenario-empty.png saved');
  } finally {
    copyFileSync(BACKUP, DEVICE_JSON);
  }

  await browser.close();
  writeFileSync(new URL('./browser2.out.json', import.meta.url), JSON.stringify(OUT, null, 2));
  console.log(`\nSUMMARY: ${OUT.assertions.length - failures}/${OUT.assertions.length} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => { console.error('BROWSER2 AUDIT ERROR:', err); process.exit(2); });