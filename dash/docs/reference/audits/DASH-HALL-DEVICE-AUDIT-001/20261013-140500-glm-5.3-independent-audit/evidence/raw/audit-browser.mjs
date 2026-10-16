// 独立审计浏览器验证脚本（DASH-HALL-DEVICE-AUDIT-001）
// 审计会话：glm-5.3（独立于实施会话 gemini-3.8-flash-20261013-132100）
// 使用 puppeteer-core + 系统 Chrome，1920×1080 视口，独立截图。
// 运行：node evidence/raw/audit-browser.mjs

import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = 'http://localhost:5173';
const OUT = {
  auditSession: '20261013-140500-glm-5.3-independent-audit',
  ranAt: new Date().toISOString(),
  assertions: [],
  requests: [],
};
let failures = 0;

function record(name, ok, detail) {
  OUT.assertions.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)}`);
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function trackRequests(page) {
  page.on('request', (req) => {
    if (req.url().includes('/api/')) {
      OUT.requests.push({ url: req.url(), method: req.method() });
    }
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
  await trackRequests(page);

  // ===== 1. DASH-HALL-DEVICE-001：设备维度聚合指标 =====
  await page.goto(`${VITE}/?perspective=device`, { waitUntil: 'networkidle0' });
  await sleep(800);
  const pageText1 = await page.evaluate(() => document.body.innerText);
  record('001-title', pageText1.includes('大厅 - 核心设备维度'), 'title check');
  record('001-demo-badge', pageText1.includes('【演示模式】'), 'demo badge');
  record('001-snapshot-time', /快照时间：\d{4}-\d{2}-\d{2}T/.test(pageText1), 'snapshot time');
  record('001-coverage-card', pageText1.includes('设备覆盖聚合'), 'coverage card');
  record('001-runtime-card', pageText1.includes('设备运行状态'), 'runtime card');
  record('001-quality-card', pageText1.includes('数据质量聚合'), 'quality card');
  record('001-alert-card', pageText1.includes('今日告警与事件'), 'alert card');
  record('001-status7', pageText1.includes('有效采样 (sampling)') && pageText1.includes('已绑定 (bound)') && pageText1.includes('已注册 (registered)') && pageText1.includes('计划中 (planned)') && pageText1.includes('暂停采集 (paused)') && pageText1.includes('已解绑 (unbound)') && pageText1.includes('已报废 (retired)'), '7 statuses');
  record('001-values', pageText1.includes('12 台') && pageText1.includes('90.0%') && pageText1.includes('10 台') && pageText1.includes('2 台') && pageText1.includes('83.3%') && pageText1.includes('324 次') && pageText1.includes('1 台'), 'aggregate values');
  await page.screenshot({ path: 'D:/Project/中科安樵/dash/docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/evidence/screenshots/device-001.png' });
  console.log('✓ device-001.png saved');

  // ===== 2. DASH-HALL-DEVICE-002：运营→设备切换 =====
  await page.goto(`${VITE}/?perspective=operations`, { waitUntil: 'networkidle0' });
  await sleep(700);
  record('002-start-ops', (await page.evaluate(() => document.body.innerText)).includes('机构运营概览'), 'ops page loaded');
  await page.click('.perspective-badge-btn');
  await sleep(300);
  await page.type('.pwd-input', 'demo123');
  await sleep(150);
  await page.click('.btn-submit');
  await sleep(900);
  const url2 = page.url();
  record('002-url-device', url2.includes('perspective=device'), url2);
  const text2 = await page.evaluate(() => document.body.innerText);
  record('002-device-shown', text2.includes('大厅 - 核心设备维度'), 'device dashboard shown');
  await page.screenshot({ path: 'D:/Project/中科安樵/dash/docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/evidence/screenshots/device-002.png' });
  console.log('✓ device-002.png saved');

  // ===== 3. DASH-HALL-DEVICE-003：设备→运营切换 =====
  await page.click('.perspective-badge-btn');
  await sleep(300);
  await page.type('.pwd-input', 'demo123');
  await sleep(150);
  await page.click('.btn-submit');
  await sleep(900);
  const url3 = page.url();
  record('003-url-ops', url3.includes('perspective=operations'), url3);
  const text3 = await page.evaluate(() => document.body.innerText);
  record('003-ops-shown', text3.includes('机构运营概览'), 'ops dashboard shown');
  await page.screenshot({ path: 'D:/Project/中科安樵/dash/docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/evidence/screenshots/device-003.png' });
  console.log('✓ device-003.png saved');

  // ===== 4. DASH-HALL-DEVICE-004：错误密码保持原维度 + 取消 =====
  await page.click('.perspective-badge-btn');
  await sleep(300);
  await page.type('.pwd-input', 'wrong-pass');
  await sleep(150);
  await page.click('.btn-submit');
  await sleep(600);
  const url4 = page.url();
  const text4 = await page.evaluate(() => document.body.innerText);
  record('004-url-unchanged', url4.includes('perspective=operations'), url4);
  record('004-ops-still-shown', text4.includes('机构运营概览'), 'ops still shown');
  record('004-error-alert', text4.includes('切换密码错误'), 'error alert');
  await page.screenshot({ path: 'D:/Project/中科安樵/dash/docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/evidence/screenshots/device-004.png' });
  console.log('✓ device-004.png saved');
  // 取消
  await page.click('.btn-cancel');
  await sleep(300);
  const text4b = await page.evaluate(() => document.body.innerText);
  record('004-cancel-modal-closed', !text4b.includes('切换看板数据维度'), 'modal closed after cancel');
  record('004-cancel-dimension-same', text4b.includes('机构运营概览'), 'ops after cancel');

  // ===== 边界：URL 参数污染 / 非法 perspective =====
  await page.goto(`${VITE}/?perspective=device&foo=bar`, { waitUntil: 'networkidle0' });
  await sleep(800);
  record('B-URL-ignore-foo', (await page.evaluate(() => document.body.innerText)).includes('大厅 - 核心设备维度'), 'foo=bar ignored, device shown');
  await page.goto(`${VITE}/?perspective=xxx`, { waitUntil: 'networkidle0' });
  await sleep(800);
  record('B-URL-invalid-perspective', (await page.evaluate(() => document.body.innerText)).includes('机构运营概览'), 'invalid perspective falls back to operations');

  // ===== 6. DASH-HALL-DEVICE-006：真实空间隔离（device 页面 space=real） =====
  await page.goto(`${VITE}/?perspective=device&space=real`, { waitUntil: 'networkidle0' });
  await sleep(800);
  const url6 = page.url();
  const text6 = await page.evaluate(() => document.body.innerText);
  record('006-url-space-real', url6.includes('space=real'), url6);
  record('006-real-not-connected-shown', text6.includes('真实数据未接入'), '真实数据未接入 display');
  record('006-demo-visible-instead', text6.includes('【演示模式】') && text6.includes('大厅 - 核心设备维度'), 'demo dashboard shown instead');
  await page.screenshot({ path: 'D:/Project/中科安樵/dash/docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/evidence/screenshots/device-006.png' });
  console.log('✓ device-006.png saved');

  await browser.close();

  writeFileSync(new URL('./browser.out.json', import.meta.url), JSON.stringify(OUT, null, 2));
  console.log(`\nSUMMARY: ${OUT.assertions.length - failures}/${OUT.assertions.length} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => { console.error('BROWSER AUDIT ERROR:', err); process.exit(2); });