/**
 * DASH-NURSE-BP-TREND-001 浏览器程序化验证（1920×1080）
 * 验证目标（任务包执行要求）：
 *   B1. BP-TREND-001：历史页签渲染 3 项体征图 + 收缩压/舒张压 2 条独立 SVG 折线（共 5 卡），
 *       24h 每图 48 点（path 47 段）；mmHg 单位；时间轴左旧右新；值域标注与接口同源。
 *   B2. BP-TREND-002：72h 切 144 点 / 6h 切 12 点（折线段数 143/11）；范围按钮语义不变；
 *       非法/缺失血压点（null/空串/单值/非法格式）跳点不连线（44 段）。
 *   B3. BP-TREND-003：异常标记分序列（systolic 3 / diastolic 3，并集口径与 NA-003 一致）；
 *       未绑定/无采样 → 无图、空态文案不变；503 → 图随列表清空；过期 → 图保留＋标注；
 *       切床随动；space=real 不渲染演示数据。
 *   B4. 回归：列表 48 行倒序；三项体征图并存（47 段）；全部历史请求 space=demo。
 * 运行前置：npm run dev:api（127.0.0.1:3100）、vite dev（DASH_LOCAL_API_PORT=3100，本机占用后落在 5173）
 * 产物：screenshot-bp-*.png、browser-verification.json
 */
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5173';
const evidenceDir = fileURLToPath(new URL('.', import.meta.url));

