/**
 * DASH-HALL-DEVICE-TREND-001~004 浏览器程序化验证（1920×1080 与 1280×720）
 * 验证目标（任务包执行要求 3 / 验收 001~004 页面侧）：
 *   A. 运行与数据质量卡内出现「当日 / 近 7 日」微页签；当日页签既有 MetricRow 不回退；
 *      不新增顶层网格行（stage-main > section 仍为 3）。
 *   B. 近 7 日页签渲染在线率/采样量两条独立 SVG 折线（7 点、单位与窗口标签、日期行），
 *      值标签含 75%/83% 与 0/324；页面无「人数不足」（设备指标不触发小样本保护）。
 *   C. 过期快照场景：保留已读趋势并标注「快照已过期」，不静默清空。
 *   D. 空系集场景：全序列无有效点 → 占位「暂无趋势数据」，不渲染折线。
 *   E. 1280×720 等比缩放截屏（ui-design-language §6.3）。
 * 运行前置：DASH_LOCAL_API_PORT=3102 npm run dev:api -- --demo-scenarios
 *           DASH_LOCAL_API_PORT=3102 npm run dev -- --port 5175 --strictPort
 * 产物：screenshot-*.png、browser-verification.json（断言结果与网络请求记录）
 */
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5175';
const evidenceDir = fileURLToPath(new URL('.', import.meta.url));

const results = {
  meta: {
    command: 'node evidence/verify-device-trend-browser.mjs（前置：dev:api --demo-scenarios @3102 + vite @5175）',
    executedAt: new Date().toISOString(),
    url: `${viteUrl}/?perspective=device`,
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

async function clickButton(page, label) {
  return page.evaluate((t) => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) =>
      (b.textContent ?? '').trim().includes(t)
    );
    if (!btn) return false;
    btn.click();
    return true;
  }, label);
}

function inspectDom(page) {
  return page.evaluate(() => {
    const card = document.querySelector('.row-2 > .card:nth-child(2)');
    const pane = card?.querySelector('.trend-pane');
    const rateLabels = Array.from(document.querySelectorAll('.trend-pt-label.is-rate')).map((el) => el.textContent?.trim());
    const countLabels = Array.from(document.querySelectorAll('.trend-pt-label.is-sampling')).map((el) => el.textContent?.trim());
    const dateLabels = Array.from(document.querySelectorAll('.trend-pt-date')).map((el) => el.textContent?.trim());
    const metricRows = Array.from(card?.querySelectorAll('.metric-rows .mrow-v') ?? []).map((el) => el.textContent?.replace(/\s+/g, ' ').trim());
    return {
      panelTitle: card?.querySelector('.panel-title')?.textContent?.replace(/\s+/g, ' ')?.trim() ?? null,
      tabLabels: Array.from(document.querySelectorAll('.rtabs .rtab')).map((el) => el.textContent?.trim()),
      tabsInCard: Boolean(card?.querySelector('.rtabs')),
      totalTabBars: document.querySelectorAll('.card .rtabs').length,
      topLevelSections: document.querySelectorAll('.stage-main > section').length,
      todayVisible: Boolean(card?.querySelector('.metric-rows')),
      metricRows,
      paneVisible: Boolean(pane),
      trendWindowTag: card?.querySelector('.panel-title .pr')?.textContent?.replace(/\s+/g, ' ')?.trim() ?? null,
      rateDots: document.querySelectorAll('.trend-dot.is-rate').length,
      countDots: document.querySelectorAll('.trend-dot.is-sampling').length,
      rateLine: document.querySelector('.trend-line.is-rate')?.getAttribute('d') ?? null,
      countLine: document.querySelector('.trend-line.is-sampling')?.getAttribute('d') ?? null,
      rateLabels,
      countLabels,
      dateLabels,
      unitLabels: Array.from(document.querySelectorAll('.trend-unit')).map((el) => el.textContent?.trim()),
      seriesNames: Array.from(document.querySelectorAll('.trend-series-name')).map((el) => el.textContent?.trim()),
      emptyText: pane?.querySelector('.trend-empty-text')?.textContent?.trim() ?? null,
      emptyVisible: Boolean(pane?.querySelector('.trend-empty')),
      lineCount: document.querySelectorAll('.trend-pane .trend-line').length,
      expiredBadge: card?.querySelector('.badge-expired')?.textContent?.trim() ?? null,
      expiredNote: pane?.querySelector('.trend-expired-note')?.textContent?.trim() ?? null,
      statusChip: document.querySelector('.chip-live')?.textContent?.trim() ?? null,
      kpiSvgCount: document.querySelectorAll('.kpi-row svg').length,
      // 小样本保护只针对体征族聚合；设备趋势/KPI 必须给出数字。体检既有「健康速览」卡说明文案里
      // 本就包含「人数不足」字样（既有一致声明），故只检查趋势区与 KPI，不检查整页。
      trendHasSmallSample: (pane?.innerText ?? '').includes('人数不足'),
      kpiOnlineRate: (document.querySelector('.kpi-row .kpi:nth-child(2) .kpi-value')?.childNodes[0]?.textContent ?? '').trim(),
      kpiSampling: (document.querySelector('.kpi-row .kpi:nth-child(3) .kpi-value')?.childNodes[0]?.textContent ?? '').trim(),
      bodyText: document.body.innerText,
    };
  });
}

