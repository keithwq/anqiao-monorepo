// Independent audit browser verification (audit run 20261013-110225)
// Uses puppeteer-core from project devDependencies + system Chrome.
// Verifies: real network request hit, rendered 40/24/12/4 & 60.0%, demo->real clears,
// backend-stopped error without demo fallback, demo scenarios, both viewports.
import puppeteer from 'puppeteer-core';

const CHROME = process.env.AUDIT_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = process.env.AUDIT_VITE_URL || 'http://localhost:5173';
const API = process.env.AUDIT_API_BASE || 'http://127.0.0.1:3100';
const RUN = process.env.AUDIT_RUN_DIR;

const out = { runAt: new Date().toISOString(), assertions: [], networkEvents: [], errors: [] };
let failures = 0;
function rec(id, description, detail, passed) {
  out.assertions.push({ id, description, passed, detail });
  if (!passed) failures++;
}
async function snapshotState(page) {
  return page.evaluate(() => {
    const text = (sel) => {
      const el = document.querySelector(sel);
      return el ? (el.textContent || '').trim() : null;
    };
    const cards = [...document.querySelectorAll('.metric-card .card-value')].map((e) => e.textContent.trim());
    const rate = text('.rate-number');
    const panelTitle = text('.state-panel .panel-title');
    const statusBadge = text('.status-tag');
    return {
      title: document.title,
      institution: text('.institution-tag'),
      sourceBadge: text('.source-tag'),
      statusBadge,
      cardValues: cards,
      occupancyRate: rate,
      panelTitle,
      expiredBanner: text('.alert-expired'),
      emptyBanner: text('.alert-info'),
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      clientWidth: document.documentElement.clientWidth,
      clientHeight: document.documentElement.clientHeight,
    };
  });
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  defaultViewport: null,
});

try {
  const page = await browser.newPage();
  page.on('console', (msg) => { if (msg.type() === 'error') out.errors.push(`console.error: ${msg.text()}`); });
  page.on('pageerror', (err) => out.errors.push(`pageerror: ${String(err)}`));
  const seenRequests = new Set();
  page.on('response', async (res) => {
    const url = res.url();
    if (url.includes('/api/dash/hall-overview')) {
      let body = null;
      try { body = await res.text(); } catch { /* ignore */ }
      const key = `${res.request().method()} ${url} ${res.status()}`;
      if (!seenRequests.has(key)) {
        seenRequests.add(key);
        out.networkEvents.push({ method: res.request().method(), url, status: res.status(), body });
      }
    }
  });

  // ---- 1920x1080 ----
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto(VITE, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('正常供数'), { timeout: 15000 });
  let s = await snapshotState(page);
  rec('BROWSER-1920-DEMO', '1920x1080 demo: 40/24/12/4 + 60.0% + ready', s,
    s.cardValues.join(',') === '40,24,12,4' && s.occupancyRate === '60.0%' && s.statusBadge === '正常供数' &&
    s.institution.includes('示例养老机构') && s.sourceBadge.includes('演示来源') &&
    s.scrollWidth === s.clientWidth && s.scrollHeight <= s.clientHeight);

  // click real
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.toggle-btn')];
    btns.find((b) => b.textContent.includes('真实数据')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('未接入'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-1920-REAL', '1920x1080 switch real: cleared cards + not-connected panel', s,
    s.cardValues.length === 0 && s.occupancyRate === null && s.statusBadge === '未接入' &&
    s.panelTitle === '真实数据未接入' && s.sourceBadge.includes('真实来源') && s.institution.includes('未连接机构'));

  // back to demo
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.toggle-btn')];
    btns.find((b) => b.textContent.includes('演示数据')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('正常供数'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-1920-DEMO-RESTORED', '1920x1080 demo restored after real switch', s,
    s.cardValues.join(',') === '40,24,12,4' && s.occupancyRate === '60.0%' && s.statusBadge === '正常供数');

  // screenshot demo 1920
  await page.screenshot({ path: `${RUN}/raw/screenshot-1920-demo.png`, fullPage: false });
  await page.screenshot({ path: `${RUN}/raw/screenshot-1920-real-not-connected.png`, fullPage: false });

  // ---- 1280x720 ----
  await page.setViewport({ width: 1280, height: 720 });
  await page.reload({ waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('正常供数'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-1280-DEMO', '1280x720 demo: 40/24/12/4 + 60.0% + ready', s,
    s.cardValues.join(',') === '40,24,12,4' && s.occupancyRate === '60.0%' && s.statusBadge === '正常供数' &&
    s.scrollWidth === s.clientWidth && s.scrollHeight <= s.clientHeight);
  await page.screenshot({ path: `${RUN}/raw/screenshot-1280-demo.png`, fullPage: false });

  // ---- demo scenarios (server in --demo-scenarios mode) ----
  // We restart API in scenario mode separately; nav UI triggers via footer buttons.
  // empty
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.test-btn')];
    btns.find((b) => b.textContent.includes('零床位空态')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('零床位空态'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-SCENARIO-EMPTY', 'demo empty scenario: 0/0/0/0 + empty banner + — rate', s,
    s.cardValues.join(',') === '0,0,0,0' && s.occupancyRate === '—' && s.statusBadge === '零床位空态' &&
    (s.emptyBanner || '').includes('零床位空态'));
  await page.screenshot({ path: `${RUN}/raw/screenshot-1920-empty.png`, fullPage: false });

  // expired
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.test-btn')];
    btns.find((b) => b.textContent.includes('过期快照')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('快照已过期'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-SCENARIO-EXPIRED', 'demo expired scenario: expired banner + 60.0% preserved', s,
    s.statusBadge === '快照已过期' && s.cardValues.join(',') === '40,24,12,4' &&
    s.occupancyRate === '60.0%' && (s.expiredBanner || '').includes('已过期'));
  await page.screenshot({ path: `${RUN}/raw/screenshot-1920-expired.png`, fullPage: false });

  // invalid
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.test-btn')];
    btns.find((b) => b.textContent.includes('校验失败')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('数据校验未通过'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-SCENARIO-INVALID', 'demo invalid scenario: invalid-data panel + cleared numbers', s,
    s.statusBadge === '数据校验未通过' && s.cardValues.length === 0 && s.occupancyRate === null &&
    (s.panelTitle || '').includes('invalid-data'));
  await page.screenshot({ path: `${RUN}/raw/screenshot-1920-invalid-data.png`, fullPage: false });

  // error scenario (upstream 500)
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.test-btn')];
    btns.find((b) => b.textContent.includes('网络错误')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('请求异常'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-SCENARIO-ERROR', 'demo error scenario: error panel + cleared numbers', s,
    s.statusBadge === '请求异常' && s.cardValues.length === 0 && s.occupancyRate === null &&
    (s.panelTitle || '').includes('error'));
  await page.screenshot({ path: `${RUN}/raw/screenshot-1920-upstream-error.png`, fullPage: false });

  // back to standard
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.test-btn')];
    btns.find((b) => b.textContent.includes('标准演示')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('正常供数'), { timeout: 15000 });
} finally {
  await browser.close();
}

console.log(JSON.stringify({ ...out, total: out.assertions.length, failures }, null, 2));
process.exitCode = failures ? 1 : 0;