// Independent audit browser verification - PHASE 1 (normal API mode)
// Verifies: real network request hit, rendered 40/24/12/4 & 60.0%, demo->real clears,
// demo restored, both viewports. Scenarios + backend-stopped handled in separate phases.
import puppeteer from 'puppeteer-core';

const CHROME = process.env.AUDIT_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = process.env.AUDIT_VITE_URL || 'http://localhost:5173';
const RUN = process.env.AUDIT_RUN_DIR;

const out = { phase: 'normal-mode', runAt: new Date().toISOString(), assertions: [], networkEvents: [], errors: [] };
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
    return {
      title: document.title,
      institution: text('.institution-tag'),
      sourceBadge: text('.source-tag'),
      statusBadge: text('.status-tag'),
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
  page.on('response', (res) => {
    const url = res.url();
    if (url.includes('/api/dash/hall-overview')) {
      const key = `${res.request().method()} ${url} ${res.status()}`;
      out.networkEvents.push({ method: res.request().method(), url, status: res.status() });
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
  await page.screenshot({ path: `${RUN}/raw/screenshot-1920-demo.png`, fullPage: false });

  // switch to real
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.toggle-btn')];
    btns.find((b) => b.textContent.includes('真实数据')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('未接入'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-1920-REAL', '1920x1080 switch real: cleared cards + not-connected panel', s,
    s.cardValues.length === 0 && s.occupancyRate === null && s.statusBadge === '未接入' &&
    s.panelTitle === '真实数据未接入' && s.sourceBadge.includes('真实来源') && s.institution.includes('未连接机构'));
  await page.screenshot({ path: `${RUN}/raw/screenshot-1920-real-not-connected.png`, fullPage: false });

  // back to demo
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.toggle-btn')];
    btns.find((b) => b.textContent.includes('演示数据')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('正常供数'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-1920-DEMO-RESTORED', '1920x1080 demo restored after real switch', s,
    s.cardValues.join(',') === '40,24,12,4' && s.occupancyRate === '60.0%' && s.statusBadge === '正常供数');

  // ---- 1280x720 ----
  await page.setViewport({ width: 1280, height: 720 });
  await page.reload({ waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('正常供数'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-1280-DEMO', '1280x720 demo: 40/24/12/4 + 60.0% + ready', s,
    s.cardValues.join(',') === '40,24,12,4' && s.occupancyRate === '60.0%' && s.statusBadge === '正常供数' &&
    s.scrollWidth === s.clientWidth && s.scrollHeight <= s.clientHeight);
  await page.screenshot({ path: `${RUN}/raw/screenshot-1280-demo.png`, fullPage: false });

  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('.toggle-btn')];
    btns.find((b) => b.textContent.includes('真实数据')).click();
  });
  await page.waitForFunction(() => document.querySelector('.status-tag')?.textContent.includes('未接入'), { timeout: 15000 });
  s = await snapshotState(page);
  rec('BROWSER-1280-REAL', '1280x720 switch real: cleared cards + not-connected panel', s,
    s.cardValues.length === 0 && s.occupancyRate === null && s.statusBadge === '未接入' &&
    s.panelTitle === '真实数据未接入');
  await page.screenshot({ path: `${RUN}/raw/screenshot-1280-real-not-connected.png`, fullPage: false });
} finally {
  await browser.close();
}

console.log(JSON.stringify({ ...out, total: out.assertions.length, failures }, null, 2));
process.exitCode = failures ? 1 : 0;