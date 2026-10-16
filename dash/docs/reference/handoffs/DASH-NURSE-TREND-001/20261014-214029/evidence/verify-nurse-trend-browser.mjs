/**
 * DASH-NURSE-TREND-001 浏览器程序化验证（1920×1080）
 * 验证目标（任务包执行要求 5）：
 *   B1. TREND-001：历史页签三图渲染（心率/血氧/体温），24h 每图 48 点（path 47 段折线），
 *       时间轴左旧右新（轴标签 首≤末），异常点醒目圆点标记（P004 心率全 48 点异常）。
 *   B2. TREND-002：72h 切 144 点 / 6h 切 12 点（折线段数 143/11），范围按钮语义与文案不变。
 *   B3. TREND-003：未绑定（202）/无采样（203）→ 无趋势图、空态文案不变；
 *       供数故障 503 → 图随列表一并清空不冒充；快照过期 → 图与列表保留＋过期标注。
 *   B4. 回归：列表 48/144/12 行倒序、切床后页签不丢、全部历史请求 space=demo。
 * 运行前置：npm run dev:api（127.0.0.1:3100）、vite dev 5174（DASH_LOCAL_API_PORT=3100）
 * 产物：screenshot-trend-*.png × 6、browser-verification.json
 */
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5174';
const evidenceDir = fileURLToPath(new URL('.', import.meta.url));

const results = {
  meta: {
    command: 'node evidence/verify-nurse-trend-browser.mjs（前置：dev:api 3100 + vite 5174）',
    executedAt: new Date().toISOString(),
    viewport: '1920x1080',
    url: `${viteUrl}/nurse`,
  },
  networkRequests: [],
  assertions: [],
  dom: {},
};

function record(id, description, passed, details) {
  results.assertions.push({ id, description, passed: Boolean(passed), details: details ?? null });
  console.log(`${passed ? 'PASS' : 'FAIL'} [${id}] ${description}${details ? ' -> ' + JSON.stringify(details) : ''}`);
  if (!passed) {
    process.exitCode = 1;
  }
}

const dataRowCount = () => document.querySelectorAll('.history-row:not(.history-head-row)').length;

async function waitForRows(page, count, timeoutMs = 15000) {
  await page.waitForFunction((n) => document.querySelectorAll('.history-row:not(.history-head-row)').length === n, { timeout: timeoutMs }, count);
}

async function selectBed(page, bedNumber) {
  const clicked = await page.evaluate((n) => {
    const row = Array.from(document.querySelectorAll('.bed-row')).find((r) => {
      const num = r.querySelector('.bed-number')?.textContent?.trim();
      return num === n;
    });
    if (!row) return false;
    row.click();
    return true;
  }, bedNumber);
  if (!clicked) throw new Error(`bed ${bedNumber} not found`);
}

async function activeTabText(page) {
  return page.evaluate(() => document.querySelector('.ws-tab.is-active')?.textContent?.trim() ?? null);
}

