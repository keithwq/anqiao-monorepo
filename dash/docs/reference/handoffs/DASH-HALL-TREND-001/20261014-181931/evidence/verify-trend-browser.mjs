/**
 * DASH-HALL-TREND-001~004 浏览器程序化验证（1920×1080）
 * 验证目标（任务包执行要求 5 / 验收 001~004 页面侧）：
 *   A. 标准场景：趋势折线真实渲染（7 点＋窗口标签「近 7 日」＋D-0=60.0%），
 *      KPI 卡无任何迷你趋势线/环比（T4）。
 *   B. small-sample 场景：在住 3 人日显示 "—"＋提示「人数不足 5 人，暂不公开展示」，
 *      在住 0 人日显示 0.0%，折线不连接脱敏点，无 7.5%/3人 泄露。
 *   C. 过期场景：标注「快照已过期」且保留已读趋势数据。
 *   D. trend-protected 场景：整序列脱敏 → 占位「暂无趋势数据」。
 * 运行前置：DASH_LOCAL_API_PORT=3101 npm run dev:api -- --demo-scenarios
 *           DASH_LOCAL_API_PORT=3101 npm run dev -- --port 5174 --strictPort
 * 产物：screenshot-*.png、browser-verification.json（断言结果与网络请求记录）
 */
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5174';
const evidenceDir = fileURLToPath(new URL('.', import.meta.url));

