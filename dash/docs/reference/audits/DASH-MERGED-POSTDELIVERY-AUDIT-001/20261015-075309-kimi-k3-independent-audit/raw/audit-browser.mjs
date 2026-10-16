/**
 * DASH-MERGED-POSTDELIVERY-AUDIT-001 独立浏览器证据脚本（审计会话 20261015-075309-kimi-k3-independent-audit）
 * 独立复现 DEVICE-TREND 页面侧 + ADMISSION 投影边界 + UI-LAYOUT-FIX 多视口中心观察。
 * 前置：DASH_LOCAL_API_PORT=3117 node server/start.mjs --demo-scenarios（API）
 *       与 DASH_LOCAL_API_PORT=3117 npm run dev -- --port 5183 --strictPort（Vite）均已运行。
 * 输出：audit-browser.out.json、screenshot-*.png
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5183';
const results = { meta: { executedAt: new Date().toISOString(), url: viteUrl }, assertions: [], dom: {}, network: [] };
const evidenceDir = fileURLToPath(new URL('.', import.meta.url));

function record(id, description, passed, details) {
  results.assertions.push({ id, description, passed: Boolean(passed), details: details ?? null });
  console.log(`${passed ? 'PASS' : 'FAIL'} [${id}] ${description}${details ? ' -> ' + JSON.stringify(details) : ''}`);
  if (!passed) process.exitCode = 1;
}

async function clickByText(page, selector, text) {
  return page.evaluate(({ s, t }) => {
    const el = Array.from(document.querySelectorAll(s)).find((e) => (e.textContent ?? '').trim().includes(t));
    if (!el) return false;
    el.click();
    return true;
  }, { s: selector, t: text });
}

async function inspect(page) {
  return page.evaluate(() => {
    const viewport = document.querySelector('.hall-stage-viewport');
    const stage = document.querySelector('.hall-stage');
    const inner = document.querySelector('.hall-stage-inner');
    const sr = stage?.getBoundingClientRect();
    const vr = viewport?.getBoundingClientRect();
    const card = document.querySelector('.row-2 > .card:nth-child(2)');
    const pane = card?.querySelector('.trend-pane');
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      bodyOverflow: document.body.scrollWidth - document.body.clientWidth,
      viewportRect: vr ? { x: vr.x, y: vr.y, w: vr.width, h: vr.height } : null,
      stageRect: sr ? { x: sr.x, y: sr.y, w: sr.width, h: sr.height } : null,
      stageCenter: sr ? { x: sr.x + sr.width / 2, y: sr.y + sr.height / 2 } : null,
      viewportCenter: vr ? { x: vr.x + vr.width / 2, y: vr.y + vr.height / 2 } : null,
      centerDx: sr && vr ? (sr.x + sr.width / 2) - (vr.x + vr.width / 2) : null,
      centerDy: sr && vr ? (sr.y + sr.height / 2) - (vr.y + vr.height / 2) : null,
      stageTransform: stage?.style.transform ?? null,
      stagePosition: stage ? getComputedStyle(stage).position : null,
      innerWidth: inner ? inner.getBoundingClientRect().width : null,
      tabLabels: Array.from(document.querySelectorAll('.rtabs .rtab')).map((e) => e.textContent?.trim()),
      topLevelSections: document.querySelectorAll('.stage-main > section').length,
      tabsInCard: Boolean(card?.querySelector('.rtabs')),
      paneVisible: Boolean(pane),
      rateDots: document.querySelectorAll('.trend-dot.is-rate').length,
      countDots: document.querySelectorAll('.trend-dot.is-sampling').length,
      rateLine: document.querySelector('.trend-line.is-rate')?.getAttribute('d') ?? null,
      countLine: document.querySelector('.trend-line.is-sampling')?.getAttribute('d') ?? null,
      rateLabels: Array.from(document.querySelectorAll('.trend-pt-label.is-rate')).map((e) => e.textContent?.trim()),
      countLabels: Array.from(document.querySelectorAll('.trend-pt-label.is-sampling')).map((e) => e.textContent?.trim()),
      dateLabels: Array.from(document.querySelectorAll('.trend-pt-date')).map((e) => e.textContent?.trim()),
      unitLabels: Array.from(document.querySelectorAll('.trend-unit')).map((e) => e.textContent?.trim()),
      seriesNames: Array.from(document.querySelectorAll('.trend-series-name')).map((e) => e.textContent?.trim()),
      emptyText: pane?.querySelector('.trend-empty-text')?.textContent?.trim() ?? null,
      emptyVisible: Boolean(pane?.querySelector('.trend-empty')),
      lineCount: document.querySelectorAll('.trend-pane .trend-line').length,
      expiredBadge: card?.querySelector('.badge-expired')?.textContent?.trim() ?? null,
      expiredNote: pane?.querySelector('.trend-expired-note')?.textContent?.trim() ?? null,
      statusChip: document.querySelector('.chip-live')?.textContent?.trim() ?? null,
      metricRows: Array.from(card?.querySelectorAll('.metric-rows .mrow-v') ?? []).map((e) => e.textContent?.replace(/\s+/g, ' ').trim()),
      kpiOnlineRate: (document.querySelector('.kpi-row .kpi:nth-child(2) .kpi-value')?.childNodes[0]?.textContent ?? '').trim(),
      kpiSampling: (document.querySelector('.kpi-row .kpi:nth-child(3) .kpi-value')?.childNodes[0]?.textContent ?? '').trim(),
      trendHasSmallSample: (pane?.innerText ?? '').includes('人数不足'),
      bodyText: document.body.innerText,
    };
  });
}

async function shot(page, name) {
  await page.screenshot({ path: join(evidenceDir, name) });
  console.log('saved ' + name);
}

async function main() {
  const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--disable-gpu'] });
  const page = await browser.newPage();
  page.on('request', (req) => {
    if (req.url().includes('/api/')) results.network.push(req.url());
  });
  page.on('console', (msg) => { if (msg.type() === 'error') results.consoleErrors = (results.consoleErrors ?? []).concat([msg.text()]); });
  page.on('pageerror', (err) => { results.pageErrors = (results.pageErrors ?? []).concat([String(err)]); });

  try {
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await page.goto(`${viteUrl}/?perspective=device`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForFunction(() => document.querySelectorAll('.rtabs .rtab').length === 2, { timeout: 15000 });

    const today = await inspect(page);
    results.dom.today = today;
    record('TAB-IN-CARD', '「当日/近 7 日」页签位于运行与数据质量卡内且仅一处', today.tabsInCard && today.tabLabels.join('|') === '当日|近 7 日', { tabLabels: today.tabLabels, tabsInCard: today.tabsInCard });
    record('NO-NEW-ROW', 'stage-main 顶层 section 仍为 3（不新增顶层网格行）', today.topLevelSections === 3, { topLevelSections: today.topLevelSections });
    record('TODAY-ROWS', '当日页签既有 MetricRow 不回退（在线10/离线2/采样324/8.5分钟/缺失1）', today.metricRows.join('|') === '10 台|2 台|链路正常|324 次|8.5 分钟|1 台 · >30min', { metricRows: today.metricRows });
    await shot(page, 'screenshot-device-today-1920x1080.png');

    // 近 7 日页签
    const clicked7d = await clickByText(page, '.rtab', '近 7 日');
    record('TAB-7D-CLICK', '「近 7 日」页签可点击切换', clicked7d);
    await page.waitForFunction(() => document.querySelector('.trend-pane') !== null, { timeout: 15000 });
    const trend = await inspect(page);
    results.dom.trend7d = trend;
    record('TREND-TWO-SERIES', '两条独立序列：在线率/采样量，单位 %/次', trend.seriesNames.join('|') === '在线率|采样量' && trend.unitLabels.join('|') === '单位：%|单位：次', { seriesNames: trend.seriesNames, unitLabels: trend.unitLabels });
    record('TREND-7D-DOTS', '两条折线各 7 个数据点且 path 已绘制', trend.rateDots === 7 && trend.countDots === 7 && trend.rateLine !== null && trend.countLine !== null, { rateDots: trend.rateDots, countDots: trend.countDots });
    record('TREND-LABELS', '值标签含 75%/83% 与 0/324；日期行 7 个 MM-DD', trend.rateLabels.includes('75%') && trend.rateLabels.includes('83%') && trend.countLabels.includes('0') && trend.countLabels.includes('324') && trend.dateLabels.length === 7 && trend.dateLabels.every((d) => /^\d{2}-\d{2}$/.test(d)), { rateLabels: trend.rateLabels, countLabels: trend.countLabels, dateLabels: trend.dateLabels });
    record('TREND-NO-SMALL-SAMPLE', '趋势区不出现「人数不足」（设备指标不触发人数小样本保护）', !trend.trendHasSmallSample && trend.rateLabels.includes('75%'), { trendHasSmallSample: trend.trendHasSmallSample });
    await shot(page, 'screenshot-device-trend-7d-1920x1080.png');

    // 过期
    const clickedExp = await clickByText(page, '.test-btn', '过期快照');
    record('EXP-CLICK', '「过期快照 (趋势保留)」按钮可点击', clickedExp);
    await page.waitForFunction(() => document.querySelector('.badge-expired') !== null, { timeout: 15000 });
    const exp = await inspect(page);
    results.dom.expired = exp;
    record('EXP-KEPT', '过期标注「快照已过期」且保留 7 点趋势与 324 次标签', exp.expiredBadge === '快照已过期' && exp.statusChip === '快照已过期' && exp.rateDots === 7 && exp.countDots === 7 && exp.countLabels.includes('324'), { expiredBadge: exp.expiredBadge, statusChip: exp.statusChip, rateDots: exp.rateDots });
    await shot(page, 'screenshot-device-expired-1920x1080.png');

    // 空系集
    const clickedEmpty = await clickByText(page, '.test-btn', '近 7 日空系集');
    record('EMPTY-CLICK', '「近 7 日空系集」按钮可点击', clickedEmpty);
    await page.waitForFunction(() => document.querySelector('.trend-empty') !== null, { timeout: 15000 });
    const empty = await inspect(page);
    results.dom.empty = empty;
    record('EMPTY-PLACEHOLDER', '全序列无有效点 → 占位「暂无趋势数据」，不渲染折线', empty.emptyText === '暂无趋势数据' && empty.lineCount === 0 && empty.rateDots === 0 && empty.countDots === 0, { emptyText: empty.emptyText, lineCount: empty.lineCount });
    await shot(page, 'screenshot-device-empty-1920x1080.png');

    // 错误场景（供数故障）
    const clickedErr = await clickByText(page, '.test-btn', '模拟供数故障');
    record('ERR-CLICK', '「模拟供数故障」按钮可点击', clickedErr);
    await page.waitForFunction(() => document.querySelector('.state-panel .is-danger-text') !== null, { timeout: 15000 });
    const err = await inspect(page);
    results.dom.error = err;
    record('ERR-STATE', '供数故障显示「数据加载失败」，无旧快照伪装', (err.bodyText ?? '').includes('数据加载失败') && (err.bodyText ?? '').includes('HTTP 503'), { has: (err.bodyText ?? '').includes('数据加载失败') });
    await shot(page, 'screenshot-device-error-1920x1080.png');

    // real 未接入
    await page.goto(`${viteUrl}/?perspective=device&space=real`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForFunction(() => document.querySelector('.chip-live')?.textContent?.includes('未接入') === true, { timeout: 15000 });
    const real = await inspect(page);
    results.dom.real = real;
    record('REAL-NOT-CONNECTED', 'space=real 显示「真实数据未接入」且无趋势区', (real.bodyText ?? '').includes('真实数据未接入') && !(real.bodyText ?? '').includes('暂无趋势数据') && real.tabLabels.length === 0, { has: (real.bodyText ?? '').includes('真实数据未接入') });
    await shot(page, 'screenshot-device-real-1920x1080.png');

    // ===== UI-LAYOUT-FIX observation：多视口舞台中心 =====
    const viewports = [
      { w: 1920, h: 1080, tag: '1920x1080' },
      { w: 1280, h: 720, tag: '1280x720' },
      { w: 1536, h: 864, tag: '1536x864' },
      { w: 1366, h: 768, tag: '1366x768' },
      { w: 800, h: 600, tag: '800x600' },
      { w: 2560, h: 1440, tag: '2560x1440' },
      { w: 390, h: 844, tag: '390x844' },
    ];
    results.layout = {};
    for (const vp of viewports) {
      await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
      await new Promise((r) => setTimeout(r, 700));
      const d = await inspect(page);
      results.layout[vp.tag] = { centerDx: d.centerDx, centerDy: d.centerDy, docOverflow: d.docOverflow, bodyOverflow: d.bodyOverflow, stageTransform: d.stageTransform, innerWidth: d.innerWidth, stageRect: d.stageRect, viewportRect: d.viewportRect };
      console.log(`layout ${vp.tag}: dx=${d.centerDx} dy=${d.centerDy} docOverflowX=${d.docOverflow} bodyOverflowX=${d.bodyOverflow} transform=${d.stageTransform}`);
      if (vp.tag !== '390x844') await shot(page, `screenshot-layout-${vp.tag}.png`);
      else await shot(page, `screenshot-layout-390x844.png`);
    }
    // 桌面视口：视觉中心偏差 ≤1px 且完整可见
    for (const tag of ['1280x720', '1536x864', '1366x768', '800x600']) {
      const l = results.layout[tag];
      record(`LAYOUT-CENTER-${tag}`, `${tag} 舞台视觉中心与视口中心偏差 ≤1px`, l.centerDx !== null && l.centerDy !== null && Math.abs(l.centerDx) <= 1 && Math.abs(l.centerDy) <= 1, { dx: l.centerDx, dy: l.centerDy });
    }
    record('LAYOUT-1920-1:1', '1920×1080 舞台仍 1:1（rect 1920×1080）', results.layout['1920x1080'].stageRect.w === 1920 && results.layout['1920x1080'].stageRect.h === 1080, results.layout['1920x1080'].stageRect);
    record('LAYOUT-2560-CENTER', '2560×1440 保持 1920×1080 居中', Math.abs(results.layout['2560x1440'].centerDx) <= 1 && Math.abs(results.layout['2560x1440'].centerDy) <= 1, results.layout['2560x1440']);
    record('LAYOUT-390-NO-HOVERFLOW', '390×844 移动视口无横向溢出（doc/body scrollWidth-clientWidth ≤0）', results.layout['390x844'].docOverflow <= 0 && results.layout['390x844'].bodyOverflow <= 0, { docOverflow: results.layout['390x844'].docOverflow, bodyOverflow: results.layout['390x844'].bodyOverflow });

    // 正常供数回归
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await page.goto(`${viteUrl}/?perspective=device`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector('.chip-live')?.textContent ?? '').includes('供数正常'), { timeout: 15000 });
    const normal = await inspect(page);
    results.dom.normal = normal;
    record('NORMAL-ANCHORS', '正常供数回归：KPI 在线率 83.3%、当日采样 324 次', normal.kpiOnlineRate === '83.3%' && normal.kpiSampling === '324', { kpiOnlineRate: normal.kpiOnlineRate, kpiSampling: normal.kpiSampling });

    const failed = results.assertions.filter((a) => !a.passed);
    results.meta.summary = `${results.assertions.length - failed.length}/${results.assertions.length} 断言通过`;
    console.log(`\n${results.meta.summary}`);
  } finally {
    await browser.close();
    writeFileSync(new URL('audit-browser.out.json', import.meta.url), JSON.stringify(results, null, 2), 'utf8');
    console.log('saved audit-browser.out.json');
  }
}

main().catch((err) => { console.error('Browser check failed:', err); process.exitCode = 1; });
