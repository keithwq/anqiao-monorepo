/**
 * DASH-NURSE-TREND-AUDIT-001 独立浏览器探针。
 * 自写 DOM 断言与截图；不执行被审报告脚本。视觉不做图像内容判断。
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const shotDir = resolve(here, '../screenshots');
const outPath = resolve(here, `../raw/${process.env.AUDIT_BROWSER_OUT || 'browser-probe.out.json'}`);
mkdirSync(shotDir, { recursive: true });

const WEB = process.env.AUDIT_WEB_BASE || 'http://127.0.0.1:5176';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const results = [];
function push(id, assertion, pass, detail) {
  results.push({ id, assertion, pass, detail });
}

async function shot(page, name) {
  const file = resolve(shotDir, name);
  await page.screenshot({ path: file, fullPage: false });
  return `docs/reference/audits/DASH-NURSE-TREND-AUDIT-001/20261014-234836/evidence/screenshots/${name}`;
}

async function openHistory(page, bed) {
  await page.goto(`${WEB}/?board=nurse&space=demo&bed=${encodeURIComponent(bed)}`, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForSelector('.workspace-tabs', { timeout: 15000 });
  await page.click('button.ws-tab:nth-of-type(2)');
  await page.waitForFunction(() => {
    const panel = document.querySelector('.history-panel');
    return Boolean(panel) && !panel.querySelector('.history-skeleton');
  }, { timeout: 15000 });
}

async function chartSnapshot(page) {
  return page.evaluate(() => {
    const charts = [...document.querySelectorAll('.trend-chart')].map((el) => {
      const path = el.querySelector('path.trend-line')?.getAttribute('d') ?? '';
      return {
        label: el.querySelector('.trend-label')?.textContent?.trim() ?? '',
        unit: el.querySelector('.trend-unit')?.textContent?.trim() ?? '',
        domain: el.querySelector('.trend-domain')?.textContent?.trim() ?? '',
        axis: [...el.querySelectorAll('.trend-axis span')].map((s) => ({ text: s.textContent?.trim() ?? '', iso: s.getAttribute('data-iso') })),
        rings: el.querySelectorAll('circle.trend-dot-ring').length,
        cores: el.querySelectorAll('circle.trend-dot-core').length,
        moves: (path.match(/M/g) ?? []).length,
        lines: (path.match(/L/g) ?? []).length,
      };
    });
    const rows = [...document.querySelectorAll('.history-row:not(.history-head-row)')];
    return {
      chartCount: charts.length,
      charts,
      rowCount: rows.length,
      meta: document.querySelector('.history-meta')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      rangeButtons: [...document.querySelectorAll('.range-btn')].map((b) => ({ text: b.textContent?.trim() ?? '', active: b.classList.contains('is-active') })),
      empty: document.querySelector('.empty-text')?.textContent?.trim() ?? '',
      error: document.querySelector('.error-text')?.textContent?.trim() ?? '',
      expired: document.querySelector('.expired-banner')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      activeTab: document.querySelector('.ws-tab.is-active')?.textContent?.replace(/\s+/g, '') ?? '',
      sub: document.querySelector('.history-sub')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    };
  });
}

async function clickRange(page, label) {
  await page.evaluate((text) => {
    const btn = [...document.querySelectorAll('.range-btn')].find((b) => (b.textContent || '').trim() === text);
    if (btn) btn.click();
  }, label);
  await page.waitForFunction((text) => {
    const active = document.querySelector('.range-btn.is-active');
    const panel = document.querySelector('.history-panel');
    return Boolean(active && panel) && (active.textContent || '').trim() === text && !panel.querySelector('.history-skeleton');
  }, { timeout: 15000 }, label);
}

function installHistoryRewrite(page, mutate) {
  page.removeAllListeners('request');
  page.on('request', async (req) => {
    if (!req.url().includes('/observation-history')) {
      req.continue();
      return;
    }
    try {
      const upstream = await fetch(req.url());
      const data = await upstream.json();
      mutate(data);
      req.respond({ status: upstream.status, contentType: 'application/json', body: JSON.stringify(data) });
    } catch (error) {
      req.respond({ status: 599, contentType: 'application/json', body: JSON.stringify({ message: String(error) }) });
    }
  });
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--disable-gpu', '--no-first-run'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  await page.setRequestInterception(true);
  page.on('request', (req) => req.continue());

  await openHistory(page, '201');
  let snap = await chartSnapshot(page);
  const normalShot = await shot(page, 'trend-001-normal-24h-1920x1080.png');
  const leftOld = snap.charts.every((c) => c.axis.length === 2 && c.axis[0].iso && c.axis[1].iso && Date.parse(c.axis[0].iso) < Date.parse(c.axis[1].iso));
  push('TREND-001', '201/P001 三 SVG，24h 各 47 段，轴 ISO 左旧右新，列表 48 行', snap.chartCount === 3 && snap.charts.map((c) => `${c.label}${c.unit}`).join(',') === '心率bpm,血氧%,体温°C' && snap.charts.every((c) => c.lines === 47 && c.moves === 1) && leftOld && snap.rowCount === 48, { labels: snap.charts.map((c) => c.label), lines: snap.charts.map((c) => c.lines), axis: snap.charts.map((c) => c.axis), rowCount: snap.rowCount, screenshot: normalShot });

  await clickRange(page, '72h');
  snap = await chartSnapshot(page);
  const shot72 = await shot(page, 'trend-002-range-72h-1920x1080.png');
  push('TREND-002-72h', '72h 三图各 143 段、列表 144 行、按钮文案 6h/24h/72h', snap.charts.every((c) => c.lines === 143) && snap.rowCount === 144 && snap.rangeButtons.map((b) => b.text).join(',') === '6h,24h,72h', { lines: snap.charts.map((c) => c.lines), rowCount: snap.rowCount, buttons: snap.rangeButtons, axis: snap.charts[0]?.axis, screenshot: shot72 });

  await clickRange(page, '6h');
  snap = await chartSnapshot(page);
  const shot6 = await shot(page, 'trend-002-range-6h-1920x1080.png');
  push('TREND-002-6h', '6h 三图各 11 段、列表 12 行，6h 按钮激活', snap.charts.every((c) => c.lines === 11 && c.moves === 1) && snap.rowCount === 12 && snap.rangeButtons.find((b) => b.text === '6h')?.active === true, { lines: snap.charts.map((c) => c.lines), rowCount: snap.rowCount, buttons: snap.rangeButtons, axis: snap.charts[0]?.axis, screenshot: shot6 });

  await clickRange(page, '24h');
  snap = await chartSnapshot(page);
  push('TREND-002-back-24h', '回到 24h 后恢复 47 段 / 48 行', snap.charts.every((c) => c.lines === 47) && snap.rowCount === 48, { lines: snap.charts.map((c) => c.lines), rowCount: snap.rowCount });

  await openHistory(page, '204');
  snap = await chartSnapshot(page);
  const shotAbn = await shot(page, 'trend-001-abnormal-p004-1920x1080.png');
  push('TREND-001-abnormal', '204/P004 心率 48 个异常标记，血氧与体温 0', snap.charts.find((c) => c.label === '心率')?.rings === 48 && snap.charts.find((c) => c.label === '血氧')?.rings === 0 && snap.charts.find((c) => c.label === '体温')?.rings === 0 && snap.rowCount === 48, { rings: snap.charts.map((c) => ({ label: c.label, rings: c.rings, cores: c.cores })), screenshot: shotAbn });

  await openHistory(page, '202');
  snap = await chartSnapshot(page);
  const shotUnbound = await shot(page, 'trend-003-unbound-202-1920x1080.png');
  push('TREND-003-unbound', '202 未绑定无图，文案不变', snap.chartCount === 0 && snap.rowCount === 0 && snap.empty === '该对象暂未绑定健康守护仪', { empty: snap.empty, screenshot: shotUnbound });

  await openHistory(page, '203');
  snap = await chartSnapshot(page);
  const shotNone = await shot(page, 'trend-003-no-samples-203-1920x1080.png');
  push('TREND-003-no-samples', '203 无采样无图，文案不变', snap.chartCount === 0 && snap.rowCount === 0 && snap.empty === '该时间范围内暂无历史观察', { empty: snap.empty, screenshot: shotNone });

  page.removeAllListeners('request');
  page.on('request', (req) => {
    if (req.url().includes('/observation-history')) {
      req.respond({ status: 503, contentType: 'application/json', body: JSON.stringify({ kind: 'error', code: 'SERVICE_UNAVAILABLE', message: '数据加载失败', requestId: 'audit-injected' }) });
      return;
    }
    req.continue();
  });
  await openHistory(page, '201');
  snap = await chartSnapshot(page);
  const shotErr = await shot(page, 'trend-003-error-1920x1080.png');
  push('TREND-003-error', '503 后无图无列表，文案为数据加载失败', snap.chartCount === 0 && snap.rowCount === 0 && snap.error === '数据加载失败', { error: snap.error, screenshot: shotErr });

  installHistoryRewrite(page, (data) => {
    if (data && typeof data === 'object') data.validUntil = '2000-01-01T00:00:00.000Z';
  });
  await openHistory(page, '201');
  snap = await chartSnapshot(page);
  const shotExp = await shot(page, 'trend-003-expired-1920x1080.png');
  push('TREND-003-expired', '过期后三图与 48 行保留并标注快照已过期', snap.chartCount === 3 && snap.charts.every((c) => c.lines === 47) && snap.rowCount === 48 && snap.expired.includes('快照已过期'), { expired: snap.expired, lines: snap.charts.map((c) => c.lines), rowCount: snap.rowCount, screenshot: shotExp });

  await openHistory(page, '204');
  const before = await chartSnapshot(page);
  const clicked = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll('*')];
    const hit = nodes.find((n) => n.childElementCount === 0 && (n.textContent || '').trim() === '201');
    const clickable = hit?.closest('button, [role="button"], li, .bed-card, .bed-item') || hit;
    if (!clickable) return false;
    clickable.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return true;
  });
  await page.waitForFunction(() => {
    const sub = document.querySelector('.history-sub')?.textContent || '';
    const tab = document.querySelector('.ws-tab.is-active')?.textContent || '';
    return sub.includes('201') && tab.includes('历史观察') && document.querySelectorAll('circle.trend-dot-ring').length === 0 && !document.querySelector('.history-skeleton');
  }, { timeout: 15000 });
  const after = await chartSnapshot(page);
  const shotSwitch = await shot(page, 'trend-003-switch-bed-1920x1080.png');
  push('TREND-003-switch-bed', '页内从 204 点到 201：历史页签保持，心率异常点 48→0，列表 48 行', clicked && before.charts.find((c) => c.label === '心率')?.rings === 48 && after.activeTab.includes('历史观察') && after.sub.includes('201') && after.charts.find((c) => c.label === '心率')?.rings === 0 && after.rowCount === 48, {
    clicked,
    before: { sub: before.sub, rings: before.charts.map((c) => c.rings), activeTab: before.activeTab },
    after: { sub: after.sub, rings: after.charts.map((c) => c.rings), activeTab: after.activeTab, rowCount: after.rowCount },
    screenshot: shotSwitch,
  });

  const order = await page.evaluate(() => {
    const times = [...document.querySelectorAll('.history-row:not(.history-head-row) .c-time')].map((n) => (n.textContent || '').trim());
    let desc = true;
    for (let i = 1; i < times.length; i += 1) if (times[i - 1] <= times[i]) desc = false;
    return { count: times.length, first: times[0] ?? '', last: times.at(-1) ?? '', desc };
  });
  push('HIST-001', '切床后列表 48 行且时间文本倒序', order.count === 48 && order.desc, order);
} catch (error) {
  push('PROBE', '浏览器探针异常', false, { message: error instanceof Error ? error.stack || error.message : String(error) });
} finally {
  await browser.close();
}

const summary = {
  ranAt: new Date().toISOString(),
  web: WEB,
  viewport: '1920x1080',
  visualJudgement: '截图只落盘，审计会话不做图像内容判断',
  passed: results.filter((r) => r.pass).length,
  failed: results.filter((r) => !r.pass).map((r) => r.id),
  results,
};
writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ outPath, passed: summary.passed, failed: summary.failed }, null, 2));
if (summary.failed.length) process.exitCode = 1;
