/**
 * DASH-NURSE-PHASE2-001 浏览器程序化验证（1920×1080）
 * 验证目标（任务包执行要求 5 / DASH-NURSE-HIST-001~005 页面侧）：
 *   A. Phase 1 回归：床位列表、默认「当前观察」页签、当前观察卡片、待办任务灰色占位不回退。
 *   B. HIST-001：历史页签激活，默认 24h 渲染 48 行倒序（时间精确到秒）；异常点视觉提示（P004）。
 *   C. HIST-002：6h/24h/72h 范围切换计数 12/48/144。
 *   D. HIST-003：未绑定（202）/范围内无采样（203）空态。
 *   E. HIST-004：供数故障 503 → 「数据加载失败」，清空旧列表不以缓存冒充；
 *                快照过期（validUntil 改写为过去）→ 列表保留＋过期标注，不静默刷新。
 *   F. HIST-005：页面侧全部历史请求 space=demo；切床后页签保持并切换到新对象。
 * 运行前置：npm run dev:api（127.0.0.1:3100）
 *           npm run dev -- --port 5174 --strictPort（DASH_LOCAL_API_PORT=3100）
 * 产物：screenshot-history-*.png × 6、browser-verification.json
 */
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5174';
const evidenceDir = fileURLToPath(new URL('.', import.meta.url));