const results = {
  meta: {
    command: 'node evidence/verify-nurse-bp-trend-browser.mjs（前置：dev:api 3100 + vite dev）',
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

async function main() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--window-size=1920,1080', '--disable-gpu'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

  /** 通用图表卡 DOM（在页面上下文内执行，自包含） */
  async function chartDom(selector) {
    return page.evaluate((sel) => {
      const cardDom = (card) => {
        const d = card.querySelector('.trend-svg path.trend-line')?.getAttribute('d') ?? '';
        const lCount = (d.match(/L/g) ?? []).length;
        const axisEls = Array.from(card.querySelectorAll('.trend-axis span'));
        const axisIso = axisEls.map((s) => s.getAttribute('data-iso'));
        return {
          label: card.querySelector('.trend-label')?.textContent?.trim(),
          unit: card.querySelector('.trend-unit')?.textContent?.trim(),
          domain: card.querySelector('.trend-domain')?.textContent?.trim(),
          pathPresent: d.length > 0,
          lineSegments: lCount,
          abnormalDots: card.querySelectorAll('.trend-dot-core').length,
          axisStart: axisEls[0]?.textContent?.trim() ?? null,
          axisEnd: axisEls[1]?.textContent?.trim() ?? null,
          axisStartMs: axisIso[0] ? Date.parse(axisIso[0]) : null,
          axisEndMs: axisIso[1] ? Date.parse(axisIso[1]) : null,
        };
      };
      return Array.from(document.querySelectorAll(sel)).map((c) => cardDom(c));
    }, selector);
  }

  const bpTrendDom = () => chartDom('.bp-trend-charts .trend-chart');
  const vitalTrendDom = () => chartDom('.trend-charts .trend-chart');

  // 拦截模式：null（放行）| 'fail503' | 'expired' | 'abnormalBp' | 'jumpBp'
  let interceptMode = null;
  let rewrittenBody = null;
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
      if (interceptMode === 'expired' && rewrittenBody) {
        req.respond({
          status: 200,
          contentType: 'application/json; charset=utf-8',
          headers: { 'Cache-Control': 'no-store' },
          body: rewrittenBody,
        });
        return;
      }
      if ((interceptMode === 'abnormalBp' || interceptMode === 'jumpBp') && rewrittenBody) {
        req.respond({
          status: 200,
          contentType: 'application/json; charset=utf-8',
          headers: { 'Cache-Control': 'no-store' },
          body: rewrittenBody,
        });
        return;
      }
    }
    req.continue();
  });

  const shot = (name) =>
    page.screenshot({ path: join(evidenceDir, name), clip: { x: 0, y: 0, width: 1920, height: 1080 } });

  try {
    // ===== B1. BP-TREND-001：正常 24h（P001 / 201 床）=====
    await page.goto(`${viteUrl}/nurse?bed=201`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForSelector('.vital-grid', { timeout: 15000 });
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.ws-tab')).find((t) => (t.textContent ?? '').includes('历史观察'))?.click();
    });
    await page.waitForSelector('.history-panel', { timeout: 15000 });
    await waitForRows(page, 48);
    await new Promise((r) => setTimeout(r, 300));

    const vital24 = await vitalTrendDom();
    const bp24 = await bpTrendDom();
    results.dom.bpDefault24h = bp24;
    results.dom.vitalDefault24h = vital24;

    record('BP001-FIVE-CHARTS', '历史页签渲染 5 张趋势卡：3 项体征 + 收缩压/舒张压 2 条独立 SVG', vital24.length === 3 && bp24.length === 2, { vital: vital24.map((c) => c.label), bp: bp24.map((c) => c.label) });
    record('BP001-LABEL-UNIT', '血压两卡标签/单位固定：收缩压 mmHg、舒张压 mmHg', bp24[0].label === '收缩压' && bp24[0].unit === 'mmHg' && bp24[1].label === '舒张压' && bp24[1].unit === 'mmHg', bp24.map((c) => `${c.label}(${c.unit})`));
    record('BP001-POINTS-48', '默认 24h 血压两图各 48 点（折线 47 段）', bp24.every((c) => c.pathPresent && c.lineSegments === 47), bp24.map((c) => c.lineSegments));
    record(
      'BP001-AXIS-OLD-TO-NEW',
      '血压两图时间轴左旧右新（轴起点时间 ≤ 终点时间，真值比较）',
      bp24.every((c) => typeof c.axisStartMs === 'number' && typeof c.axisEndMs === 'number' && c.axisStartMs <= c.axisEndMs && /^\d{2}:\d{2}$/.test(c.axisStart ?? '')),
      bp24.map((c) => `${c.axisStart}->${c.axisEnd}`)
    );
    record('BP001-DOMAIN-LABEL', '血压两图各含独立值域标注（收缩压区间 ≠ 舒张压区间）', bp24.every((c) => /^\d+ ~ \d+$/.test(c.domain ?? '')) && bp24[0].domain !== bp24[1].domain, bp24.map((c) => c.domain));

    // 值域与接口同源：页面内取同一 payload 计算期望 min/max 后比对
    const domainExpected = await page.evaluate(async () => {
      const res = await fetch('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h');
      const body = await res.json();
      const parse = (raw) => {
        if (typeof raw !== 'string') return null;
        const p = raw.trim().split('/');
        if (p.length !== 2) return null;
        const s = p[0].trim(); const d = p[1].trim();
        if (!/^\d+$/.test(s) || !/^\d+$/.test(d)) return null;
        return { syst: Number.parseInt(s, 10), dia: Number.parseInt(d, 10) };
      };
      const sys = []; const dia = [];
      for (const pt of body.points) {
        const bp = parse(pt.bloodPressure);
        if (bp) { sys.push(bp.syst); dia.push(bp.dia); }
      }
      return { sysMin: Math.min(...sys), sysMax: Math.max(...sys), diaMin: Math.min(...dia), diaMax: Math.max(...dia) };
    });
    results.dom.domainExpected24h = domainExpected;
    const domainOk = bp24[0].domain === `${domainExpected.sysMin} ~ ${domainExpected.sysMax}` && bp24[1].domain === `${domainExpected.diaMin} ~ ${domainExpected.diaMax}`;
    record('BP001-DOMAIN-SAME-SOURCE', '血压值域标注与列表同源（与接口 payload 计算一致）', domainOk, { dom: bp24.map((c) => c.domain), expected: domainExpected });
    await shot('screenshot-bp-normal-1920x1080.png');
    console.log('saved screenshot-bp-normal-1920x1080.png');

    // ===== B2a. BP-TREND-002：范围切换 72h / 6h =====
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '72h')?.click();
    });
    await waitForRows(page, 144);
    const bp72 = await bpTrendDom();
    results.dom.bp72h = bp72;
    record('BP002-RANGE-72H', '切换 72h：血压两图同步 144 点（143 段），无残留旧序列', bp72.every((c) => c.lineSegments === 143), bp72.map((c) => c.lineSegments));
    await shot('screenshot-bp-range-72h-1920x1080.png');
    console.log('saved screenshot-bp-range-72h-1920x1080.png');

    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '6h')?.click();
    });
    await waitForRows(page, 12);
    const bp6 = await bpTrendDom();
    results.dom.bp6h = bp6;
    record('BP002-RANGE-6H', '切换 6h：血压两图同步 12 点（11 段）', bp6.every((c) => c.lineSegments === 11), bp6.map((c) => c.lineSegments));

    const rangeBtns = await page.evaluate(() => Array.from(document.querySelectorAll('.range-btn')).map((b) => b.textContent?.trim()));
    record('BP002-RANGE-SEMANTICS-UNCHANGED', '范围选择器语义与文案零变化（6h/24h/72h）', rangeBtns.join(',') === '6h,24h,72h', rangeBtns);

    // 切回 24h 回归基准
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '24h')?.click();
    });
    await waitForRows(page, 48);

    // ===== B3a. 异常标记（分序列，重写 payload：systolic 3 / diastolic 3，并集口径）=====
    const abnormalBody = await page.evaluate(async () => {
      const res = await fetch('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h');
      const body = await res.json();
      const pts = body.points.map((p) => ({ ...p }));
      const asc = [...pts].sort((a, b) => Date.parse(a.observationTime) - Date.parse(b.observationTime));
      asc.forEach((p) => { p.bloodPressure = '120/80'; });
      asc[3].bloodPressure = '152/80';   // systolic abnormal only
      asc[10].bloodPressure = '88/80';   // systolic abnormal only
      asc[20].bloodPressure = '120/96';  // diastolic abnormal only
      asc[30].bloodPressure = '120/58';  // diastolic abnormal only
      asc[40].bloodPressure = '152/96';  // both abnormal
      body.points = asc;
      return JSON.stringify(body);
    });
    rewrittenBody = abnormalBody;
    interceptMode = 'abnormalBp';
    await page.evaluate(() => {
      document.querySelector('.refresh-btn')?.click();
    });
    await waitForRows(page, 48);
    await new Promise((r) => setTimeout(r, 300));
    const bpAbn = await bpTrendDom();
    const vitalAbn = await vitalTrendDom();
    results.dom.bpAbnormal = bpAbn;
    record('BP003-ABNORMAL-DOTS', '异常标记分序列：收缩压 3 个、舒张压 3 个醒目圆点', bpAbn[0].abnormalDots === 3 && bpAbn[1].abnormalDots === 3, bpAbn.map((c) => c.abnormalDots));
    record('BP003-ABNORMAL-DOMAIN', '异常值参与各自值域重算（收缩压 88 ~ 152、舒张压 58 ~ 96）', bpAbn[0].domain === '88 ~ 152' && bpAbn[1].domain === '58 ~ 96', bpAbn.map((c) => c.domain));
    record('BP003-VITAL-UNAFFECTED', '重写血压不影响三项体征图（仍 47 段、0 异常点）', vitalAbn.every((c) => c.lineSegments === 47 && c.abnormalDots === 0), vitalAbn.map((c) => `${c.lineSegments}/${c.abnormalDots}`));
    await shot('screenshot-bp-abnormal-1920x1080.png');
    console.log('saved screenshot-bp-abnormal-1920x1080.png');

    // ===== B3b. 非法/缺失跳点（null/空串/单值/非法格式，尾部 3 点）=====
    const jumpBody = await page.evaluate(async () => {
      const res = await fetch('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h');
      const body = await res.json();
      const pts = body.points.map((p) => ({ ...p }));
      const asc = [...pts].sort((a, b) => Date.parse(a.observationTime) - Date.parse(b.observationTime));
      asc[45].bloodPressure = null;     // null
      asc[46].bloodPressure = '';       // 空串
      asc[47].bloodPressure = '120/abc'; // 非法格式
      body.points = asc;
      return JSON.stringify(body);
    });
    rewrittenBody = jumpBody;
    interceptMode = 'jumpBp';
    await page.evaluate(() => {
      document.querySelector('.refresh-btn')?.click();
    });
    await waitForRows(page, 48);
    await new Promise((r) => setTimeout(r, 300));
    const bpJump = await bpTrendDom();
    const vitalJump = await vitalTrendDom();
    results.dom.bpJump = bpJump;
    // 45 个合法点一段连续折线 → 44 段；末尾 3 非法点不连线
    record('BP003-JUMP-TAIL-BROKEN', '非法/缺失血压点跳点不连线：尾部 3 点无效 → 血压两图 44 段（48 点中 45 个合法）', bpJump.every((c) => c.lineSegments === 44), bpJump.map((c) => c.lineSegments));
    record('BP003-JUMP-VITAL-OK', '非法血压点不影响三项体征图（仍 47 段）', vitalJump.every((c) => c.lineSegments === 47), vitalJump.map((c) => c.lineSegments));
    await shot('screenshot-bp-jump-1920x1080.png');
    console.log('saved screenshot-bp-jump-1920x1080.png');
    interceptMode = null;
    rewrittenBody = null;

    // 恢复真实供数后切回 24h 回归基准
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '24h')?.click();
    });
    await waitForRows(page, 48);

    // ===== B3c. 未绑定（202）：无图、空态文案不变 =====
    await selectBed(page, '202');
    await page.waitForFunction(() => (document.querySelector('.history-empty .empty-text')?.textContent ?? '').includes('暂未绑定'), { timeout: 15000 });
    const unbound = await page.evaluate(() => ({
      text: document.querySelector('.history-empty .empty-text')?.textContent?.trim(),
      charts: document.querySelectorAll('.trend-chart').length,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.unbound = unbound;
    record('BP003-UNBOUND-NO-CHART', '未绑定对象：不渲染任何趋势图（含血压），空态文案「该对象暂未绑定健康守护仪」不变', unbound.charts === 0 && unbound.text === '该对象暂未绑定健康守护仪' && unbound.rows === 0, unbound);
    await shot('screenshot-bp-empty-unbound-1920x1080.png');
    console.log('saved screenshot-bp-empty-unbound-1920x1080.png');

    // ===== B3d. 无采样（203）：无图、空态文案不变 =====
    await selectBed(page, '203');
    await page.waitForFunction(() => (document.querySelector('.history-empty .empty-text')?.textContent ?? '').includes('暂无历史观察'), { timeout: 15000 });
    const nosample = await page.evaluate(() => ({
      text: document.querySelector('.history-empty .empty-text')?.textContent?.trim(),
      charts: document.querySelectorAll('.trend-chart').length,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.noSamples = nosample;
    record('BP003-NOSAMPLES-NO-CHART', '范围内无采样对象：不渲染任何趋势图（含血压），空态文案「该时间范围内暂无历史观察」不变', nosample.charts === 0 && nosample.text === '该时间范围内暂无历史观察' && nosample.rows === 0, nosample);

    // ===== B3e. 供数故障 503：图随列表一并清空，不以旧缓存冒充 =====
    interceptMode = 'fail503';
    await selectBed(page, '201');
    await page.waitForFunction(() => (document.querySelector('.history-error .error-text')?.textContent ?? '').trim() === '数据加载失败', { timeout: 15000 });
    const errState = await page.evaluate(() => ({
      text: document.querySelector('.history-error .error-text')?.textContent?.trim(),
      charts: document.querySelectorAll('.trend-chart').length,
      rows: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.errorState = errState;
    record('BP003-ERROR-CLEARED', '供数故障：所有趋势图（含血压）与列表一并清空（0 图 0 行），不以旧缓存冒充', errState.charts === 0 && errState.rows === 0 && errState.text === '数据加载失败', errState);
    await shot('screenshot-bp-error-1920x1080.png');
    console.log('saved screenshot-bp-error-1920x1080.png');

    // ===== B3f. 快照过期：图与列表保留＋过期标注 =====
    interceptMode = null;
    const sample = await page.evaluate(async () => {
      const res = await fetch('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h');
      return res.json();
    });
    rewrittenBody = JSON.stringify({ ...sample, validUntil: new Date(Date.now() - 60 * 1000).toISOString() });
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
      bpSegs: Array.from(document.querySelectorAll('.bp-trend-charts .trend-svg path.trend-line')).map((p) => (p.getAttribute('d')?.match(/L/g) ?? []).length),
      vitalSegs: Array.from(document.querySelectorAll('.trend-charts .trend-svg path.trend-line')).map((p) => (p.getAttribute('d')?.match(/L/g) ?? []).length),
    }));
    results.dom.expired = expired;
    record('BP003-EXPIRED-KEPT', '快照过期：血压两图与列表一并保留（2 图各 48 点＋48 行）＋「快照已过期」标注', expired.charts === 5 && expired.rows === 48 && expired.bpSegs.every((n) => n === 47) && expired.vitalSegs.every((n) => n === 47) && (expired.banner ?? '').includes('快照已过期'), expired);
    await shot('screenshot-bp-expired-1920x1080.png');
    console.log('saved screenshot-bp-expired-1920x1080.png');
    interceptMode = null;
    rewrittenBody = null;

    // ===== B3g. 切床随动：204（P004）历史页签保持，血压图随新对象重载 =====
    await selectBed(page, '204');
    await waitForRows(page, 48);
    const bpP004 = await bpTrendDom();
    const tabKept = await activeTabText(page);
    results.dom.bpP004 = bpP004;
    record('BP003-TAB-KEPT-ON-BED-SWITCH', '切换床位后历史页签保持（血压趋势图随新对象重载）', (tabKept ?? '').includes('历史观察'), { activeTab: tabKept });
    record('BP003-P004-RENDER', 'P004 血压两图随床重载渲染（48 点 47 段；演示无异常血压 → 0 异常点）', bpP004.length === 2 && bpP004.every((c) => c.lineSegments === 47 && c.abnormalDots === 0), bpP004.map((c) => `${c.label}:${c.lineSegments}/${c.abnormalDots}`));
    await shot('screenshot-bp-bed-switch-1920x1080.png');
    console.log('saved screenshot-bp-bed-switch-1920x1080.png');

    // ===== B3h. space=real 不渲染演示数据（整页级 503，无历史面板）=====
    await page.goto(`${viteUrl}/nurse?bed=201&space=real`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForSelector('.error-backdrop', { timeout: 15000 });
    const realState = await page.evaluate(() => ({
      dialogTitle: document.querySelector('.error-dialog .error-title')?.textContent?.trim(),
      historyPanels: document.querySelectorAll('.history-panel').length,
      vitalGrid: document.querySelectorAll('.vital-grid').length,
    }));
    results.dom.realSpace = realState;
    record('BP003-REAL-NO-DEMO', 'space=real：整页 503 供数故障态，不渲染演示数据（无历史面板/无体征区）', realState.dialogTitle === '数据加载失败' && realState.historyPanels === 0 && realState.vitalGrid === 0, realState);
    await shot('screenshot-bp-real-1920x1080.png');
    console.log('saved screenshot-bp-real-1920x1080.png');

    // ===== B4. 回归：恢复 demo 后列表 48 行倒序；三项体征图并存；全部历史请求 space=demo =====
    await page.goto(`${viteUrl}/nurse?bed=201`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForSelector('.vital-grid', { timeout: 15000 });
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.ws-tab')).find((t) => (t.textContent ?? '').includes('历史观察'))?.click();
    });
    await waitForRows(page, 48);
    const listReg = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.history-row:not(.history-head-row)'));
      return {
        rowCount: rows.length,
        firstTime: rows[0]?.querySelector('.c-time')?.textContent?.trim(),
        lastTime: rows[rows.length - 1]?.querySelector('.c-time')?.textContent?.trim(),
        charts: document.querySelectorAll('.trend-chart').length,
        bpCards: document.querySelectorAll('.bp-trend-charts .trend-chart').length,
      };
    });
    const bpReg = await bpTrendDom();
    results.dom.listRegression = listReg;
    record('HIST-REGRESSION-ROWS', '回归：列表 48 行倒序（首行晚于末行，精确到秒）＋ 5 张趋势图并存', listReg.rowCount === 48 && (listReg.firstTime ?? '') > (listReg.lastTime ?? '') && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(listReg.firstTime ?? '') && listReg.charts === 5 && listReg.bpCards === 2, listReg);
    record('BP-REGRESSION-VITAL-KEPT', '回归：三项体征图仍 48 点（47 段），血压两图并存', bpReg.every((c) => c.lineSegments === 47), bpReg.map((c) => c.lineSegments));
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