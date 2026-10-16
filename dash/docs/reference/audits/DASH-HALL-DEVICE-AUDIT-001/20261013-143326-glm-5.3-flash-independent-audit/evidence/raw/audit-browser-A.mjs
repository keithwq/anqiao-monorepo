// DASH-HALL-DEVICE-AUDIT-001 独立浏览器验证脚本 A（审计会话 20261013-143326-glm-5.3-flash-independent-audit）
// 独立编写；使用 puppeteer-core + 系统 Chrome，1920×1080，独立截图（不复制实施者产物）。
// 覆盖：001 指标展示、002 运营→设备、003 设备→运营、004 错误密码/取消、URL 边界。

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

async function trackApi(page) {
  page.on('request', (req) => {
    if (req.url().includes('/api/')) OUT.requests.push({ url: req.url(), method: req.method(), type: 'request' });
  });
  page.on('response', (res) => {
    if (res.url().includes('/api/')) OUT.requests.push({ url: res.url(), status: res.status(), type: 'response' });
  });
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080', '--hide-scrollbars'],
    defaultViewport: { width: 1920, height: 1080 },
  });
  const page = await browser.newPage();
  await trackApi(page);

  // ================= DASH-HALL-DEVICE-001：设备维度聚合指标 =================
  await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await sleep(900);
  const t1 = await page.evaluate(() => document.body.innerText);
  record('001-title', t1.includes('大厅 - 核心设备维度'), 'title');
  record('001-demo-badge', t1.includes('【演示模式】'), 'demo badge');
  record('001-snapshot-time-explicit', /快照时间：\d{4}-\d{2}-\d{2}T/.test(t1), 'snapshot time ISO');
  record('001-snapshot-valid-until', /有效至：\d{4}-\d{2}-\d{2}T/.test(t1), 'valid until');
  record('001-card-coverage', t1.includes('设备覆盖聚合'), 'coverage card');
  record('001-card-runtime', t1.includes('设备运行状态'), 'runtime card');
  record('001-card-quality', t1.includes('数据质量聚合'), 'quality card');
  record('001-card-alerts', t1.includes('今日告警与事件'), 'alerts card');
  record('001-status-7', ['有效采样 (sampling)','已绑定 (bound)','已注册 (registered)','计划中 (planned)','暂停采集 (paused)','已解绑 (unbound)','已报废 (retired)'].every((s) => t1.includes(s)), '7 statuses');
  record('001-values', t1.includes('已注册设备') && t1.includes('12 台') && t1.includes('10 台') && t1.includes('9 台') && t1.includes('90.0%') && t1.includes('83.3%') && t1.includes('324 次') && t1.includes('8.5 分钟') && t1.includes('5 起') && t1.includes('60%'), 'aggregate values');
  record('001-no-stale-fallback', t1.includes('机构运营概览') === false, 'no ops content leaked');
  await page.screenshot({ path: SHOTS + 'device-001.png' });
  console.log('✓ device-001.png');

  // ================= DASH-HALL-DEVICE-002：运营→设备 =================
  await page.goto(`${VITE}/?perspective=operations`, { waitUntil: 'networkidle0' });
  await sleep(800);
  const t2start = await page.evaluate(() => document.body.innerText);
  record('002-start-ops', t2start.includes('机构运营概览'), 'ops page');
  await page.click('.perspective-badge-btn');
  await sleep(400);
  record('002-modal-title', (await page.evaluate(() => document.body.innerText)).includes('切换看板数据维度'), 'modal opened');
  await page.type('.pwd-input', 'demo123');
  await sleep(200);
  await page.click('.btn-submit');
  await sleep(1100);
  const url2 = page.url();
  const t2 = await page.evaluate(() => document.body.innerText);
  record('002-url-perspective-device', url2.includes('perspective=device'), url2);
  record('002-device-shown', t2.includes('大厅 - 核心设备维度'), 'device dashboard');
  await page.screenshot({ path: SHOTS + 'device-002.png' });
  console.log('✓ device-002.png');

  // ================= DASH-HALL-DEVICE-003：设备→运营 =================
  await page.click('.perspective-badge-btn');
  await sleep(400);
  await page.type('.pwd-input', 'demo123');
  await sleep(200);
  await page.click('.btn-submit');
  await sleep(1100);
  const url3 = page.url();
  const t3 = await page.evaluate(() => document.body.innerText);
  record('003-url-perspective-operations', url3.includes('perspective=operations'), url3);
  record('003-ops-shown', t3.includes('机构运营概览'), 'ops dashboard');
  await page.screenshot({ path: SHOTS + 'device-003.png' });
  console.log('✓ device-003.png');

  // ================= DASH-HALL-DEVICE-004：错误密码 =================
  await page.click('.perspective-badge-btn');
  await sleep(400);
  await page.type('.pwd-input', 'wrong123');
  await sleep(200);
  await page.click('.btn-submit');
  await sleep(800);
  const url4 = page.url();
  const t4 = await page.evaluate(() => document.body.innerText);
  record('004-url-unchanged', url4.includes('perspective=operations'), url4);
  record('004-ops-still', t4.includes('机构运营概览'), 'ops still shown');
  record('004-error-alert', t4.includes('切换密码错误'), 'error alert shown');
  await page.screenshot({ path: SHOTS + 'device-004.png' });
  console.log('✓ device-004.png');

  // 取消：不计入限流（不发出校验请求）
  const reqCountBefore = OUT.requests.filter((r) => r.type === 'request' && r.url.includes('/api/switch-perspective')).length;
  await page.click('.btn-cancel');
  await sleep(400);
  const t4b = await page.evaluate(() => document.body.innerText);
  const reqCountAfter = OUT.requests.filter((r) => r.type === 'request' && r.url.includes('/api/switch-perspective')).length;
  record('004-cancel-closes-modal', !t4b.includes('切换看板数据维度'), 'modal closed');
  record('004-cancel-ops-same', t4b.includes('机构运营概览'), 'ops still after cancel');
  record('004-cancel-no-api-request', reqCountAfter === reqCountBefore, `requests before=${reqCountBefore} after=${reqCountAfter}`);

  // ================= URL 边界 =================
  // 未知参数污染：仅加 foo=bar，应忽略
  await page.goto(`${VITE}/?perspective=device&foo=bar`, { waitUntil: 'networkidle0' });
  await sleep(900);
  record('B-url-foo-ignored-device', (await page.evaluate(() => document.body.innerText)).includes('大厅 - 核心设备维度'), 'foo=bar ignored, device shown');
  // 非法 perspective：回退默认运营维度
  await page.goto(`${VITE}/?perspective=xxx`, { waitUntil: 'networkidle0' });
  await sleep(900);
  record('B-url-invalid-fallback-ops', (await page.evaluate(() => document.body.innerText)).includes('机构运营概览'), 'invalid perspective → ops');

  // ================= DASH-HALL-DEVICE-006：设备页 space=real（独立验证前端行为） =================
  await page.goto(`${VITE}/?perspective=device&space=real`, { waitUntil: 'networkidle0' });
  await sleep(900);
  const t6 = await page.evaluate(() => document.body.innerText);
  record('006-device-space-real-url', page.url().includes('space=real'), 'space=real in URL');
  record('006-device-shows-not-connected', t6.includes('真实数据未接入'), '真实数据未接入 shown?');
  record('006-device-demo-badge-present', t6.includes('【演示模式】'), 'demo badge present');
  record('006-device-demo-values-present', t6.includes('12 台') && t6.includes('324 次'), 'demo aggregates visible?');
  await page.screenshot({ path: SHOTS + 'device-006.png' });
  console.log('✓ device-006.png');

  // ================= DASH-HALL-DEVICE-006 对照：运营页真实数据按钮 =================
  await page.goto(`${VITE}/?perspective=operations`, { waitUntil: 'networkidle0' });
  await sleep(800);
  const toggles = await page.$$('.toggle-btn');
  if (toggles.length >= 2) { await toggles[1].click(); await sleep(900); }
  const tOpsReal = await page.evaluate(() => document.body.innerText);
  record('006-ops-real-not-connected', tOpsReal.includes('真实数据未接入'), 'ops real shows 真实数据未接入');
  record('006-ops-real-no-demo-numbers', !tOpsReal.includes('24 台') && !tOpsReal.includes('60.0%'), 'no demo numbers in real');
  await page.screenshot({ path: SHOTS + 'ops-real-not-connected.png' });
  console.log('✓ ops-real-not-connected.png');

  await browser.close();
  writeFileSync(new URL(`./browser-A.out.json`, import.meta.url), JSON.stringify(OUT, null, 2));
  console.log(`\nSUMMARY-A: ${OUT.assertions.length - failures}/${OUT.assertions.length} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => { console.error('BROWSER-A ERROR:', err); process.exit(2); });