// DASH-NURSE-PHASE2-001 独立审计浏览器探针（独立编写，不复用实施者验证脚本）
// 用法：需 dev:api(3100) 与 vite(5174) 运行中。1920×1080 视口。
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const VITE = process.env.AUDIT_VITE_URL || 'http://localhost:5174';
const OUT = resolve(__dirname, '../raw/browser-probe.out.json');
const SHOT = resolve(__dirname, '../screenshots');

const results = [];
const consoleErrors = [];
let historyRequests = [];
let historyResponses = [];
let bedListResponses = [];

function assert(id, name, condition, detail) {
  results.push({ check: id, assertion: name, pass: Boolean(condition), detail: detail ?? null });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(page, path) {
  await page.goto(`${VITE}${path}`, { waitUntil: 'networkidle0', timeout: 45000 });
  await sleep(900);
}
async function dataRowCount(page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('.history-table .history-row'))
      .filter((el) => !el.classList.contains('history-head-row')).length);
}
async function clickTab(page, text) {
  await page.evaluate((t) => {
    const el = Array.from(document.querySelectorAll('.ws-tab')).find((x) => x.textContent.includes(t));
    if (el) el.click();
  }, text);
  await sleep(400);
}
async function clickRange(page, label) {
  await page.evaluate((l) => {
    const el = Array.from(document.querySelectorAll('.range-btn')).find((x) => x.textContent.trim() === l);
    if (el) el.click();
  }, label);
  await sleep(900);
}
async function clickBedRow(page, bedNum) {
  await page.evaluate((n) => {
    const el = Array.from(document.querySelectorAll('.bed-row')).find((x) => x.textContent.includes(n));
    if (el) el.click();
  }, bedNum);
  await sleep(1200);
}
async function shot(page, name) {
  await page.screenshot({ path: resolve(SHOT, name) });
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080'],
    defaultViewport: { width: 1920, height: 1080 },
  });
  const page = await browser.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${String(e)}`));
  page.on('request', (r) => { if (r.url().includes('observation-history')) historyRequests.push(r.url()); });
  page.on('response', (r) => {
    if (r.url().includes('observation-history')) historyResponses.push({ url: r.url(), status: r.status() });
    if (r.url().includes('bed-list')) bedListResponses.push({ url: r.url(), status: r.status() });
  });

  // ---------- Phase 1 回归锚点 + HIST-001 默认页签 ----------
  await open(page, '/nurse?bed=201');
  const bedCount = await page.$$eval('.bed-row', (els) => els.length);
  assert('PH1-REG', '床位列表 21 行（Phase 1 回归）', bedCount === 21, { bedCount });
  const tabs = await page.$$eval('.ws-tab', (els) => els.map((e) => ({
    text: e.textContent.trim(), active: e.classList.contains('is-active'), disabled: e.disabled,
  })));
  assert('HIST-001', '页签条三页签：当前观察默认激活、历史观察可点、待办任务禁用',
    tabs.length === 3 && tabs[0].text.includes('当前观察') && tabs[0].active === true
    && tabs[1].text.includes('历史观察') && tabs[1].disabled === false
    && tabs[2].text.includes('待办任务') && tabs[2].disabled === true,
    { tabs });
  const vital = await page.$$eval('.vital-value', (els) => els.map((e) => e.textContent.trim()));
  assert('PH1-REG', '当前观察卡片心率 72（Phase 1 回归）', vital.length > 0 && vital[0].includes('72'), { vital: vital.slice(0, 4) });
  const historyBtn = await page.$eval('.wbtn-history', (e) => ({ disabled: e.disabled, text: e.textContent }));
  assert('HIST-001', '工作流「历史观察回查」按钮已激活（非禁用）', historyBtn.disabled === false, { historyBtn });

  // ---------- HIST-001 历史页签默认 24h 48 行 ----------
  await clickTab(page, '历史观察');
  await page.waitForSelector('.history-panel', { timeout: 15000 });
  await sleep(1500);
  let rows = await dataRowCount(page);
  const meta = await page.$eval('.history-meta', (e) => e.textContent);
  const headRow = await page.$eval('.history-head-row', (e) => e.textContent);
  const firstTime = await page.evaluate(() =>
    document.querySelector('.history-table .history-row:not(.history-head-row) .c-time')?.textContent);
  assert('HIST-001', '历史页签默认 24h 渲染 48 行倒序、表头六列、时间精确到秒',
    rows === 48 && meta.includes('48') && meta.includes('24h') && meta.includes('倒序')
    && /采样时间/.test(headRow) && /心率/.test(headRow) && /血氧/.test(headRow) && /体温/.test(headRow) && /血压/.test(headRow) && /数据质量/.test(headRow)
    && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(firstTime ?? ''),
    { rows, meta: meta.slice(0, 80), firstTime });
  await shot(page, 'hist001-24h-48rows.png');

  // ---------- HIST-002 三档范围切换 ----------
  await clickRange(page, '72h');
  rows = await dataRowCount(page);
  assert('HIST-002', '切换 72h → 144 行', rows === 144, { rows });
  await shot(page, 'hist002-range-72h.png');
  await clickRange(page, '6h');
  rows = await dataRowCount(page);
  assert('HIST-002', '切换 6h → 12 行', rows === 12, { rows });
  await clickRange(page, '24h');
  rows = await dataRowCount(page);
  assert('HIST-002', '切回 24h → 48 行', rows === 48, { rows });

  // ---------- HIST-001/002 异常视觉提示（P004 床位 204） ----------
  await open(page, '/nurse?bed=204');
  await clickTab(page, '历史观察');
  await page.waitForSelector('.history-panel', { timeout: 15000 });
  await sleep(1500);
  rows = await dataRowCount(page);
  const abnormalRows = await page.$$eval('.history-table .history-row.is-abnormal', (els) => els.length);
  assert('HIST-001', 'P004 历史行全部带异常视觉提示（心率走廊 >100）', rows === 48 && abnormalRows === 48, { rows, abnormalRows });
  await shot(page, 'hist001-abnormal-p004.png');

  // ---------- HIST-003 空态 ----------
  await open(page, '/nurse?bed=202');
  await clickTab(page, '历史观察');
  await page.waitForSelector('.history-panel', { timeout: 15000 });
  await sleep(1500);
  let emptyText = await page.$eval('.history-empty .empty-text', (e) => e.textContent.trim());
  rows = await dataRowCount(page);
  assert('HIST-003', '未绑定对象（202）：显示「该对象暂未绑定健康守护仪」且 0 行',
    rows === 0 && emptyText.includes('该对象暂未绑定健康守护仪'), { emptyText, rows });
  await shot(page, 'hist003-unbound-202.png');

  await open(page, '/nurse?bed=203');
  await clickTab(page, '历史观察');
  await page.waitForSelector('.history-panel', { timeout: 15000 });
  await sleep(1500);
  emptyText = await page.$eval('.history-empty .empty-text', (e) => e.textContent.trim());
  rows = await dataRowCount(page);
  assert('HIST-003', '范围内无采样对象（203）：显示「该时间范围内暂无历史观察」且 0 行',
    rows === 0 && emptyText.includes('该时间范围内暂无历史观察'), { emptyText, rows });
  await shot(page, 'hist003-nosamples-203.png');

  // ---------- HIST-005 切床页签保持 + 请求对象随动 + 全部 space=demo ----------
  await open(page, '/nurse?bed=201');
  await clickTab(page, '历史观察');
  await page.waitForSelector('.history-panel', { timeout: 15000 });
  await sleep(1200);
  const before = historyRequests.length;
  await clickBedRow(page, '204');
  const kept = await page.$('.history-panel');
  rows = await dataRowCount(page);
  const newReqs = historyRequests.slice(before);
  assert('HIST-005', '切换床位后历史页签保持并请求新对象历史',
    kept !== null && rows === 48 && newReqs.some((u) => u.includes('DEMO-P004')),
    { kept: kept !== null, rows, newReqs: newReqs.slice(-3) });
  assert('HIST-005', '页面全部历史请求均 space=demo（无真实空间混入）',
    historyRequests.length > 0 && historyRequests.every((u) => /space=demo(&|$)/.test(u)),
    { total: historyRequests.length, nonDemo: historyRequests.filter((u) => !/space=demo(&|$)/.test(u)) });

  // ---------- HIST-004 供数故障 UI（请求拦截 503：正常页面加载历史后故障，验证清空+重试） ----------
  await open(page, '/nurse?bed=201');
  await clickTab(page, '历史观察');
  await page.waitForSelector('.history-panel', { timeout: 15000 });
  await sleep(1500);
  let rowsBeforeErr = await dataRowCount(page);
  // 拦截：后续 observation-history 一律 503（错误协议体）
  await page.setRequestInterception(true);
  const errHandler = async (req) => {
    if (req.url().includes('observation-history')) {
      await req.respond({
        status: 503,
        contentType: 'application/json; charset=utf-8',
        headers: { 'Cache-Control': 'no-store' },
        body: JSON.stringify({ kind: 'error', code: 'SERVICE_UNAVAILABLE', message: '数据加载失败', requestId: 'audit-simulated-503' }),
      });
    } else {
      await req.continue();
    }
  };
  page.on('request', errHandler);
  await page.evaluate(() => { document.querySelector('.refresh-btn')?.click(); });
  await sleep(1800);
  const errText = await page.$eval('.history-error .error-text', (e) => e.textContent.trim()).catch(() => null);
  rows = await dataRowCount(page);
  const retry = await page.$('.retry-btn');
  assert('HIST-004', '供数故障：显示「数据加载失败」、旧列表清空（不以旧缓存冒充）、提供重试',
    errText === '数据加载失败' && rows === 0 && retry !== null && rowsBeforeErr === 48,
    { errText, rowsBeforeErr, rowsAfterError: rows, hasRetry: retry !== null });
  await shot(page, 'hist004-error.png');
  // 重试仍拦截 → 保持故障态；解除拦截后重试 → 恢复 48 行（重试路径闭环）
  await page.evaluate(() => { document.querySelector('.retry-btn')?.click(); });
  await sleep(1200);
  const stillErr = await page.$eval('.history-error .error-text', (e) => e.textContent.trim()).catch(() => null);
  page.off('request', errHandler);
  await page.setRequestInterception(false);
  await sleep(300);
  await page.evaluate(() => { document.querySelector('.retry-btn')?.click(); });
  await sleep(1800);
  rows = await dataRowCount(page);
  assert('HIST-004', '重试路径闭环：故障解除后重试恢复 48 行',
    stillErr === '数据加载失败' && rows === 48, { duringRetryStillErr: stillErr, rowsAfterRecovery: rows });

  // ---------- HIST-004 快照过期标注（200 重放：validUntil 改写为过去） ----------
  await page.setRequestInterception(true);
  const expiredHandler = async (req) => {
    if (req.url().includes('observation-history')) {
      try {
        const r = await fetch(req.url());
        const body = await r.json();
        body.validUntil = new Date(Date.now() - 60 * 1000).toISOString();
        await req.respond({
          status: 200,
          contentType: 'application/json; charset=utf-8',
          headers: { 'Cache-Control': 'no-store' },
          body: JSON.stringify(body),
        });
      } catch (e) {
        req.abort();
      }
    } else {
      req.continue();
    }
  };
  page.on('request', expiredHandler);
  await open(page, '/nurse?bed=201');
  await clickTab(page, '历史观察');
  await page.waitForSelector('.history-panel', { timeout: 15000 });
  await sleep(1800);
  const banner = await page.$eval('.expired-banner', (e) => e.textContent.trim()).catch(() => null);
  rows = await dataRowCount(page);
  assert('HIST-004', '快照过期：列表保留 48 行并显示过期标注横幅（不静默清空/刷新）',
    banner !== null && banner.includes('快照已过期') && rows === 48, { banner: banner?.slice(0, 60), rows });
  await shot(page, 'hist004-expired-banner.png');
  page.off('request', expiredHandler);
  await page.setRequestInterception(false);

  // ---------- HIST-005 space=real 页面级（真实空间整页 503，无工作区/历史页签/任何演示历史行） ----------
  await open(page, '/nurse?bed=201&space=real');
  await sleep(1800);
  const bedList503 = bedListResponses.filter((r) => r.url.includes('space=real')).map((r) => r.status);
  const realRows = await dataRowCount(page).catch(() => 0);
  const realPanel = await page.$('.history-panel').catch(() => null);
  const realHistoryReqs = historyRequests.filter((u) => u.includes('space=real'));
  const bodyHasDemoHistory = await page.evaluate(() => document.body.innerText.includes('条采样记录'));
  assert('HIST-005', 'space=real 整页：床位列表 503、工作区与历史页签不渲染、无任何演示历史数据出现在真实空间视图',
    bedList503.length > 0 && bedList503.every((s) => s === 503) && realRows === 0 && realPanel === null && realHistoryReqs.length === 0 && bodyHasDemoHistory === false,
    { bedList503, realRows, panelRendered: realPanel !== null, realHistoryReqs: realHistoryReqs.length, bodyHasDemoHistory });

  // ---------- Phase 1 默认页签不回退（重开页面） ----------
  await open(page, '/nurse?bed=201');
  const defaultTab = await page.$eval('.ws-tab.is-active', (e) => e.textContent.trim()).catch(() => null);
  assert('HIST-001', '重开页面默认页签仍为「当前观察」（Phase 1 行为不回退）', defaultTab === '当前观察', { defaultTab });

  const out = {
    ranAt: new Date().toISOString(),
    vite: VITE,
    results,
    pass: results.filter((r) => r.pass).length,
    fail: results.filter((r) => !r.pass).length,
    consoleErrors: consoleErrors.slice(0, 20),
    historyRequestsTotal: historyRequests.length,
  };
  writeFileSync(OUT, JSON.stringify(out, null, 2), 'utf-8');
  console.log(JSON.stringify({ pass: out.pass, fail: out.fail, failures: results.filter((r) => !r.pass).map((r) => `${r.check}:${r.assertion}`), consoleErrors: consoleErrors.length }, null, 2));
  await browser.close();
}

main().catch((e) => {
  console.error('BROWSER PROBE FATAL:', e);
  process.exit(1);
});