async function shot(page, name) {
  // 不使用固定 1920 clip：1280×720 证据必须保留实际视口尺寸。
  await page.screenshot({ path: join(evidenceDir, name) });
  console.log(`saved ${name}`);
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--window-size=1920,1080', '--disable-gpu'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  page.on('request', (req) => {
    if (req.url().includes('/api/device-perspective')) {
      results.networkRequests.push(req.url());
    }
  });

  try {
    await page.goto(`${viteUrl}/?perspective=device`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForFunction(() => document.querySelectorAll('.rtabs .rtab').length === 2, { timeout: 15000 });

    // ===== A. 初始「当日」页签：既有 MetricRow 组不回退；页签位于运行与数据质量卡内；无新顶层行 =====
    const today = await inspectDom(page);
    results.dom.today = today;
    record('TAB-INSIDE-CARD', '「当日/近 7 日」页签位于运行与数据质量卡内且仅此一处', today.tabsInCard && today.totalTabBars === 1, {
      tabsInCard: today.tabsInCard,
      totalTabBars: today.totalTabBars,
    });
    record('TAB-LABELS', '页签文案为「当日」「近 7 日」', today.tabLabels.join('|') === '当日|近 7 日', { tabLabels: today.tabLabels });
    record('NO-NEW-GRID-ROW', '不新增顶层网格行（stage-main 顶层 section 仍为 3）', today.topLevelSections === 3, {
      topLevelSections: today.topLevelSections,
    });
    record('TODAY-ROWS-KEPT', '当日页签默认展示既有 MetricRow 组', today.todayVisible && today.metricRows.length === 6, {
      metricRows: today.metricRows,
    });
    record('TODAY-ANCHORS', '当日锚点不回退（在线10台/离线2台/采样324次/平均8.5分钟/缺失1台）', today.metricRows.join('|') === '10 台|2 台|链路正常|324 次|8.5 分钟|1 台 · >30min', {
      metricRows: today.metricRows,
    });
    await shot(page, 'screenshot-device-tab-today-1920x1080.png');

    // ===== B. 切换到「近 7 日」：两条独立 SVG 折线 =====
    const clicked7d = await clickButton(page, '近 7 日');
    record('TAB-7D-CLICK', '「近 7 日」页签可点击', clicked7d);
    await page.waitForFunction(() => document.querySelector('.trend-pane') !== null, { timeout: 15000 });
    const trend = await inspectDom(page);
    results.dom.trend7d = trend;

    record('TREND-WINDOW-LABEL', '窗口标签含「近 7 日」', (trend.trendWindowTag ?? '').includes('近 7 日'), {
      trendWindowTag: trend.trendWindowTag,
    });
    record('TREND-TWO-SERIES', '两条独立序列标题：在线率 / 采样量', trend.seriesNames.join('|') === '在线率|采样量', {
      seriesNames: trend.seriesNames,
    });
    record('TREND-UNIT-LABELS', '单位标签：% / 次', trend.unitLabels.join('|') === '单位：%|单位：次', {
      unitLabels: trend.unitLabels,
    });
    record('TREND-7-POINTS', '两条折线各恰 7 个数据点', trend.rateDots === 7 && trend.countDots === 7, {
      rateDots: trend.rateDots,
      countDots: trend.countDots,
    });
    record('TREND-LINES-DRAWN', '两条 SVG 折线均已绘制（path 存在）', trend.rateLine !== null && trend.countLine !== null, {
      rateLine: trend.rateLine,
      countLine: trend.countLine,
    });
    record('TREND-RATE-LABELS', '在线率标签含 75%（D-6）与 83%（D-4/D-0）', trend.rateLabels.includes('75%') && trend.rateLabels.includes('83%'), {
      rateLabels: trend.rateLabels,
    });
    record('TREND-COUNT-LABELS', '采样量标签含 0 次日（D-3）与 324 次（D-2/D-0）', trend.countLabels.includes('0') && trend.countLabels.includes('324'), {
      countLabels: trend.countLabels,
    });
    record('TREND-DATES-7', '日期行恰 7 个 MM-DD 标签', trend.dateLabels.length === 7 && trend.dateLabels.every((d) => /^\d{2}-\d{2}$/.test(d)), {
      dateLabels: trend.dateLabels,
    });
    record('TREND-NO-SMALL-SAMPLE', '设备指标不触发人数小样本保护（趋势区无「人数不足」，KPI/折线给出真实数字）', !trend.trendHasSmallSample && trend.rateLabels.includes('75%') && trend.countLabels.includes('324'), {
      trendHasSmallSample: trend.trendHasSmallSample,
      rateLabels: trend.rateLabels,
    });
    record('TREND-KPI-NO-SPARKLINE', 'KPI 卡无迷你趋势线（T4 类比禁止）', trend.kpiSvgCount === 0, { kpiSvgCount: trend.kpiSvgCount });
    await shot(page, 'screenshot-device-trend-7d-1920x1080.png');

    // ===== E. 1280×720 等比缩放 =====
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    await new Promise((r) => setTimeout(r, 600));
    const scaled = await inspectDom(page);
    results.dom.scaled720 = scaled;
    record('SCALE-720-LINES', '1280×720 缩放后双折线仍渲染（7 点×2）', scaled.rateDots === 7 && scaled.countDots === 7, {
      rateDots: scaled.rateDots,
      countDots: scaled.countDots,
    });
    await shot(page, 'screenshot-device-trend-7d-1280x720.png');
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

    // ===== C. 过期快照：保留已读趋势并标注 =====
    const clickedExp = await clickButton(page, '过期快照');
    record('EXP-BTN-CLICK', '页脚「过期快照 (趋势保留)」按钮可点击', clickedExp);
    await page.waitForFunction(() => document.querySelector('.badge-expired') !== null, { timeout: 15000 });
    const exp = await inspectDom(page);
    results.dom.expired = exp;
    record('EXP-BADGE', '运行与数据质量卡标注「快照已过期」', exp.expiredBadge === '快照已过期', { expiredBadge: exp.expiredBadge });
    record('EXP-STATUS-CHIP', '顶部状态徽章显示「快照已过期」', exp.statusChip === '快照已过期', { statusChip: exp.statusChip });
    record('EXP-TREND-KEPT', '过期后保留已读趋势（7 点×2 仍在、折线仍在、324 次标签保留）', exp.rateDots === 7 && exp.countDots === 7 && exp.rateLine !== null && exp.countLine !== null && exp.countLabels.includes('324'), {
      rateDots: exp.rateDots,
      countDots: exp.countDots,
    });
    record('EXP-NETWORK-SCENARIO', '页面实际请求携带 scenario=expired', results.networkRequests.some((u) => u.includes('scenario=expired')), results.networkRequests);
    await shot(page, 'screenshot-device-trend-expired-1920x1080.png');

    // ===== D. 空系集：全序列无有效点 → 暂无趋势数据 =====
    const clickedEmpty = await clickButton(page, '近 7 日空系集');
    record('EMPTY-BTN-CLICK', '页脚「近 7 日空系集」按钮可点击', clickedEmpty);
    await page.waitForFunction(() => document.querySelector('.trend-empty') !== null, { timeout: 15000 });
    const empty = await inspectDom(page);
    results.dom.empty = empty;
    record('EMPTY-PLACEHOLDER', '全序列无有效点 → 占位「暂无趋势数据」', empty.emptyText === '暂无趋势数据', { emptyText: empty.emptyText });
    record('EMPTY-NO-LINE', '空系集不渲染折线与数据点', empty.lineCount === 0 && empty.rateDots === 0 && empty.countDots === 0, {
      lineCount: empty.lineCount,
      rateDots: empty.rateDots,
      countDots: empty.countDots,
    });
    record('EMPTY-NETWORK-SCENARIO', '页面实际请求携带 scenario=trend-empty', results.networkRequests.some((u) => u.includes('scenario=trend-empty')), results.networkRequests);
    await shot(page, 'screenshot-device-trend-empty-1920x1080.png');

    // ===== 回归：回到正常演示供数，KPI 锚点仍在 =====
    const clickedNormal = await clickButton(page, '正常演示供数');
    record('NORMAL-BTN-CLICK', '页脚「正常演示供数」按钮可点击', clickedNormal);
    await page.waitForFunction(() => (document.querySelector('.chip-live')?.textContent ?? '').includes('供数正常'), { timeout: 15000 });
    const normal = await inspectDom(page);
    results.dom.normal = normal;
    record('NORMAL-ANCHORS', '正常供数回归：KPI 在线率 83.3%、当日采样 324 次', normal.kpiOnlineRate === '83.3%' && normal.kpiSampling === '324', {
      kpiOnlineRate: normal.kpiOnlineRate,
      kpiSampling: normal.kpiSampling,
    });

    const failed = results.assertions.filter((a) => !a.passed);
    results.meta.summary = `${results.assertions.length - failed.length}/${results.assertions.length} 断言通过`;
    console.log(`\n${results.meta.summary}；截图 5 张已保存`);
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