const results = {
  meta: {
    command: 'node evidence/verify-trend-browser.mjs（前置：dev:api --demo-scenarios @3101 + vite @5174）',
    executedAt: new Date().toISOString(),
    viewport: '1920x1080',
    url: `${viteUrl}/`,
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

function inspectTrendDom(page) {
  return page.evaluate(() => {
    const card = document.querySelector('.trend-card');
    const labels = Array.from(document.querySelectorAll('.trend-pt-label')).map((el) => el.textContent?.trim());
    const dates = Array.from(document.querySelectorAll('.trend-pt-date')).map((el) => el.textContent?.trim());
    return {
      title: card?.querySelector('.panel-title')?.textContent?.replace(/\s+/g, ' ')?.trim() ?? null,
      windowTag: card?.querySelector('.panel-title .pr')?.textContent?.trim() ?? null,
      dotCount: document.querySelectorAll('.trend-dot').length,
      maskedCount: document.querySelectorAll('.trend-dot.is-masked').length,
      linePath: document.querySelector('.trend-line')?.getAttribute('d') ?? null,
      hint: card?.querySelector('.trend-hint')?.textContent?.trim() ?? null,
      emptyText: card?.querySelector('.trend-empty')?.textContent?.trim() ?? null,
      caption: card?.querySelector('.caption')?.textContent?.trim() ?? null,
      labels,
      dates,
      statusBadge: document.querySelector('.chip-live')?.textContent?.trim() ?? null,
      expiredBanner: document.querySelector('.alert-expired')?.textContent?.replace(/\s+/g, ' ')?.trim() ?? null,
      ringValue: document.querySelector('.ring-value')?.textContent?.trim() ?? null,
      kpiSvgCount: document.querySelectorAll('.kpi-row svg').length,
      sparklineEls: document.querySelectorAll('[class*="sparkline"]').length,
      bodyText: document.body.innerText,
    };
  });
}

async function clickScenarioButton(page, text) {
  return page.evaluate((t) => {
    const btn = Array.from(document.querySelectorAll('.test-scenario-controls .test-btn')).find((b) =>
      (b.textContent ?? '').includes(t)
    );
    if (!btn) return false;
    btn.click();
    return true;
  }, text);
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
    if (req.url().includes('/api/dash/hall-overview')) {
      results.networkRequests.push(req.url());
    }
  });

  const shot = async (name) => {
    await page.screenshot({
      path: join(evidenceDir, name),
      clip: { x: 0, y: 0, width: 1920, height: 1080 },
    });
    console.log(`saved ${name}`);
  };

  try {
    await page.goto(`${viteUrl}/`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.waitForFunction(() => document.querySelectorAll('.trend-dot').length === 7, { timeout: 15000 });

    // ===== A. 标准场景：趋势真实渲染 + T4 无 sparkline =====
    const std = await inspectTrendDom(page);
    results.dom.standard = std;

    record('STD-TREND-WINDOW-LABEL', '趋势面板含窗口标签「近 7 日」', (std.title ?? '').includes('近 7 日'), {
      title: std.title,
    });
    record('STD-TREND-7-POINTS', '折线恰 7 个点 + 7 个日期标签', std.dotCount === 7 && std.dates.length === 7, {
      dotCount: std.dotCount,
      dates: std.dates,
    });
    record(
      'STD-TREND-RATES',
      'D-0 及序列入住率标签真实渲染（含 60.0%/57.5%/50.0%）',
      (std.labels ?? []).includes('60.0%') &&
        (std.labels ?? []).includes('57.5%') &&
        (std.labels ?? []).includes('50.0%'),
      { labels: std.labels }
    );
    const stdLinePts = std.linePath ? (std.linePath.match(/[ML]/g) ?? []).length : 0;
    record('STD-TREND-LINE-ALL-VALID', '全部有效点连成折线（7 坐标）', stdLinePts === 7, {
      linePath: std.linePath,
    });
    record('STD-TREND-NO-MASKED', '标准场景无脱敏点、无小样本提示', std.maskedCount === 0 && std.hint === null, {
      maskedCount: std.maskedCount,
      hint: std.hint,
    });
    record(
      'TREND-T4-NO-SPARKLINE',
      'T4：KPI 卡无迷你趋势线（无 svg、无 sparkline 元素）',
      std.kpiSvgCount === 0 && std.sparklineEls === 0,
      { kpiSvgCount: std.kpiSvgCount, sparklineEls: std.sparklineEls }
    );
    const momValueMatch = /环比[\s：:]*[+-]?\d/.test(std.bodyText);
    record(
      'TREND-T4-NO-MOM-VALUE',
      'T4：页面无任何环比数值（「— 无环比口径」为既有占位声明，非数值）',
      !momValueMatch,
      { momValueMatch }
    );
    record('STD-RATE-60-REGRESSION', '回归：入住率 60.0% 不回退', std.ringValue === '60.0%', {
      ringValue: std.ringValue,
    });
    await shot('screenshot-trend-standard-1920x1080.png');

    // ===== B. 小样本场景：3 人日 "—"＋提示；0 人日 0.0% =====
    const clickedSmp = await clickScenarioButton(page, '小样本保护');
    record('SMP-BTN-CLICK', '页脚「小样本保护」按钮可点击', clickedSmp);
    await page.waitForFunction(() => document.querySelectorAll('.trend-dot.is-masked').length === 2, {
      timeout: 15000,
    });
    const smp = await inspectTrendDom(page);
    results.dom.smallSample = smp;

    record('SMP-TREND-MASKED-DASH', '在住 3 人日（D-2、D-0）显示 "—"（恰 2 个脱敏点）', smp.maskedCount === 2, {
      maskedCount: smp.maskedCount,
      labels: smp.labels,
    });
    record('SMP-TREND-HINT', '带小样本提示「人数不足 5 人，暂不公开展示」', smp.hint === '人数不足 5 人，暂不公开展示', {
      hint: smp.hint,
    });
    record('SMP-TREND-ZERO-DAY', '在住 0 人完整日显示 0.0%（字典 §1.4.2）', (smp.labels ?? []).includes('0.0%'), {
      labels: smp.labels,
    });
    const smpLinePts = smp.linePath ? (smp.linePath.match(/[ML]/g) ?? []).length : 0;
    record('SMP-TREND-LINE-SKIPS-MASKED', '折线跳过脱敏点（5 个有效点连接）', smpLinePts === 5, {
      linePath: smp.linePath,
    });
    const leaked3 = /(^|[^\d.])7\.5%/.test(smp.bodyText) || smp.bodyText.includes('3人');
    record('SMP-TREND-NO-LEAK', '无 7.5% 或 "3人" 泄露（脱敏彻底）', !leaked3, {
      has75: /(^|[^\d.])7\.5%/.test(smp.bodyText),
      has3persons: smp.bodyText.includes('3人'),
    });
    record(
      'SMP-NETWORK-SCENARIO',
      '页面实际请求携带 scenario=small-sample',
      results.networkRequests.some((u) => u.includes('scenario=small-sample')),
      results.networkRequests
    );
    await shot('screenshot-trend-small-sample-1920x1080.png');

    // ===== C. 过期场景：标注 + 保留已读趋势 =====
    const clickedExp = await clickScenarioButton(page, '过期快照');
    record('EXP-BTN-CLICK', '页脚「过期快照」按钮可点击', clickedExp);
    await page.waitForFunction(() => document.querySelector('.alert-expired') !== null, { timeout: 15000 });
    const exp = await inspectTrendDom(page);
    results.dom.expired = exp;

    record('EXP-TREND-BANNER', '显著标注「快照已过期」警示横幅', (exp.expiredBanner ?? '').includes('已过期'), {
      expiredBanner: exp.expiredBanner,
    });
    record('EXP-TREND-STATUS', '状态徽章显示「快照已过期」', exp.statusBadge === '快照已过期', {
      statusBadge: exp.statusBadge,
    });
    record(
      'EXP-TREND-KEPT',
      '过期后保留已读趋势数据（7 点折线仍在，不静默清空）',
      exp.dotCount === 7 && exp.linePath !== null && (exp.labels ?? []).includes('60.0%'),
      { dotCount: exp.dotCount, labels: exp.labels }
    );
    await shot('screenshot-trend-expired-1920x1080.png');

    // ===== D. 整序列小样本保护：占位「暂无趋势数据」 =====
    const clickedTp = await clickScenarioButton(page, '7 日趋势全保护');
    record('TP-BTN-CLICK', '页脚新增「7 日趋势全保护」验证按钮可点击', clickedTp);
    await page.waitForFunction(() => document.querySelector('.trend-empty') !== null, { timeout: 15000 });
    const tp = await inspectTrendDom(page);
    results.dom.trendProtected = tp;

    record('TP-TREND-EMPTY', '整条序列无有效点 → 占位「暂无趋势数据」', tp.emptyText === '暂无趋势数据', {
      emptyText: tp.emptyText,
    });
    record('TP-TREND-NO-LINE', '全保护序列不渲染折线与数据点', tp.linePath === null && tp.dotCount === 0, {
      linePath: tp.linePath,
      dotCount: tp.dotCount,
    });
    record(
      'TP-NETWORK-SCENARIO',
      '页面实际请求携带 scenario=trend-protected',
      results.networkRequests.some((u) => u.includes('scenario=trend-protected')),
      results.networkRequests
    );
    await shot('screenshot-trend-protected-1920x1080.png');

    const failed = results.assertions.filter((a) => !a.passed);
    results.meta.summary = `${results.assertions.length - failed.length}/${results.assertions.length} 断言通过`;
    console.log(`\n${results.meta.summary}；截图 4 张已保存`);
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
