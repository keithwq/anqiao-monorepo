/**
 * DASH-NURSE-BP-TREND-001 浏览器程序化验证（Chrome 1920×1080）
 * 验证目标（任务包执行要求 5）：
 *   B1. BP-001：历史页签血压双值趋势渲染——收缩压/舒张压两条独立 SVG 折线卡片，
 *       默认 24h 各 48 点（47 段折线）、单位 mmHg、各自值域标注、时间轴左旧右新；
 *       与既有三指标图并存（3+2=5 图）。
 *   B2. BP-002：6h/24h/72h 三档切换 → 12/48/144 点（折线段数 11/47/143），
 *       范围按钮语义与文案不变。
 *   B3. BP-003：非法/缺失血压值跳点不连线（注入合成载荷）；异常标记（注入合成载荷，
 *       分序列独立判定）；未绑定/无采样空态无图；供数故障清空；快照过期保留＋标注；
 *       切床随动页签不丢。
 *   B4. 回归：列表 48 行倒序、5 图并存、全部历史请求 space=demo。
 * 运行前置：npm run dev:api（127.0.0.1:3100）、vite dev 5174（DASH_LOCAL_API_PORT=3100）
 * 产物：screenshot-bp-*.png × 8、browser-verification.json
 */
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5174';
const evidenceDir = fileURLToPath(new URL('.', import.meta.url));

