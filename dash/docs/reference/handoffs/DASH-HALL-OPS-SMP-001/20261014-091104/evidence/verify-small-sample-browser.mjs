/**
 * DASH-HALL-OPS-SMP-001 浏览器程序化验证（1920×1080）
 * 验证目标（任务包执行要求 5 / 验收 001、002、003 页面侧）：
 *   A. 标准场景：入住率 60.0% 不回退，四卡片 40/24/12/4，构成条三段正常渲染。
 *   B. small-sample 场景（40/3/35/2）：
 *     - 入住率显示 "—"，环心提示「人数不足 5 人，暂不公开展示」；
 *     - 在住/预约保留卡片与构成图例脱敏为 "—"；
 *     - 构成条不渲染可反推的分段比例，改中性占位并标注小样本保护；
 *     - 豁免项 totalBeds=40、vacant=35 正常展示；
 *     - 页面可见文本与 aria/title 属性不出现 occupied 推导百分比（7.5%）与 reserved 推导百分比（5.0%）。
 * 运行前置：npm run dev:api -- --demo-scenarios（127.0.0.1:3100）
 *           npm run dev -- --port 5174 --strictPort（本脚本经 Vite 同源代理取数）
 * 产物：screenshot-standard-1920x1080.png、screenshot-small-sample-1920x1080.png、
 *       browser-verification.json（断言结果与网络请求记录）
 */
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const viteUrl = 'http://localhost:5174';
// 注意：fileURLToPath(new URL('.', ...)) 带尾部分隔符；统一用 join 拼接，避免 dirname 吞级
const evidenceDir = fileURLToPath(new URL('.', import.meta.url));

const results = {
  meta: {
    command: 'node evidence/verify-small-sample-browser.mjs（前置：dev:api --demo-scenarios + vite --port 5174）',
    executedAt: new Date().toISOString(),
    viewport: '1920x1080',
    url: `${viteUrl}/`,
  },
  networkRequests: [],
  assertions: [],
  standardDom: null,
  smallSampleDom: null,
};

function record(id, description, passed, details) {
  results.assertions.push({ id, description, passed: Boolean(passed), details: details ?? null });
  console.log(`${passed ? 'PASS' : 'FAIL'} [${id}] ${description}${details ? ' -> ' + JSON.stringify(details) : ''}`);
  if (!passed) {
    process.exitCode = 1;
  }
}

function inspectDom(page) {
  return page.evaluate(() => {
    const kpiCards = Array.from(document.querySelectorAll('.kpi-row .card')).map((card) => ({
      kicker: card.querySelector('.kicker-zh')?.textContent?.trim() ?? null,
      value: card.querySelector('.kpi-value')?.textContent?.trim() ?? null,
      sub: card.querySelector('.kpi-sub .sub-s1')?.textContent?.trim() ?? null,
    }));
    const legendItems = Array.from(document.querySelectorAll('.composition-legend .legend-item')).map((item) => ({
      label: item.textContent?.replace(/\s+/g, ' ')?.trim() ?? null,
      count: item.querySelector('.legend-n')?.textContent?.trim() ?? null,
      pct: item.querySelector('.legend-pct')?.textContent?.trim() ?? null,
    }));
    const titles = Array.from(document.querySelectorAll('[title]')).map((el) => el.getAttribute('title'));
    const ariaLabels = Array.from(document.querySelectorAll('[aria-label]')).map((el) =>
      el.getAttribute('aria-label')
    );
    return {
      statusBadge: document.querySelector('.chip-live')?.textContent?.trim() ?? null,
      spaceBadge: document.querySelector('.chip-demo')?.textContent?.trim() ?? null,
      ringValue: document.querySelector('.ring-value')?.textContent?.trim() ?? null,
      ringHint: document.querySelector('.ring-hint')?.textContent?.trim() ?? null,
      barSegCount: document.querySelectorAll('.bar-seg').length,
      barProtectedNote: document.querySelector('.bar-stack.is-protected .bar-protected-note')?.textContent?.trim() ?? null,
      barProtectedAria: document.querySelector('.bar-stack.is-protected')?.getAttribute('aria-label') ?? null,
      barSegTitles: titles,
      ariaLabels,
      bodyText: document.body.innerText,
      kpiCards,
      legendItems,
      viewport: { w: window.innerWidth, h: window.innerHeight },
    };
  });
}

