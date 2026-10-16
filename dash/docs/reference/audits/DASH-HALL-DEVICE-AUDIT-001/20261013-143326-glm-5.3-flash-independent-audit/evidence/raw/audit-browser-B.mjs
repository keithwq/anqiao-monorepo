// DASH-HALL-DEVICE-AUDIT-001 独立浏览器/边界验证脚本 B（审计会话 20261013-143326-glm-5.3-flash-independent-audit）
// 覆盖：005 供数故障 UI（场景按钮 + 真实停服）、空数据、分母0、演示/真实混合隔离（HTTP 层）。
// 临时替换 server/data/demo-devices.json，均备份并在 finally 恢复原文件。

import puppeteer from 'puppeteer-core';
import { writeFileSync, copyFileSync, readFileSync } from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = 'http://localhost:5173';
const API = 'http://127.0.0.1:3100';
const RUN = '20261013-143326-glm-5.3-flash-independent-audit';
const SHOTS = `D:/Project/中科安樵/dash/docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/${RUN}/evidence/screenshots/`;
const OUT = { auditSession: RUN, ranAt: new Date().toISOString(), assertions: [], apiChecks: [] };
let failures = 0;
const DEVICE_JSON = 'D:/Project/中科安樵/dash/server/data/demo-devices.json';
const BACKUP = 'D:/Project/中科安樵/dash/server/data/demo-devices.json.audit-bak-143326';