const results = {
  meta: {
    command: 'node evidence/verify-nurse-bp-trend-browser.mjs（前置：dev:api 3100 + vite 5174）',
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

/** 血压双图 DOM 摘要（bp-trend-charts 容器内两张 trend-chart 卡片）。 */
function bpTrendDom() {
  const cards = Array.from(document.querySelectorAll('.bp-trend-charts .trend-chart'));
  return cards.map((c) => {
    const d = c.querySelector('path.trend-line')?.getAttribute('d') ?? '';
    const axisEls = Array.from(c.querySelectorAll('.trend-axis span'));
    const axis = axisEls.map((s) => s.textContent?.trim());
    const axisIso = axisEls.map((s) => s.getAttribute('data-iso'));
    return {
      label: c.querySelector('.trend-label')?.textContent?.trim(),
      unit: c.querySelector('.trend-unit')?.textContent?.trim(),
      domain: c.querySelector('.trend-domain')?.textContent?.trim(),
      pathPresent: d.length > 0,
      mCount: (d.match(/M/g) ?? []).length,
      lineSegments: (d.match(/L/g) ?? []).length,
      abnormalDots: c.querySelectorAll('.trend-dot-core').length,
      axisStart: axis[0] ?? null,
      axisEnd: axis[1] ?? null,
      axisStartMs: axisIso[0] ? Date.parse(axisIso[0]) : null,
      axisEndMs: axisIso[1] ? Date.parse(axisIso[1]) : null,
    };
  });
}

/** 既有三指标图 DOM 摘要（trend-charts 容器内）。 */
function vitalTrendDom() {
  return Array.from(document.querySelectorAll('.trend-charts .trend-chart')).map((c) => ({
    label: c.querySelector('.trend-label')?.textContent?.trim(),
    lineSegments: (c.querySelector('path.trend-line')?.getAttribute('d')?.match(/L/g) ?? []).length,
  }));
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--window-size=1920,1080', '--disable-gpu'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

  // 单一拦截处理器：null（放行）| 'fail503' | 'inject'（重放 200 但替换 body）
  let interceptMode = null;
  let injectBody = null;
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
            requestId: 'simulated-503-for-bp-trend-verification',
          }),
        });
        return;
      }
      if (interceptMode === 'inject' && injectBody) {
        req.respond({
          status: 200,
          contentType: 'application/json; charset=utf-8',
          headers: { 'Cache-Control': 'no-store' },
          body: injectBody,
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

  /** 点击「刷新」强制重取当前范围（注入场景用；当前范围已为 24h 时点选按钮不触发请求）。 */
  async function refreshHistory(page) {
    await page.evaluate(() => {
      document.querySelector('.refresh-btn')?.click();
    });
    await waitForRows(page, 48);
    await new Promise((r) => setTimeout(r, 300));
  }

  try {
    // ===== B1. BP-001：血压双值趋势渲染（P001 / 201 床，默认 24h）=====
    await page.goto(`${viteUrl}/nurse?bed=201`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForSelector('.vital-grid', { timeout: 15000 });
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.ws-tab')).find((t) => (t.textContent ?? '').includes('历史观察'))?.click();
    });
    await page.waitForSelector('.history-panel', { timeout: 15000 });
    await waitForRows(page, 48);
    await new Promise((r) => setTimeout(r, 300));

    const bp24 = await page.evaluate(bpTrendDom);
    const vital24 = await page.evaluate(vitalTrendDom);
    results.dom.bpDefault24h = bp24;
    results.dom.vitalDefault24h = vital24;
    record('BP001-TWO-SERIES', '血压双图渲染：收缩压/舒张压两张独立 SVG 卡片，单位 mmHg', bp24.length === 2 && bp24.map((c) => c.label).join(',') === '收缩压,舒张压' && bp24.every((c) => c.unit === 'mmHg'), bp24.map((c) => `${c.label}/${c.unit}`));
    record('BP001-POINTS-48', '默认 24h 两图各 48 点（折线 47 段、单段）', bp24.every((c) => c.pathPresent && c.lineSegments === 47 && c.mCount === 1), bp24.map((c) => c.lineSegments));
    record('BP001-INDEPENDENT-DOMAIN', '两图各自独立值域标注（min ~ max，区间不同）', bp24.every((c) => /^-?\d+ ~ -?\d+$/.test(c.domain ?? '')) && bp24[0].domain !== bp24[1].domain, bp24.map((c) => c.domain));
    record(
      'BP001-AXIS-OLD-TO-NEW',
      '时间轴左旧右新：轴起点时间 ≤ 终点时间（按 ISO 真值比较）',
      bp24.every(
        (c) =>
          typeof c.axisStartMs === 'number' &&
          typeof c.axisEndMs === 'number' &&
          c.axisStartMs <= c.axisEndMs &&
          /^\d{2}:\d{2}$/.test(c.axisStart ?? '')
      ),
      bp24.map((c) => `${c.axisStart}->${c.axisEnd}`)
    );
    record('BP001-THREE-PLUS-TWO', '既有三指标图与血压两图并存（3+2=5 图），三图 47 段不回退', vital24.length === 3 && vital24.map((c) => c.label).join(',') === '心率,血氧,体温' && vital24.every((c) => c.lineSegments === 47), vital24);
    await shot('screenshot-bp-normal-24h-1920x1080.png');
    console.log('saved screenshot-bp-normal-24h-1920x1080.png');

    // ===== B2. BP-002：范围切换联动 =====
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '72h')?.click();
    });
    await waitForRows(page, 144);
    const bp72 = await page.evaluate(bpTrendDom);
    results.dom.bp72h = bp72;
    record('BP002-RANGE-72H', '切换 72h：两图同步 144 点（143 段），无残留旧序列', bp72.every((c) => c.lineSegments === 143), bp72.map((c) => c.lineSegments));
    await shot('screenshot-bp-range-72h-1920x1080.png');
    console.log('saved screenshot-bp-range-72h-1920x1080.png');

    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '6h')?.click();
    });
    await waitForRows(page, 12);
    const bp6 = await page.evaluate(bpTrendDom);
    results.dom.bp6h = bp6;
    record('BP002-RANGE-6H', '切换 6h：两图同步 12 点（11 段）', bp6.every((c) => c.lineSegments === 11), bp6.map((c) => c.lineSegments));
    const rangeBtns = await page.evaluate(() => Array.from(document.querySelectorAll('.range-btn')).map((b) => b.textContent?.trim()));
    record('BP002-RANGE-SEMANTICS-UNCHANGED', '范围选择器语义与文案零变化（6h/24h/72h）', rangeBtns.join(',') === '6h,24h,72h', rangeBtns);

    // 切回 24h 作为后续注入的基准
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '24h')?.click();
    });
    await waitForRows(page, 48);

    // 取真实 24h 载荷作为注入基底
    const basePayload = await page.evaluate(async () => {
      const res = await fetch('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h');
      return res.json();
    });

    // ===== B3a. 非法/缺失血压值跳点不连线（注入合成载荷）=====
    // 倒序位置 20~24 依次替换为 空串/单值/非整数/非整数小数/null → 正序位置 23~27 连续无值
    const illegalPoints = basePayload.points.map((p, i) => {
      const q = { ...p };
      if (i === 20) q.bloodPressure = '';
      if (i === 21) q.bloodPressure = '120';
      if (i === 22) q.bloodPressure = '150/x';
      if (i === 23) q.bloodPressure = '120.5/80';
      if (i === 24) q.bloodPressure = null;
      return q;
    });
    injectBody = JSON.stringify({ ...basePayload, points: illegalPoints });
    interceptMode = 'inject';
    await refreshHistory(page);
    const bpIllegal = await page.evaluate(bpTrendDom);
    const vitalIllegal = await page.evaluate(vitalTrendDom);
    results.dom.bpIllegal = bpIllegal;
    record(
      'BP003-ILLEGAL-JUMP',
      '非法/缺失血压值跳点：两图各断为两段（2 个 M），折线段数由 47 降至 41（正序 23~27 无值不连线）',
      bpIllegal.every((c) => c.mCount === 2 && c.lineSegments === 41),
      bpIllegal.map((c) => `${c.mCount}M/${c.lineSegments}L`)
    );
    record('BP003-ILLEGAL-VITAL-UNAFFECTED', '非法血压值不影响既有三指标图（仍 47 段）', vitalIllegal.every((c) => c.lineSegments === 47), vitalIllegal);
    const listIllegal = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.history-row:not(.history-head-row)'));
      const cell = (r) => r.querySelector('.c:nth-child(5)')?.textContent ?? '';
      return [20, 21, 22, 23, 24].map((i) => cell(rows[i]));
    });
    record('BP003-LIST-RAW-UNCHANGED', '列表原值不改（倒序位置 20~24 保留原始字符串/null）', listIllegal.join('|') === '|120|150/x|120.5/80|-', listIllegal);
    await shot('screenshot-bp-illegal-jump-1920x1080.png');
    console.log('saved screenshot-bp-illegal-jump-1920x1080.png');

    // ===== B3b. 异常标记：分序列独立判定（合成载荷：奇偶分别收缩压/舒张压异常）=====
    const mixedPoints = basePayload.points.map((p, i) => {
      const q = { ...p };
      q.bloodPressure = i % 2 === 0 ? '150/80' : '120/95';
      return q;
    });
    injectBody = JSON.stringify({ ...basePayload, points: mixedPoints });
    await refreshHistory(page);
    const bpMixed = await page.evaluate(bpTrendDom);
    results.dom.bpMixed = bpMixed;
    record(
      'BP003-ABNORMAL-PER-SERIES',
      '异常标记分序列独立判定：收缩压图 24 个异常点（150>140）、舒张压图 24 个异常点（95>90），互不串扰',
      bpMixed[0].abnormalDots === 24 && bpMixed[1].abnormalDots === 24,
      bpMixed.map((c) => c.abnormalDots)
    );

    // 全异常（150/95）：两图各 48 个异常点
    const allAbnPoints = basePayload.points.map((p) => ({ ...p, bloodPressure: '150/95' }));
    injectBody = JSON.stringify({ ...basePayload, points: allAbnPoints });
    await refreshHistory(page);
    const bpAllAbn = await page.evaluate(bpTrendDom);
    results.dom.bpAllAbn = bpAllAbn;
    record('BP003-ABNORMAL-ALL-48', '全异常载荷：两图各 48 个醒目异常圆点', bpAllAbn.every((c) => c.abnormalDots === 48), bpAllAbn.map((c) => c.abnormalDots));
    await shot('screenshot-bp-abnormal-1920x1080.png');
    console.log('saved screenshot-bp-abnormal-1920x1080.png');
    interceptMode = null;

    // ===== B3c. 未绑定（202）：无图、空态文案不变 =====
    await selectBed(page, '202');
    await page.waitForFunction(() => (document.querySelector('.history-empty .empty-text')?.textContent ?? '').includes('暂未绑定'), { timeout: 15000 });
    const unbound = await page.evaluate(() => ({
      text: document.querySelector('.history-empty .empty-text')?.textContent?.trim(),
      charts: document.querySelectorAll('.trend-chart').length,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.unbound = unbound;
    record('BP003-UNBOUND-NO-CHART', '未绑定对象：不渲染趋势图（0 图），空态文案「该对象暂未绑定健康守护仪」不变', unbound.charts === 0 && unbound.text === '该对象暂未绑定健康守护仪' && unbound.rows === 0, unbound);
    await shot('screenshot-bp-unbound-1920x1080.png');
    console.log('saved screenshot-bp-unbound-1920x1080.png');

    // ===== B3d. 无采样（203）：无图、空态文案不变 =====
    await selectBed(page, '203');
    await page.waitForFunction(() => (document.querySelector('.history-empty .empty-text')?.textContent ?? '').includes('暂无历史观察'), { timeout: 15000 });
    const nosample = await page.evaluate(() => ({
      text: document.querySelector('.history-empty .empty-text')?.textContent?.trim(),
      charts: document.querySelectorAll('.trend-chart').length,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.noSamples = nosample;
    record('BP003-NOSAMPLES-NO-CHART', '范围内无采样对象：不渲染趋势图，空态文案「该时间范围内暂无历史观察」不变', nosample.charts === 0 && nosample.text === '该时间范围内暂无历史观察' && nosample.rows === 0, nosample);
    await shot('screenshot-bp-nosamples-1920x1080.png');
    console.log('saved screenshot-bp-nosamples-1920x1080.png');

    // ===== B3e. 供数故障 503：图随列表一并清空 =====
    interceptMode = 'fail503';
    await selectBed(page, '201');
    await page.waitForFunction(() => (document.querySelector('.history-error .error-text')?.textContent ?? '').trim() === '数据加载失败', { timeout: 15000 });
    const errState = await page.evaluate(() => ({
      text: document.querySelector('.history-error .error-text')?.textContent?.trim(),
      charts: document.querySelectorAll('.trend-chart').length,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.errorState = errState;
    record('BP003-ERROR-CLEARED', '供数故障：血压图与列表一并清空（0 图 0 行），不以旧缓存冒充', errState.charts === 0 && errState.rows === 0 && errState.text === '数据加载失败', errState);
    await shot('screenshot-bp-error-1920x1080.png');
    console.log('saved screenshot-bp-error-1920x1080.png');

    // ===== B3f. 快照过期：血压图与列表保留＋过期标注 =====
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
      bpSegs: Array.from(document.querySelectorAll('.bp-trend-charts path.trend-line')).map((p) => (p.getAttribute('d')?.match(/L/g) ?? []).length),
    }));
    results.dom.expired = expired;
    record(
      'BP003-EXPIRED-KEPT',
      '快照过期：血压图与列表一并保留（2 图各 48 点）＋「快照已过期」标注，不清空',
      expired.charts === 5 && expired.rows === 48 && expired.bpSegs.every((n) => n === 47) && (expired.banner ?? '').includes('快照已过期'),
      expired
    );
    await shot('screenshot-bp-expired-1920x1080.png');
    console.log('saved screenshot-bp-expired-1920x1080.png');
    interceptMode = null;

    // ===== B3g. 切床随动：历史页签保持、血压图随新对象重载 =====
    await selectBed(page, '204');
    await waitForRows(page, 48);
    const afterSwitch = await page.evaluate(() => ({
      activeTab: document.querySelector('.ws-tab.is-active')?.textContent?.trim() ?? null,
      bpCharts: document.querySelectorAll('.bp-trend-charts .trend-chart').length,
      bpLabels: Array.from(document.querySelectorAll('.bp-trend-charts .trend-label')).map((e) => e.textContent?.trim()),
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.afterBedSwitch = afterSwitch;
    record('BP003-BED-SWITCH-KEPT', '切换床位后历史页签保持，血压图随新对象重载（2 图）', (afterSwitch.activeTab ?? '').includes('历史观察') && afterSwitch.bpCharts === 2 && afterSwitch.rows === 48, afterSwitch);

    // ===== B4. 回归：恢复真实供数，列表 48 行倒序、5 图并存、请求全 space=demo =====
    await selectBed(page, '201');
    await waitForRows(page, 48);
    const listReg = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.history-row:not(.history-head-row)'));
      return {
        rowCount: rows.length,
        firstTime: rows[0]?.querySelector('.c-time')?.textContent?.trim(),
        lastTime: rows[rows.length - 1]?.querySelector('.c-time')?.textContent?.trim(),
        charts: document.querySelectorAll('.trend-chart').length,
        bpCharts: document.querySelectorAll('.bp-trend-charts .trend-chart').length,
      };
    });
    results.dom.listRegression = listReg;
    record('HIST-REGRESSION-ROWS', '回归：列表 48 行倒序（首行晚于末行，精确到秒）＋ 5 图并存（3 体征＋2 血压）', listReg.rowCount === 48 && (listReg.firstTime ?? '') > (listReg.lastTime ?? '') && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(listReg.firstTime ?? '') && listReg.charts === 5 && listReg.bpCharts === 2, listReg);
    record(
      'BP-ISOLATION-DEMO',
      '页面全部历史请求 space=demo（真实空间由接口测试证明 503）',
      results.networkRequests.filter((u) => u.includes('/observation-history')).every((u) => u.includes('space=demo')),
      results.networkRequests.filter((u) => u.includes('/observation-history'))
    );

    const failed = results.assertions.filter((a) => !a.passed);
    results.meta.summary = `${results.assertions.length - failed.length}/${results.assertions.length} 断言通过`;
    console.log(`\n${results.meta.summary}；截图 8 张已保存`);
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