async function waitForText(page, selector, text, timeoutMs = 10000) {
  await page.waitForFunction(
    (sel, expected) => {
      const el = document.querySelector(sel);
      return el !== null && (el.textContent ?? '').trim() === expected;
    },
    { timeout: timeoutMs },
    selector,
    text
  );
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

  try {
    // ===== A. 标准场景（默认加载，标准演示 40/24/12/4）=====
    await page.goto(`${viteUrl}/`, { waitUntil: 'networkidle0', timeout: 30000 });
    await waitForText(page, '.ring-value', '60.0%');
    const standard = await inspectDom(page);
    results.standardDom = standard;

    record(
      'STD-RATE-60',
      '标准场景入住率 60.0% 不回退（验收 002 回归）',
      standard.ringValue === '60.0%'
    );
    record(
      'STD-CARDS',
      '标准场景四卡片 40/24/12/4',
      standard.kpiCards.length === 4 &&
        standard.kpiCards[0].value?.startsWith('40') &&
        standard.kpiCards[1].value?.startsWith('24') &&
        standard.kpiCards[2].value?.startsWith('12') &&
        standard.kpiCards[3].value?.startsWith('4'),
      standard.kpiCards.map((c) => c.value)
    );
    record('STD-BAR-SEGMENTS', '标准场景构成条三段渲染', standard.barSegCount === 3);
    await page.screenshot({
      path: join(evidenceDir, 'screenshot-standard-1920x1080.png'),
      clip: { x: 0, y: 0, width: 1920, height: 1080 },
    });
    console.log('saved screenshot-standard-1920x1080.png');

    // ===== B. 触发小样本保护场景（页脚按钮）=====
    const clicked = await page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('.test-scenario-controls .test-btn')).find((b) =>
        (b.textContent ?? '').includes('小样本保护')
      );
      if (!btn) return false;
      btn.click();
      return true;
    });
    record('SMP-BTN-CLICK', '页脚「小样本保护 (40/3/35/2)」验证按钮存在并可点击', clicked);

    await page.waitForFunction(() => document.querySelector('.ring-hint') !== null, { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 300)); // 等待视图稳定
    const smp = await inspectDom(page);
    results.smallSampleDom = smp;

    // 验收 001：入住率 "—" + 提示 + 状态保持 ready（受限）
    record('SMP-RATE-MASKED', '入住率显示 "—"（不出现百分比）', smp.ringValue === '—', { ringValue: smp.ringValue });
    record(
      'SMP-RATE-HINT',
      '环心辅助提示「人数不足 5 人，暂不公开展示」',
      (smp.ringHint ?? '') === '人数不足 5 人，暂不公开展示',
      { ringHint: smp.ringHint }
    );
    record(
      'SMP-STATUS-READY',
      '状态保持 ready（正常供数），不转为空态/校验失败',
      (smp.statusBadge ?? '') === '正常供数',
      { statusBadge: smp.statusBadge }
    );

    // 验收 003：occupied / reserved 脱敏，豁免项正常
    const occupiedCard = smp.kpiCards.find((c) => c.kicker === '在住');
    const vacantCard = smp.kpiCards.find((c) => c.kicker === '空闲');
    const reservedCard = smp.kpiCards.find((c) => c.kicker === '预约保留');
    const totalCard = smp.kpiCards.find((c) => c.kicker === '总床位');
    record(
      'SMP-KPI-TOTAL-EXEMPT',
      '豁免项 totalBeds=40 正常展示',
      (totalCard?.value ?? '').startsWith('40'),
      { value: totalCard?.value }
    );
    record('SMP-KPI-OCCUPIED-MASKED', '在住卡片数值脱敏为 "—"（保留单位）', occupiedCard?.value === '—人', { value: occupiedCard?.value });
    record(
      'SMP-KPI-OCCUPIED-HINT',
      '在住卡片辅助提示「人数不足 5 人，暂不公开展示」',
      (occupiedCard?.sub ?? '') === '人数不足 5 人，暂不公开展示',
      { sub: occupiedCard?.sub }
    );
    record('SMP-KPI-VACANT-EXEMPT', '豁免项 vacant=35 正常展示', vacantCard?.value === '35张', { value: vacantCard?.value });
    record('SMP-KPI-RESERVED-MASKED', '预约保留卡片数值脱敏为 "—"（保留单位）', reservedCard?.value === '—张', { value: reservedCard?.value });

    // 构成图例
    const occLegend = smp.legendItems.find((l) => (l.label ?? '').startsWith('在住'));
    const vacLegend = smp.legendItems.find((l) => (l.label ?? '').startsWith('空闲'));
    const resLegend = smp.legendItems.find((l) => (l.label ?? '').startsWith('预约保留'));
    record('SMP-LEGEND-OCCUPIED-MASKED', '图例在住数量与比例脱敏 "—"', occLegend?.count === '—' && occLegend?.pct === '—', occLegend);
    record('SMP-LEGEND-VACANT-EXEMPT', '图例空闲豁免展示 35 / 87.5%', vacLegend?.count === '35' && vacLegend?.pct === '87.5%', vacLegend);
    record('SMP-LEGEND-RESERVED-MASKED', '图例预约保留数量与比例脱敏 "—"', resLegend?.count === '—' && resLegend?.pct === '—', resLegend);

    // 构成条：不再渲染可反推的分段比例，改中性占位并标注小样本保护
    record(
      'SMP-BAR-PLACEHOLDER',
      '构成条为中性占位（无 bar-seg 分段），标注小样本保护',
      smp.barSegCount === 0 &&
        (smp.barProtectedNote ?? '') === '小样本保护 · 构成明细暂不公开展示',
      { barSegCount: smp.barSegCount, note: smp.barProtectedNote }
    );

    // 验收 001/003：页面可见文本与 aria/title 不出现 occupied 推导百分比与精确值。
    // 注意：空闲（豁免项 vacant=35）的合法占比 87.5% 含子串 "7.5%"，
    // 故用左边界正则排除「87.5% 内嵌命中」，仅检测独立出现的 7.5% / 5.0%。
    const derivedPctPatterns = [/(^|[^\d.])7\.5%/, /(^|[^\d.])5\.0%/];
    const leakedPct = derivedPctPatterns
      .filter((re) => re.test(smp.bodyText))
      .map((re) => String(re));
    record(
      'SMP-NO-DERIVED-PCT-TEXT',
      '可见文本不独立出现可反推百分比（7.5% / 5.0%）',
      leakedPct.length === 0,
      { leakedPct }
    );
    const leakedTitlePct = smp.barSegTitles.filter((t) => (t ?? '').includes('%'));
    record('SMP-NO-TITLE-ATTR-PCT', '无任何 title 属性携带构成百分比', leakedTitlePct.length === 0, { leakedTitlePct });
    const leakedAria = smp.ariaLabels.filter((a) => (a ?? '').includes('%') || (a ?? '').includes('7.5'));
    record('SMP-NO-ARIA-PCT', 'aria 属性不出现构成百分比', leakedAria.length === 0, { leakedAria });
    record(
      'SMP-NO-OCCUPIED-EXACT-TEXT',
      '可见文本不出现 occupied 精确值 "3人"',
      !smp.bodyText.includes('3人'),
      null
    );
    record(
      'SMP-NETWORK-SCENARIO',
      '页面实际请求携带 scenario=small-sample',
      results.networkRequests.some((u) => u.includes('scenario=small-sample')),
      results.networkRequests
    );

    await page.screenshot({
      path: join(evidenceDir, 'screenshot-small-sample-1920x1080.png'),
      clip: { x: 0, y: 0, width: 1920, height: 1080 },
    });
    console.log('saved screenshot-small-sample-1920x1080.png');

    const failed = results.assertions.filter((a) => !a.passed);
    results.meta.summary = `${results.assertions.length - failed.length}/${results.assertions.length} 断言通过`;
    console.log(`\n${results.meta.summary} 断言通过；截图 2 张已保存`);
  } finally {
    await browser.close();
    const { writeFileSync } = await import('node:fs');
    writeFileSync(
      join(evidenceDir, 'browser-verification.json'),
      JSON.stringify(results, null, 2),
      'utf8'
    );
    console.log('saved browser-verification.json');
  }
}

main().catch((err) => {
  console.error('Browser verification failed:', err);
  process.exitCode = 1;
});
