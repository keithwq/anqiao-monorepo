/**
 * DASH-HALL-OPS-SMP-AUDIT-001 independent browser probe.
 * Own puppeteer script. Does not execute implementation handoff scripts.
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const VITE = process.env.AUDIT_VITE_URL || 'http://127.0.0.1:5188';
const CHROME = process.env.AUDIT_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR = process.env.AUDIT_BROWSER_DIR;
const OUT_JSON = process.env.AUDIT_BROWSER_OUT;

const checks = [];
const network = [];
function rec(id, ok, detail) {
  checks.push({ id, ok, detail });
}

function collectDom() {
  const nodes = Array.from(document.querySelectorAll('body *'));
  const texts = [];
  const attrs = [];
  for (const el of nodes) {
    const own = Array.from(el.childNodes)
      .filter((n) => n.nodeType === Node.TEXT_NODE)
      .map((n) => n.textContent || '')
      .join('');
    if (own.trim()) texts.push(own);
    for (const name of ['aria-label', 'title', 'aria-describedby', 'alt']) {
      const value = el.getAttribute(name);
      if (value) attrs.push({ name, value, tag: el.tagName });
    }
  }
  const svgTexts = Array.from(document.querySelectorAll('svg text')).map((el) => el.textContent || '');
  const paths = Array.from(document.querySelectorAll('svg path.trend-line')).map((el) => el.getAttribute('d') || '');
  const maskedDots = document.querySelectorAll('svg circle.trend-dot.is-masked').length;
  const plainDots = document.querySelectorAll('svg circle.trend-dot:not(.is-masked)').length;
  const sparkline = document.querySelectorAll('svg.sparkline, .sparkline, [data-sparkline]').length;
  return {
    bodyText: document.body.innerText,
    texts,
    attrs,
    svgTexts,
    paths,
    maskedDots,
    plainDots,
    sparkline,
    statusText: document.querySelector('.chip-live')?.textContent || '',
    ring: document.querySelector('.ring-value')?.textContent?.trim() || '',
    trendCardText: document.querySelector('.trend-card')?.innerText || '',
    compositionText: document.querySelector('.composition-card')?.innerText || '',
    footerHidden: (() => {
      const el = document.querySelector('.test-scenario-controls');
      if (!el) return null;
      return getComputedStyle(el).display;
    })(),
  };
}

function visibleBlob(dom) {
  return [dom.bodyText, ...dom.attrs.map((a) => a.value), ...dom.svgTexts].join('\n');
}

async function clickScenario(page, label) {
  await page.evaluate((wanted) => {
    const buttons = Array.from(document.querySelectorAll('.test-scenario-controls button'));
    const button = buttons.find((el) => (el.textContent || '').includes(wanted));
    if (!button) throw new Error(`scenario button not found: ${wanted}`);
    button.click();
  }, label);
  await page.waitForFunction(
    (wanted) => {
      const active = document.querySelector('.test-scenario-controls button.active');
      return active && (active.textContent || '').includes(wanted);
    },
    { timeout: 8000 },
    label
  );
  await new Promise((resolve) => setTimeout(resolve, 400));
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  defaultViewport: { width: 1920, height: 1080 },
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  page.on('response', async (response) => {
    const url = response.url();
    if (!url.includes('/api/dash/hall-overview')) return;
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    network.push({ url, status: response.status(), body });
  });

  await page.goto(VITE, { waitUntil: 'networkidle0', timeout: 30000 });
  await page.waitForFunction(() => (document.body.innerText || '').includes('60.0%'), { timeout: 10000 });

  async function shot(name) {
    const file = join(OUT_DIR, name);
    await page.screenshot({ path: file, fullPage: false });
    return `docs/reference/audits/DASH-HALL-OPS-SMP-AUDIT-001/20261014-234840/evidence/screenshots/${name}`;
  }

  const standardDom = await page.evaluate(collectDom);
  const standardBlob = visibleBlob(standardDom);
  rec('BR-STANDARD-RATE', standardDom.ring === '60.0%' && standardBlob.includes('60.0%') && standardBlob.includes('正常供数'), {
    ring: standardDom.ring,
    status: standardDom.statusText,
  });
  rec(
    'BR-STANDARD-TREND',
    standardDom.trendCardText.includes('近 7 日') &&
      standardDom.svgTexts.filter((t) => /^\d+\.\d%$/.test(t.trim())).length === 7 &&
      standardDom.paths.length === 1 &&
      standardDom.plainDots === 7 &&
      standardDom.maskedDots === 0,
    {
      labels: standardDom.svgTexts,
      paths: standardDom.paths.length,
      dots: { plain: standardDom.plainDots, masked: standardDom.maskedDots },
    }
  );
  rec(
    'BR-T4-NO-SPARKLINE',
    standardDom.sparkline === 0 &&
      !/环比\s*[+-]?\d/.test(standardBlob) &&
      standardBlob.includes('无环比口径') &&
      standardBlob.includes('趋势口径待冻结'),
    { sparklineNodes: standardDom.sparkline }
  );
  const standardShot = await shot('standard-1920x1080.png');

  await clickScenario(page, '小样本保护');
  const smallDom = await page.evaluate(collectDom);
  const smallBlob = visibleBlob(smallDom);
  const leakedRate = /(?:^|[^.\d足])7\.5%|7\.50%/.test(smallBlob);
  const leakedCount =
    /(?:^|[^\d足])3\s*人/.test(smallBlob) ||
    smallDom.attrs.some((a) => /(?:^|[^\d足])3\s*人|7\.5%/.test(a.value));
  const maskedLabels = smallDom.svgTexts.filter((t) => t.trim() === '—');
  const zeroLabels = smallDom.svgTexts.filter((t) => t.trim() === '0.0%');
  const numericTrendLabels = smallDom.svgTexts.filter((t) => /^\d+\.\d%$/.test(t.trim()));
  rec(
    'BR-SMALL-SAMPLE-MASK',
    smallDom.ring === '—' &&
      smallBlob.includes('人数不足 5 人，暂不公开展示') &&
      smallBlob.includes('正常供数') &&
      smallBlob.includes('小样本保护 · 构成明细暂不公开展示') &&
      !leakedRate &&
      !leakedCount &&
      smallDom.attrs.some((a) => a.value.includes('小样本保护中，床位构成比例不予展示')),
    {
      ring: smallDom.ring,
      status: smallDom.statusText,
      leakedRate,
      leakedCount,
      composition: smallDom.compositionText,
    }
  );
  rec(
    'BR-SMALL-TREND-MASK',
    maskedLabels.length >= 1 &&
      zeroLabels.length === 1 &&
      numericTrendLabels.length === 5 &&
      smallDom.maskedDots >= 1 &&
      smallDom.paths.length === 1 &&
      !smallDom.svgTexts.some((t) => /(^|[^.\d])7\.5%/.test(t.trim())) &&
      !smallDom.attrs.some((a) => /7\.5%|occupied/.test(a.value)) &&
      (smallDom.paths[0] || '').split(/(?=[ML])/).length === 5,
    {
      maskedLabels: maskedLabels.length,
      zeroLabels,
      numericTrendLabels,
      maskedDots: smallDom.maskedDots,
      plainDots: smallDom.plainDots,
      pathCount: smallDom.paths.length,
      svgTexts: smallDom.svgTexts,
    }
  );
  rec(
    'BR-A1-SMALL-VISIBLE',
    !leakedRate && !leakedCount,
    { leakedRate, leakedCount, ring: smallDom.ring }
  );
  const smallShot = await shot('small-sample-1920x1080.png');

  await clickScenario(page, '7 日趋势全保护');
  const protectedDom = await page.evaluate(collectDom);
  const protectedBlob = visibleBlob(protectedDom);
  rec(
    'BR-TREND-PROTECTED-PLACEHOLDER',
    protectedDom.trendCardText.includes('暂无趋势数据') &&
      protectedDom.paths.length === 0 &&
      protectedDom.ring === '—' &&
      protectedBlob.includes('人数不足 5 人，暂不公开展示') &&
      !/(?:^|[^.\d足])7\.5%/.test(protectedBlob),
    { trend: protectedDom.trendCardText, ring: protectedDom.ring, paths: protectedDom.paths.length }
  );
  const protectedShot = await shot('trend-protected-1920x1080.png');

  await clickScenario(page, '过期快照');
  const expiredDom = await page.evaluate(collectDom);
  const expiredBlob = visibleBlob(expiredDom);
  rec(
    'BR-EXPIRED-RETAIN',
    expiredDom.statusText.includes('快照已过期') &&
      expiredBlob.includes('快照已过期') &&
      expiredDom.ring === '60.0%' &&
      expiredDom.svgTexts.filter((t) => /^\d+\.\d%$/.test(t.trim())).length === 7 &&
      expiredDom.paths.length === 1,
    { status: expiredDom.statusText, ring: expiredDom.ring, labels: expiredDom.svgTexts }
  );
  const expiredShot = await shot('expired-1920x1080.png');

  await clickScenario(page, '零床位空态');
  const emptyDom = await page.evaluate(collectDom);
  rec(
    'BR-EMPTY',
    emptyDom.statusText.includes('零床位空态') &&
      emptyDom.ring === '—' &&
      !emptyDom.bodyText.includes('入住率\n0.0%') &&
      !emptyDom.bodyText.includes('入住率 0.0%') &&
      emptyDom.trendCardText.includes('暂无趋势数据'),
    { status: emptyDom.statusText, ring: emptyDom.ring, trend: emptyDom.trendCardText }
  );
  const emptyShot = await shot('empty-1920x1080.png');

  await clickScenario(page, '校验失败');
  const invalidDom = await page.evaluate(collectDom);
  rec(
    'BR-INVALID',
    invalidDom.bodyText.includes('数据校验未通过') &&
      invalidDom.bodyText.includes('invalid-data') &&
      !invalidDom.bodyText.includes('60.0%'),
    { status: invalidDom.statusText }
  );
  const invalidShot = await shot('invalid-1920x1080.png');

  await clickScenario(page, '网络错误');
  const errorDom = await page.evaluate(collectDom);
  rec(
    'BR-ERROR',
    errorDom.bodyText.includes('快照获取异常') &&
      errorDom.statusText.includes('请求异常') &&
      !errorDom.bodyText.includes('60.0%') &&
      !errorDom.bodyText.includes('points'),
    { status: errorDom.statusText }
  );
  const errorShot = await shot('error-1920x1080.png');

  await page.evaluate(() => {
    const button = Array.from(document.querySelectorAll('button')).find((el) => (el.textContent || '').trim() === '真实数据');
    if (!button) throw new Error('real toggle missing');
    button.click();
  });
  await page.waitForFunction(() => (document.body.innerText || '').includes('未接入'), { timeout: 8000 });
  await new Promise((resolve) => setTimeout(resolve, 300));
  const realDom = await page.evaluate(collectDom);
  rec(
    'BR-REAL',
    realDom.statusText.includes('未接入') &&
      realDom.bodyText.includes('真实数据未接入') &&
      !realDom.bodyText.includes('60.0%') &&
      !realDom.bodyText.includes('近 7 日入住趋势'),
    { status: realDom.statusText }
  );
  const realShot = await shot('real-not-connected-1920x1080.png');

  const hallCalls = network.filter((item) => item.url.includes('/api/dash/hall-overview'));
  rec(
    'BR-NETWORK-COVERAGE',
    hallCalls.some((item) => item.url.endsWith('space=demo') && item.status === 200) &&
      hallCalls.some((item) => item.url.includes('scenario=small-sample') && item.status === 200) &&
      hallCalls.some((item) => item.url.includes('scenario=trend-protected') && item.status === 200) &&
      hallCalls.some((item) => item.url.includes('scenario=expired') && item.status === 200) &&
      hallCalls.some((item) => item.url.includes('scenario=empty') && item.status === 200) &&
      hallCalls.some((item) => item.url.includes('scenario=invalid') && item.status === 200) &&
      hallCalls.some((item) => item.url.includes('scenario=error') && item.status === 500) &&
      hallCalls.some((item) => item.url.endsWith('space=real') && item.status === 503),
    hallCalls.map((item) => ({ url: item.url, status: item.status }))
  );

  const out = {
    probe: 'audit-browser-probe',
    writtenBy: 'DASH-HALL-OPS-SMP-AUDIT-001 session 20261014-234840',
    vite: VITE,
    chrome: CHROME,
    viewport: '1920x1080',
    visualInspection: 'programmatic DOM/SVG/network only; screenshots saved for human review, not judged as image content by this audit',
    runAt: new Date().toISOString(),
    failures: checks.filter((c) => !c.ok).length,
    checks,
    screenshots: {
      standard: standardShot,
      smallSample: smallShot,
      trendProtected: protectedShot,
      expired: expiredShot,
      empty: emptyShot,
      invalid: invalidShot,
      error: errorShot,
      real: realShot,
    },
    network: hallCalls,
  };
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ failures: out.failures, checks: checks.map((c) => ({ id: c.id, ok: c.ok })) }, null, 2));
  if (out.failures > 0) process.exitCode = 1;
} finally {
  await browser.close();
}