function trendDom() {
  const charts = Array.from(document.querySelectorAll('.trend-chart'));
  return charts.map((c) => {
    const d = c.querySelector('.trend-svg path.trend-line')?.getAttribute('d') ?? '';
    const lCount = (d.match(/L/g) ?? []).length;
    const axisEls = Array.from(c.querySelectorAll('.trend-axis span'));
    const axis = axisEls.map((s) => s.textContent?.trim());
    const axisIso = axisEls.map((s) => s.getAttribute('data-iso'));
    return {
      label: c.querySelector('.trend-label')?.textContent?.trim(),
      unit: c.querySelector('.trend-unit')?.textContent?.trim(),
      domain: c.querySelector('.trend-domain')?.textContent?.trim(),
      pathPresent: d.length > 0,
      lineSegments: lCount,
      abnormalDots: c.querySelectorAll('.trend-dot-core').length,
      axisStart: axis[0] ?? null,
      axisEnd: axis[1] ?? null,
      axisStartMs: axisIso[0] ? Date.parse(axisIso[0]) : null,
      axisEndMs: axisIso[1] ? Date.parse(axisIso[1]) : null,
    };
  });
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--window-size=1920,1080', '--disable-gpu'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

  // 单一拦截处理器：null（放行）| 'fail503' | 'expired'（重放 200 但 validUntil 已过期）
  let interceptMode = null;
  let expiredBody = null;
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (url.includes('/observation-history')) {
      results.networkRequests.push(url);
      if (interceptMode === 'fail503') {
        req.respond({
          status: 503,
          contentType: 'application/json; charset=utf-8',
          headers: { 'Cache-Control': 'no-store' },
          body: JSON.stringify({
            kind: 'error',
            code: 'SERVICE_UNAVAILABLE',
            message: '数据加载失败',
            requestId: 'simulated-503-for-trend-verification',
          }),
        });
        return;
      }
      if (interceptMode === 'expired' && expiredBody) {
        req.respond({
          status: 200,
          contentType: 'application/json; charset=utf-8',
          headers: { 'Cache-Control': 'no-store' },
          body: expiredBody,
        });
        return;
      }
    }
    req.continue();
  });

  const shot = (name) =>
    page.screenshot({ path: join(evidenceDir, name), clip: { x: 0, y: 0, width: 1920, height: 1080 } });

  try {
    // ===== B1. TREND-001：三图渲染契约（P001 / 201 床，默认 24h）=====
    await page.goto(`${viteUrl}/nurse?bed=201`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForSelector('.vital-grid', { timeout: 15000 });
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.ws-tab')).find((t) => (t.textContent ?? '').includes('历史观察'))?.click();
    });
    await page.waitForSelector('.history-panel', { timeout: 15000 });
    await waitForRows(page, 48);
    await new Promise((r) => setTimeout(r, 300));

    const trend24 = await page.evaluate(trendDom);
    results.dom.trendDefault24h = trend24;
    record('TREND001-THREE-CHARTS', '三图渲染：心率/血氧/体温三个独立 SVG 小图', trend24.length === 3 && trend24.map((c) => c.label).join(',') === '心率,血氧,体温', trend24.map((c) => c.label));
    record('TREND001-POINTS-48', '默认 24h 各图 48 点（折线 47 段）', trend24.every((c) => c.pathPresent && c.lineSegments === 47), trend24.map((c) => c.lineSegments));
    record(
      'TREND001-AXIS-OLD-TO-NEW',
      '时间轴左旧右新：轴起点时间 ≤ 终点时间（跨午夜按真值比较），与列表倒序互补',
      trend24.every(
        (c) =>
          typeof c.axisStartMs === 'number' &&
          typeof c.axisEndMs === 'number' &&
          c.axisStartMs <= c.axisEndMs &&
          /^\d{2}:\d{2}$/.test(c.axisStart ?? '')
      ),
      trend24.map((c) => `${c.axisStart}->${c.axisEnd}`)
    );
    record('TREND001-DOMAIN-LABEL', '各图含自身值域标注（min ~ max）', trend24.every((c) => /-?\d+(\.\d+)? ~ -?\d+(\.\d+)?/.test(c.domain ?? '')), trend24.map((c) => c.domain));
    await shot('screenshot-trend-normal-1920x1080.png');
    console.log('saved screenshot-trend-normal-1920x1080.png');

    // ===== B1b. 异常点醒目标记（P004 / 204 床，心率全 48 点 >100）＋ 切床页签不丢 =====
    await selectBed(page, '204');
    await waitForRows(page, 48);
    const trendAbn = await page.evaluate(trendDom);
    results.dom.trendAbnormalP004 = trendAbn;
    record('TREND001-ABNORMAL-DOTS', 'P004 异常点醒目圆点标记：心率图 48 个异常点，其余两图 0', trendAbn[0].abnormalDots === 48 && trendAbn[1].abnormalDots === 0 && trendAbn[2].abnormalDots === 0, trendAbn.map((c) => c.abnormalDots));
    record('TREND003-TAB-KEPT-ON-BED-SWITCH', '切换床位后历史页签保持（趋势图随新对象重载）', (await activeTabText(page))?.includes('历史观察'), { activeTab: await activeTabText(page) });
    await shot('screenshot-trend-abnormal-1920x1080.png');
    console.log('saved screenshot-trend-abnormal-1920x1080.png');

    // ===== B2. TREND-002：范围切换联动 =====
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '72h')?.click();
    });
    await waitForRows(page, 144);
    const trend72 = await page.evaluate(trendDom);
    results.dom.trend72h = trend72;
    record('TREND002-RANGE-72H', '切换 72h：三图同步 144 点（143 段），无残留旧序列', trend72.every((c) => c.lineSegments === 143), trend72.map((c) => c.lineSegments));
    await shot('screenshot-trend-range-72h-1920x1080.png');
    console.log('saved screenshot-trend-range-72h-1920x1080.png');

    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '6h')?.click();
    });
    await waitForRows(page, 12);
    const trend6 = await page.evaluate(trendDom);
    results.dom.trend6h = trend6;
    record('TREND002-RANGE-6H', '切换 6h：三图同步 12 点（11 段）', trend6.every((c) => c.lineSegments === 11), trend6.map((c) => c.lineSegments));

    // 范围按钮语义与文案零变化（6h/24h/72h + 刷新）
    const rangeBtns = await page.evaluate(() => Array.from(document.querySelectorAll('.range-btn')).map((b) => b.textContent?.trim()));
    record('TREND002-RANGE-SEMANTICS-UNCHANGED', '范围选择器语义与文案零变化（6h/24h/72h）', rangeBtns.join(',') === '6h,24h,72h', rangeBtns);

    // 切回 24h，回归基准
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '24h')?.click();
    });
    await waitForRows(page, 48);

    // ===== B3a. 未绑定（202）：无图、空态文案不变 =====
    await selectBed(page, '202');
    await page.waitForFunction(() => (document.querySelector('.history-empty .empty-text')?.textContent ?? '').includes('暂未绑定'), { timeout: 15000 });
    const unbound = await page.evaluate(() => ({
      text: document.querySelector('.history-empty .empty-text')?.textContent?.trim(),
      charts: document.querySelectorAll('.trend-chart').length,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.unbound = unbound;
    record('TREND003-UNBOUND-NO-CHART', '未绑定对象：不渲染趋势图，空态文案「该对象暂未绑定健康守护仪」不变', unbound.charts === 0 && unbound.text === '该对象暂未绑定健康守护仪' && unbound.rows === 0, unbound);
    await shot('screenshot-trend-empty-unbound-1920x1080.png');
    console.log('saved screenshot-trend-empty-unbound-1920x1080.png');

    // ===== B3b. 无采样（203）：无图、空态文案不变 =====
    await selectBed(page, '203');
    await page.waitForFunction(() => (document.querySelector('.history-empty .empty-text')?.textContent ?? '').includes('暂无历史观察'), { timeout: 15000 });
    const nosample = await page.evaluate(() => ({
      text: document.querySelector('.history-empty .empty-text')?.textContent?.trim(),
      charts: document.querySelectorAll('.trend-chart').length,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.noSamples = nosample;
    record('TREND003-NOSAMPLES-NO-CHART', '范围内无采样对象：不渲染趋势图，空态文案「该时间范围内暂无历史观察」不变', nosample.charts === 0 && nosample.text === '该时间范围内暂无历史观察' && nosample.rows === 0, nosample);

    // ===== B3c. 供数故障 503：图随列表一并清空，不以旧缓存冒充 =====
    interceptMode = 'fail503';
    await selectBed(page, '201');
    await page.waitForFunction(() => (document.querySelector('.history-error .error-text')?.textContent ?? '').trim() === '数据加载失败', { timeout: 15000 });
    const errState = await page.evaluate(() => ({
      text: document.querySelector('.history-error .error-text')?.textContent?.trim(),
      charts: document.querySelectorAll('.trend-chart').length,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.errorState = errState;
    record('TREND003-ERROR-CLEARED', '供数故障：趋势图与列表一并清空（0 图 0 行），不以旧缓存冒充', errState.charts === 0 && errState.rows === 0 && errState.text === '数据加载失败', errState);
    await shot('screenshot-trend-error-1920x1080.png');
    console.log('saved screenshot-trend-error-1920x1080.png');

    // ===== B3d. 快照过期：图与列表保留＋过期标注 =====
    interceptMode = null;
    const sample = await page.evaluate(async () => {
      const res = await fetch('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h');
      return res.json();
    });
    expiredBody = JSON.stringify({ ...sample, validUntil: new Date(Date.now() - 60 * 1000).toISOString() });
    interceptMode = 'expired';
    await page.evaluate(() => {
      document.querySelector('.history-error .retry-btn')?.click();
    });
    await page.waitForFunction(() => document.querySelectorAll('.history-row:not(.history-head-row)').length === 48, { timeout: 15000 });
    await page.waitForSelector('.expired-banner', { timeout: 15000 });
    const expired = await page.evaluate(() => ({
      banner: document.querySelector('.expired-banner')?.textContent?.trim() ?? null,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
      charts: document.querySelectorAll('.trend-chart').length,
      chartSegs: Array.from(document.querySelectorAll('.trend-svg path.trend-line')).map((p) => (p.getAttribute('d')?.match(/L/g) ?? []).length),
    }));
    results.dom.expired = expired;
    record('TREND003-EXPIRED-KEPT', '快照过期：图表与列表一并保留（3 图各 48 点）＋「快照已过期」标注', expired.charts === 3 && expired.rows === 48 && expired.chartSegs.every((n) => n === 47) && (expired.banner ?? '').includes('快照已过期'), expired);
    await shot('screenshot-trend-expired-1920x1080.png');
    console.log('saved screenshot-trend-expired-1920x1080.png');
    interceptMode = null;

    // ===== B4. 回归：恢复真实供数后列表 48 行倒序；全部历史请求 space=demo =====
    await selectBed(page, '201');
    await waitForRows(page, 48);
    const listReg = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.history-row:not(.history-head-row)'));
      return {
        rowCount: rows.length,
        firstTime: rows[0]?.querySelector('.c-time')?.textContent?.trim(),
        lastTime: rows[rows.length - 1]?.querySelector('.c-time')?.textContent?.trim(),
        charts: document.querySelectorAll('.trend-chart').length,
      };
    });
    results.dom.listRegression = listReg;
    record('HIST-REGRESSION-ROWS', '回归：列表 48 行倒序（首行晚于末行，精确到秒）＋ 趋势图并存', listReg.rowCount === 48 && (listReg.firstTime ?? '') > (listReg.lastTime ?? '') && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(listReg.firstTime ?? ''), listReg);
    record(
      'TREND-ISOLATION-DEMO',
      '页面全部历史请求 space=demo（真实空间由接口测试证明 503）',
      results.networkRequests.filter((u) => u.includes('/observation-history')).every((u) => u.includes('space=demo')),
      results.networkRequests.filter((u) => u.includes('/observation-history'))
    );

    const failed = results.assertions.filter((a) => !a.passed);
    results.meta.summary = `${results.assertions.length - failed.length}/${results.assertions.length} 断言通过`;
    console.log(`\n${results.meta.summary}；截图 6 张已保存`);
  } finally {
    await browser.close();
    const { writeFileSync } = await import('node:fs');
    writeFileSync(join(evidenceDir, 'browser-verification.json'), JSON.stringify(results, null, 2), 'utf8');
    console.log('saved browser-verification.json');
  }
}

main().catch((err) => {
  console.error('Browser verification failed:', err);
  process.exitCode = 1;
});