function record(name, ok, detail) { OUT.assertions.push({ name, ok, detail }); if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)}`); }
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function apiGet(url, label) {
  const res = await fetch(`${API}${url}`);
  const body = await res.json();
  OUT.apiChecks.push({ label, url, status: res.status, body });
  return { status: res.status, body };
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080', '--hide-scrollbars'],
    defaultViewport: { width: 1920, height: 1080 },
  });
  const page = await browser.newPage();

  // ============ 005a：页面内场景按钮 模拟供数故障 (HTTP 503) ============
  await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await sleep(900);
  await page.click('.test-btn-err');
  await sleep(1000);
  const t5 = await page.evaluate(() => document.body.innerText);
  record('005a-error-shown', t5.includes('数据加载失败'), '数据加载失败 shown');
  record('005a-no-snapshot-values', !t5.includes('12 台') && !t5.includes('90.0%') && !t5.includes('324 次'), 'no stale snapshot values');
  record('005a-still-device', t5.includes('大厅 - 核心设备维度'), 'still device dimension');
  await page.screenshot({ path: SHOTS + 'device-005.png' });
  console.log('✓ device-005.png (scenario button)');

  // ============ 005b：真实停服（kill API 后再刷新） ============
  // 由外部流程控制：脚本 B1（HTTP 部分）停服后调用本脚本的 005b 段；此处用环境变量开关。
  if (process.env.AUDIT_STOPPED_API === '1') {
    await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
    await sleep(1200);
    const t5b = await page.evaluate(() => document.body.innerText);
    record('005b-stopped-error-shown', t5b.includes('数据加载失败'), '数据加载失败 after API stop');
    record('005b-stopped-no-stale', !t5b.includes('12 台') && !t5b.includes('324 次'), 'no stale values after API stop');
    record('005b-stopped-still-device', t5b.includes('大厅 - 核心设备维度'), 'still device dimension');
    await page.screenshot({ path: SHOTS + 'device-005-stopped.png' });
    console.log('✓ device-005-stopped.png');
  }

  // ============ 边界：空数据（[]） ============
  copyFileSync(DEVICE_JSON, BACKUP);
  try {
    writeFileSync(DEVICE_JSON, '[]', 'utf-8');
    const rEmpty = await apiGet('/api/device-perspective?space=demo', 'BOUND-empty-api');
    record('B-empty-api-ok', rEmpty.status === 200, rEmpty.status);
    record('B-empty-api-registered-0', rEmpty.body.coverage?.registered === 0, rEmpty.body.coverage?.registered);
    record('B-empty-api-coverage-dash', rEmpty.body.coverage?.coverageRateFormatted === '-', rEmpty.body.coverage?.coverageRateFormatted);
    record('B-empty-api-online-rate-dash', rEmpty.body.runtime?.onlineRateFormatted === '-', rEmpty.body.runtime?.onlineRateFormatted);
    record('B-empty-api-quality-324-STALE', rEmpty.body.quality?.todaySamplingCount === 324, 'quality.todaySamplingCount still 324 with empty devices');

    await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
    await sleep(1000);
    const tEmpty = await page.evaluate(() => document.body.innerText);
    record('B-empty-no-crash', tEmpty.includes('大厅 - 核心设备维度'), 'page renders (no crash)');
    record('B-empty-zero-shown', tEmpty.includes('已注册设备') && tEmpty.includes('0 台'), '0 devices shown');
    record('B-empty-coverage-dash-shown', tEmpty.includes('覆盖率 -') && tEmpty.includes('在线率 -'), 'coverage/online rate dash');
    record('B-empty-temporary-msg', tEmpty.includes('暂无设备数据'), '"暂无设备数据" message');
    record('B-empty-stale-324-hidden', !tEmpty.includes('324 次'), 'stale 324 次 hidden');
    await page.screenshot({ path: SHOTS + 'scenario-empty.png' });
    console.log('✓ scenario-empty.png');
  } finally {
    copyFileSync(BACKUP, DEVICE_JSON);
  }

  // ============ 边界：分母为 0（已绑定设备数为 0 → 覆盖率 -） ============
  // 构造：仅 planned×2 + registered×1（注册但未绑定），无 bound/sampling/paused
  const zeroBound = [
    { id: 'DEV-X1', name: 't1', deviceStatus: 'planned', isDemo: true, simId: 'SIM-DEMO-9001' },
    { id: 'DEV-X2', name: 't2', deviceStatus: 'planned', isDemo: true, simId: 'SIM-DEMO-9002' },
    { id: 'DEV-X3', name: 't3', deviceStatus: 'registered', isDemo: true, simId: 'SIM-DEMO-9003', lastHeartbeat: new Date(Date.now() - 60 * 1000).toISOString() },
  ];
  copyFileSync(DEVICE_JSON, BACKUP);
  try {
    writeFileSync(DEVICE_JSON, JSON.stringify(zeroBound, null, 2), 'utf-8');
    const r0 = await apiGet('/api/device-perspective?space=demo', 'BOUND-zero-bound-api');
    record('B-zero-api-bound-0', r0.body.coverage?.bound === 0, r0.body.coverage?.bound);
    record('B-zero-api-coverage-dash', r0.body.coverage?.coverageRateFormatted === '-', r0.body.coverage?.coverageRateFormatted);
    record('B-zero-api-online-rate', r0.body.runtime?.onlineRateFormatted === '33.3%', r0.body.runtime?.onlineRateFormatted);

    await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
    await sleep(1000);
    const t0 = await page.evaluate(() => document.body.innerText);
    record('B-zero-ui-coverage-dash', t0.includes('覆盖率 -'), '覆盖率 - in UI');
    record('B-zero-ui-card-kept', t0.includes('设备覆盖聚合'), 'coverage card kept (not hidden)');
    await page.screenshot({ path: SHOTS + 'scenario-zero-bound.png' });
    console.log('✓ scenario-zero-bound.png');
  } finally {
    copyFileSync(BACKUP, DEVICE_JSON);
  }

  // ============ 边界：演示/真实混合（演示数据中混入 isDemo=false 设备） ============
  copyFileSync(DEVICE_JSON, BACKUP);
  try {
    const original = JSON.parse(readFileSync(BACKUP, 'utf-8'));
    const mixed = [...original, { id: 'REAL-MIX-001', name: '真实混合设备', deviceStatus: 'sampling', isDemo: false, simId: 'SIM-REAL-MIX-001', lastHeartbeat: new Date().toISOString(), lastObservationAt: new Date().toISOString() }];
    writeFileSync(DEVICE_JSON, JSON.stringify(mixed, null, 2), 'utf-8');
    const rMix = await apiGet('/api/device-perspective?space=demo', 'BOUND-mixed-demo-space');
    record('B-mix-demo-registered-12', rMix.body.coverage?.registered === 12, `demo space registered=${rMix.body.coverage?.registered} (mixed real excluded)`);
    record('B-mix-demo-sampling-9', rMix.body.coverage?.sampling === 9, `demo space sampling=${rMix.body.coverage?.sampling}`);
    const rMixReal = await apiGet('/api/device-perspective?space=real', 'BOUND-mixed-real-space');
    record('B-mix-real-503', rMixReal.status === 503 && rMixReal.body.code === 'REAL_SOURCE_NOT_CONNECTED', [rMixReal.status, rMixReal.body.code]);
  } finally {
    copyFileSync(BACKUP, DEVICE_JSON);
  }

  await browser.close();
  writeFileSync(new URL(`./browser-B.out.json`, import.meta.url), JSON.stringify(OUT, null, 2));
  console.log(`\nSUMMARY-B: ${OUT.assertions.length - failures}/${OUT.assertions.length} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => { console.error('BROWSER-B ERROR:', err); process.exit(2); });