const results = {
  meta: {
    command: 'node evidence/verify-nurse-history-browser.mjs（前置：dev:api 3100 + vite 5174）',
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

  // 单一拦截处理器：mode = null（放行）| 'fail503'（历史端点 503）| 'expired'（重放 200 但 validUntil 已过期）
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
            requestId: 'simulated-503-for-verification',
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
    // ===== A. Phase 1 回归（默认加载）=====
    await page.goto(`${viteUrl}/nurse?bed=201`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForSelector('.vital-grid', { timeout: 15000 });
    const ph1 = await page.evaluate(() => ({
      bedRows: document.querySelectorAll('.bed-row').length,
      activeTab: document.querySelector('.ws-tab.is-active')?.textContent?.trim() ?? null,
      hrValue: document.querySelector('.vital-card .vital-value')?.textContent?.trim() ?? null,
      todoTabDisabled: Array.from(document.querySelectorAll('.ws-tab')).find((t) => (t.textContent ?? '').includes('待办任务'))?.disabled ?? null,
      workflowButtons: document.querySelectorAll('.workflow-buttons .wbtn').length,
      historyWorkflowBtnDisabled: Array.from(document.querySelectorAll('.workflow-buttons .wbtn')).find((b) => (b.textContent ?? '').includes('历史观察回查'))?.disabled ?? null,
    }));
    results.dom.phase1 = ph1;
    record('PH1-BEDLIST', 'Phase 1 回归：床位列表渲染（≥20 行）', ph1.bedRows >= 20, { bedRows: ph1.bedRows });
    record('PH1-DEFAULT-TAB', 'Phase 1 回归：默认页签为「当前观察」（不清空既有工作区行为）', ph1.activeTab === '当前观察', { activeTab: ph1.activeTab });
    record('PH1-OBSERVATION-CARD', 'Phase 1 回归：当前观察卡片正常展示（心率 72）', (ph1.hrValue ?? '').startsWith('72'), { hrValue: ph1.hrValue });
    record('PH1-TODO-DISABLED', '「待办任务」保持灰色占位（disabled）', ph1.todoTabDisabled === true);
    record('PH1-NA008-BTN-ACTIVE', '工作流「历史观察回查」按钮已激活（NA-008 占位激活）', ph1.historyWorkflowBtnDisabled === false, { disabled: ph1.historyWorkflowBtnDisabled });

    // ===== B. HIST-001：进入历史页签，默认 24h / 48 行 =====
    await page.evaluate(() => {
      const tab = Array.from(document.querySelectorAll('.ws-tab')).find((t) => (t.textContent ?? '').includes('历史观察'));
      tab?.click();
    });
    await page.waitForSelector('.history-panel', { timeout: 15000 });
    await waitForRows(page, 48);
    await new Promise((r) => setTimeout(r, 300));

    const hist = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.history-row:not(.history-head-row)'));
      const meta = document.querySelector('.history-meta')?.textContent?.replace(/\s+/g, ' ')?.trim() ?? null;
      const activeRange = Array.from(document.querySelectorAll('.range-btn.is-active')).map((b) => b.textContent?.trim());
      return {
        rowCount: rows.length,
        firstRowTime: rows[0]?.querySelector('.c-time')?.textContent?.trim() ?? null,
        lastRowTime: rows[rows.length - 1]?.querySelector('.c-time')?.textContent?.trim() ?? null,
        firstRowCells: Array.from(rows[0]?.querySelectorAll('.c') ?? []).map((c) => c.textContent?.trim()),
        qualityCells: Array.from(rows[0]?.querySelectorAll('.c-quality') ?? []).map((c) => c.textContent?.trim()),
        meta,
        activeRange,
        headerRow: Array.from(document.querySelectorAll('.history-head-row span')).map((s) => s.textContent?.trim()),
      };
    });
    results.dom.historyDefault = hist;
    record('HIST001-TAB-ACTIVE', '历史观察页签激活且保持选中', (await activeTabText(page))?.includes('历史观察'), { activeTab: await activeTabText(page) });
    record('HIST001-ROWS-48', '默认 24h 渲染 48 行采样记录', hist.rowCount === 48, { rowCount: hist.rowCount });
    record('HIST001-DEFAULT-24H', '默认范围为 24h（页签计量与范围标注一致）', hist.activeRange.includes('24h') && (hist.meta ?? '').includes('24h') && (hist.meta ?? '').includes('48'), { activeRange: hist.activeRange, meta: hist.meta });
    record(
      'HIST001-DESC-ORDER',
      '倒序列表：首行采样时间晚于末行，时间精确到秒',
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(hist.firstRowTime ?? '') &&
        (hist.firstRowTime ?? '') > (hist.lastRowTime ?? ''),
      { firstRowTime: hist.firstRowTime, lastRowTime: hist.lastRowTime }
    );
    record(
      'HIST001-ROW-FIELDS',
      '每行含心率/血氧/体温/血压与数据质量标识（表头六列）',
      (hist.headerRow ?? []).join(',') === '采样时间,心率 (bpm),血氧 (%),体温 (°C),血压 (mmHg),数据质量' &&
        hist.firstRowCells.length === 4 &&
        hist.qualityCells[0] === '正常',
      { headerRow: hist.headerRow, firstRowCells: hist.firstRowCells, quality: hist.qualityCells }
    );
    await shot('screenshot-history-normal-1920x1080.png');
    console.log('saved screenshot-history-normal-1920x1080.png');

    // ===== C. HIST-002：范围切换 =====
    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '72h')?.click();
    });
    await waitForRows(page, 144);
    const cnt72 = await page.evaluate(dataRowCount);
    record('HIST002-RANGE-72H', '切换 72h 列表为 144 行', cnt72 === 144, { rowCount: cnt72 });
    await shot('screenshot-history-range-72h-1920x1080.png');
    console.log('saved screenshot-history-range-72h-1920x1080.png');

    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '6h')?.click();
    });
    await waitForRows(page, 12);
    const cnt6 = await page.evaluate(dataRowCount);
    record('HIST002-RANGE-6H', '切换 6h 列表为 12 行', cnt6 === 12, { rowCount: cnt6 });

    await page.evaluate(() => {
      Array.from(document.querySelectorAll('.range-btn')).find((b) => b.textContent?.trim() === '24h')?.click();
    });
    await waitForRows(page, 48);

    // ===== B2. HIST-001：异常点视觉提示（P004 心率 105 延续可辨）＋页签随床位切换 =====
    const p004Before = results.networkRequests.length;
    await selectBed(page, '204');
    await waitForRows(page, 48);
    const abn = await page.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('.history-row:not(.history-head-row)'));
      return {
        rowCount: rows.length,
        abnormalRows: rows.filter((r) => r.classList.contains('is-abnormal')).length,
        abnormalHrCells: Array.from(document.querySelectorAll('.c.is-abn')).filter((c) => (c.textContent ?? '').trim() !== '').length,
        panelVisible: !!document.querySelector('.history-panel'),
        sub: document.querySelector('.history-sub')?.textContent?.replace(/\s+/g, ' ')?.trim() ?? null,
      };
    });
    results.dom.historyAbnormal = abn;
    record('HIST001-ABNORMAL-VISUAL', 'P004 异常点视觉提示：48 行全部标注异常（心率 >100）', abn.abnormalRows === 48 && abn.abnormalHrCells > 0, { abnormalRows: abn.abnormalRows, abnormalHrCells: abn.abnormalHrCells });
    record('HIST-TAB-KEPT-ON-BED-SWITCH', '切换床位后历史页签保持，随工作区切换到新对象（P004）', abn.panelVisible && (abn.sub ?? '').includes('赵XX'), { sub: abn.sub });
    record('HIST-NETWORK-NEW-PATIENT', '切床后实际请求新对象历史（DEMO-P004）', results.networkRequests.slice(p004Before).some((u) => u.includes('DEMO-P004')), results.networkRequests.slice(p004Before));
    await shot('screenshot-history-abnormal-1920x1080.png');
    console.log('saved screenshot-history-abnormal-1920x1080.png');

    // ===== D. HIST-003：空态 =====
    await selectBed(page, '202');
    await page.waitForFunction(() => (document.querySelector('.history-empty .empty-text')?.textContent ?? '').includes('暂未绑定'), { timeout: 15000 });
    const unbound = await page.evaluate(() => ({
      text: document.querySelector('.history-empty .empty-text')?.textContent?.trim() ?? null,
      rowCount: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.emptyUnbound = unbound;
    record('HIST003-UNBOUND', '未绑定对象空态「该对象暂未绑定健康守护仪」，无任何历史行', unbound.text === '该对象暂未绑定健康守护仪' && unbound.rowCount === 0, unbound);
    await shot('screenshot-history-empty-unbound-1920x1080.png');
    console.log('saved screenshot-history-empty-unbound-1920x1080.png');

    await selectBed(page, '203');
    await page.waitForFunction(() => (document.querySelector('.history-empty .empty-text')?.textContent ?? '').includes('暂无历史观察'), { timeout: 15000 });
    const nosample = await page.evaluate(() => ({
      text: document.querySelector('.history-empty .empty-text')?.textContent?.trim() ?? null,
      rowCount: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.emptyNoSamples = nosample;
    record('HIST003-NO-SAMPLES', '已绑定但范围内无采样空态「该时间范围内暂无历史观察」，不伪造历史行', nosample.text === '该时间范围内暂无历史观察' && nosample.rowCount === 0, nosample);
    await shot('screenshot-history-empty-nosamples-1920x1080.png');
    console.log('saved screenshot-history-empty-nosamples-1920x1080.png');

    // ===== E1. HIST-004：供数故障（拦截 503）→ 数据加载失败，不以旧缓存冒充 =====
    interceptMode = 'fail503';
    await selectBed(page, '201');
    await page.waitForFunction(() => (document.querySelector('.history-error .error-text')?.textContent ?? '').trim() === '数据加载失败', { timeout: 15000 });
    const errState = await page.evaluate(() => ({
      text: document.querySelector('.history-error .error-text')?.textContent?.trim() ?? null,
      sub: document.querySelector('.history-error .error-sub')?.textContent?.trim() ?? null,
      rowCount: document.querySelectorAll('.history-row:not(.history-head-row)').length,
      retryVisible: !!document.querySelector('.history-error .retry-btn'),
    }));
    results.dom.errorState = errState;
    record('HIST004-ERROR-TEXT', '供数故障显示「数据加载失败」', errState.text === '数据加载失败', errState);
    record('HIST004-NO-STALE-CACHE', '故障态清空旧列表，不以旧缓存冒充（0 行）', errState.rowCount === 0, { rowCount: errState.rowCount });
    record('HIST004-RETRY-OK', '故障态提供重试入口（不自动轮询）', errState.retryVisible);
    await shot('screenshot-history-error-1920x1080.png');
    console.log('saved screenshot-history-error-1920x1080.png');

    // ===== E2. 快照过期标注（重放 200 响应，validUntil 改写为过去）=====
    // 先关闭拦截取真实快照样本，再切换为「过期重放」模式
    interceptMode = null;
    const sample = await page.evaluate(async () => {
      const res = await fetch('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h');
      return res.json();
    });
    const expiredPayload = { ...sample, validUntil: new Date(Date.now() - 60 * 1000).toISOString() };
    expiredBody = JSON.stringify(expiredPayload);
    interceptMode = 'expired';
    await page.evaluate(() => {
      document.querySelector('.history-error .retry-btn')?.click();
    });
    await page.waitForFunction(() => document.querySelectorAll('.history-row:not(.history-head-row)').length === 48, { timeout: 15000 });
    await page.waitForSelector('.expired-banner', { timeout: 15000 });
    const expired = await page.evaluate(() => ({
      banner: document.querySelector('.expired-banner')?.textContent?.trim() ?? null,
      rowCount: document.querySelectorAll('.history-row:not(.history-head-row)').length,
    }));
    results.dom.expiredState = expired;
    record(
      'HIST-EXPIRED-BANNER',
      '快照过期（now ≥ validUntil）显示过期标注横幅',
      (expired.banner ?? '').includes('快照已过期'),
      { banner: expired.banner }
    );
    record('HIST-EXPIRED-ROWS-KEPT', '过期时列表保留（48 行仍在，不冒充新鲜数据、不静默清空/刷新）', expired.rowCount === 48, { rowCount: expired.rowCount });
    await shot('screenshot-history-expired-1920x1080.png');
    console.log('saved screenshot-history-expired-1920x1080.png');
    interceptMode = null;

    // ===== F. HIST-005：页面侧隔离证据（请求均 space=demo；恢复真实供数后数据正常）=====
    record(
      'HIST005-PAGE-SPACE-DEMO',
      '页面全部历史请求 space=demo（改 URL space=real 将由后台 503 拒绝，服务器侧由接口测试证明）',
      results.networkRequests.filter((u) => u.includes('/observation-history')).every((u) => u.includes('space=demo')),
      results.networkRequests.filter((u) => u.includes('/observation-history'))
    );
    await selectBed(page, '206');
    await waitForRows(page, 48);
    const restored = await page.evaluate(dataRowCount);
    record('HIST005-RESTORE', '取消拦截后真实供数恢复（P006 默认 24h 48 行）', restored === 48, { rowCount: restored });

    const failed = results.assertions.filter((a) => !a.passed);
    results.meta.summary = `${results.assertions.length - failed.length}/${results.assertions.length} 断言通过`;
    console.log(`\n${results.meta.summary} 断言通过；截图 6 张已保存`);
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
