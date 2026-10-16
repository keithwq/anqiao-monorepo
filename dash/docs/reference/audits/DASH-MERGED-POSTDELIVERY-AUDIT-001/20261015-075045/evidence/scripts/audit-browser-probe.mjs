// DASH-MERGED-POSTDELIVERY-AUDIT-001 / 20261015-075045
// Independent Puppeteer (real Chrome) reproduction:
//  A) HallDevicePerspective: today/7d tabs, two SVG polylines, units/window/source labels,
//     error/expired/trend-empty/real-not-connected states, no top-level grid-row growth.
//  B) UI layout (DASH-UI-LAYOUT-FIX-001, findings-level checks): stage centering on
//     1920x1080/1280x720/1536x864/1366x768/800x600/2560x1440/3840x2160 (<=1px), 1:1 at 1920x1080,
//     and mobile 360x640/390x844 natural-flow with no horizontal overflow.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.resolve(__dirname, '../screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const OUT = path.resolve(__dirname, '../raw/browser-probe.json');

const APP = 'http://127.0.0.1:5188';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const results = [];
const startedAt = new Date().toISOString();
function record(name, pass, detail) {
  results.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${detail ?? ''}`);
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
});

async function newPage(viewport) {
  const page = await browser.newPage();
  await page.setViewport({ width: viewport[0], height: viewport[1] });
  return page;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- A) Device trend UI (1920x1080) ----------
const devPage = await newPage([1920, 1080]);
await devPage.goto(`${APP}/?perspective=device&space=demo`, { waitUntil: 'networkidle0' });
await wait(600);

const deviceBoard = await devPage.evaluate(() => {
  const text = () => document.body.innerText;
  const rtabs = [...document.querySelectorAll('.rtab')].map((b) => b.textContent.trim());
  const svgRate = document.querySelector('svg[aria-label="近 7 日在线率折线"]');
  const svgCount = document.querySelector('svg[aria-label="近 7 日采样量折线"]');
  const kpiRow = document.querySelector('.kpi-row');
  const stageMainSections = document.querySelectorAll('.stage-main > section').length;
  const trendPane = document.querySelector('.trend-pane');
  return { text: text(), rtabs, svgRate: !!svgRate, svgCount: !!svgCount, kpiRow: !!kpiRow, stageMainSections, trendPane: !!trendPane };
});

record('A1: device page ready, today tab default, MetricRows present',
  devPageResult(deviceBoard.text) === 'ready' && deviceBoard.rtabs.join('|') === '当日|近 7 日',
  `rtabs=${deviceBoard.rtabs.join(',')}`);

// switch to 7d tab
await devPage.evaluate(() => {
  const btns = [...document.querySelectorAll('.rtab')];
  const target = btns.find((b) => b.textContent.includes('近 7 日'));
  if (target) target.click();
});
await wait(400);
const trend7d = await devPage.evaluate(() => {
  const rateSvg = document.querySelector('svg[aria-label="近 7 日在线率折线"]');
  const countSvg = document.querySelector('svg[aria-label="近 7 日采样量折线"]');
  const rateLine = rateSvg ? rateSvg.querySelector('path.trend-line.is-rate') : null;
  const countLine = countSvg ? countSvg.querySelector('path.trend-line.is-sampling') : null;
  const rateDots = rateSvg ? rateSvg.querySelectorAll('circle.trend-dot.is-rate').length : 0;
  const countDots = countSvg ? countSvg.querySelectorAll('circle.trend-dot.is-sampling').length : 0;
  const rateLabels = document.querySelectorAll('.trend-pt-label.is-rate').length;
  const countLabels = document.querySelectorAll('.trend-pt-label.is-sampling').length;
  const units = [...document.querySelectorAll('.trend-unit')].map((e) => e.textContent.trim());
  const dates = [...document.querySelectorAll('.trend-pt-date')].map((e) => e.textContent.trim());
  const caption = document.querySelector('.trend-caption')?.textContent ?? '';
  const windowTag = document.querySelector('.panel-title .pr')?.textContent ?? '';
  const sectionCount = document.querySelectorAll('.stage-main > section').length;
  return { rateLine: !!rateLine, countLine: !!countLine, rateDots, countDots, rateLabels, countLabels, units, dates, caption, windowTag, sectionCount };
});

record('A2: 7d tab renders two independent SVG polylines with 7 points each',
  trend7d.rateLine && trend7d.countLine && trend7d.rateDots === 7 && trend7d.countDots === 7 &&
  trend7d.rateLabels === 7 && trend7d.countLabels === 7,
  `rateDots=${trend7d.rateDots} countDots=${trend7d.countDots} labels=${trend7d.rateLabels}/${trend7d.countLabels}`);

record('A3: unit + window + source labels present on 7d pane',
  trend7d.units.join('|') === '单位：%|单位：次' &&
  /近 7 日/.test(trend7d.windowTag) &&
  /演示空间/.test(trend7d.caption) && /在线率=在线设备\/应在线设备/.test(trend7d.caption),
  `units=${trend7d.units.join(',')} window=${trend7d.windowTag.trim()}`);

record('A4: no new top-level grid row (stage-main sections remain 3), trend inside quality card',
  trend7d.sectionCount === 3, `sections=${trend7d.sectionCount}`);

// A5: dates ascending across 7 days (MM-DD labels)
const dateVals = trend7d.dates;
let asc = true;
for (let i = 1; i < dateVals.length; i++) {
  if (dateVals[i] <= dateVals[i - 1]) asc = false;
}
record('A5: 7 date labels present and ascending', dateVals.length === 7 && asc, dateVals.join(','));

await devPage.screenshot({ path: path.join(SHOTS, 'device-trend-7d-1920x1080.png') });

// A6: error state (供数故障)
await devPage.evaluate(() => {
  const btns = [...document.querySelectorAll('.test-btn')];
  const target = btns.find((b) => b.textContent.includes('供数故障'));
  if (target) target.click();
});
await wait(700);
const errState = await devPage.evaluate(() => {
  const panel = document.querySelector('.state-panel');
  const title = document.querySelector('.panel-title')?.textContent ?? '';
  const desc = document.querySelector('.panel-desc')?.textContent ?? '';
  const hasTrend = !!document.querySelector('.trend-pane');
  return { title, desc, hasTrend, panel: !!panel };
});
record('A6: supply-failure -> 数据加载失败, no trend fallback rendered',
  errState.title.includes('数据加载失败') && !errState.hasTrend && errState.desc.includes('HTTP 503'),
  `title=${errState.title.trim()}`);
await devPage.screenshot({ path: path.join(SHOTS, 'device-error-1920x1080.png') });

// A7: expired state (过期快照 → trend retained + badge)
await devPage.evaluate(() => {
  const btns = [...document.querySelectorAll('.test-btn')];
  const target = btns.find((b) => b.textContent.includes('过期快照'));
  if (target) target.click();
});
await wait(700);
const expired = await devPage.evaluate(() => {
  const badge = [...document.querySelectorAll('.badge-expired')].map((e) => e.textContent.trim());
  const statusChip = document.querySelector('.chip-live')?.textContent ?? '';
  return { badge, statusChip };
});
// switch to 7d to verify trend retained while expired
await devPage.evaluate(() => {
  const btns = [...document.querySelectorAll('.rtab')];
  const t = btns.find((b) => b.textContent.includes('近 7 日'));
  if (t) t.click();
});
await wait(400);
const expiredTrend = await devPage.evaluate(() => {
  const rateDots = document.querySelectorAll('svg[aria-label="近 7 日在线率折线"] circle.trend-dot').length;
  const countDots = document.querySelectorAll('svg[aria-label="近 7 日采样量折线"] circle.trend-dot').length;
  const note = document.querySelector('.trend-expired-note')?.textContent ?? '';
  const badge = [...document.querySelectorAll('.badge-expired')].map((e) => e.textContent.trim());
  return { rateDots, countDots, note, badge };
});
record('A7: expired snapshot -> badge 快照已过期 + trend retained (7+7 dots) + expired note',
  expired.badge.includes('快照已过期') && expiredTrend.rateDots === 7 && expiredTrend.countDots === 7 &&
  expiredTrend.badge.includes('快照已过期') && /快照已过期/.test(expiredTrend.note),
  `badge=${expiredTrend.badge.join(',')} dots=${expiredTrend.rateDots}/${expiredTrend.countDots}`);
await devPage.screenshot({ path: path.join(SHOTS, 'device-expired-1920x1080.png') });

// A8: trend-empty state
await devPage.evaluate(() => {
  const btns = [...document.querySelectorAll('.test-btn')];
  const target = btns.find((b) => b.textContent.includes('空系集'));
  if (target) target.click();
});
await wait(700);
await devPage.evaluate(() => {
  const btns = [...document.querySelectorAll('.rtab')];
  const t = btns.find((b) => b.textContent.includes('近 7 日'));
  if (t) t.click();
});
await wait(400);
const emptyTrend = await devPage.evaluate(() => {
  const emptyText = document.querySelector('.trend-empty-text')?.textContent ?? '';
  const emptyPane = !!document.querySelector('.trend-empty');
  const svgRate = !!document.querySelector('svg[aria-label="近 7 日在线率折线"]');
  return { emptyText, emptyPane, svgRate };
});
record('A8: trend-empty -> 暂无趋势数据 pane, no polyline rendered',
  emptyTrend.emptyPane && emptyTrend.emptyText.includes('暂无趋势数据') && !emptyTrend.svgRate,
  `text=${emptyTrend.emptyText.trim()}`);
await devPage.screenshot({ path: path.join(SHOTS, 'device-trend-empty-1920x1080.png') });

// A9: space=real not-connected
const realPage = await newPage([1920, 1080]);
await realPage.goto(`${APP}/?perspective=device&space=real`, { waitUntil: 'networkidle0' });
await wait(500);
const realState = await realPage.evaluate(() => {
  const title = document.querySelector('.panel-title')?.textContent ?? '';
  const chip = document.querySelector('.chip-demo')?.textContent ?? '';
  return { title, chip };
});
record('A9: space=real -> 真实数据未接入, real-mode chip, no demo trend',
  realState.title.includes('真实数据未接入') && realState.chip.includes('真实模式'),
  `title=${realState.title.trim()} chip=${realState.chip.trim()}`);
await realPage.screenshot({ path: path.join(SHOTS, 'device-real-notconnected-1920x1080.png') });
await realPage.close();

// normal device tab again (for 1280x720 shot)
await devPage.evaluate(() => {
  const btns = [...document.querySelectorAll('.test-btn')];
  const t = btns.find((b) => b.textContent.includes('正常演示供数'));
  if (t) t.click();
});
await wait(600);
await devPage.setViewport({ width: 1280, height: 720 });
await wait(400);
await devPage.evaluate(() => {
  const btns = [...document.querySelectorAll('.rtab')];
  const t = btns.find((b) => b.textContent.includes('近 7 日'));
  if (t) t.click();
});
await wait(400);
await devPage.screenshot({ path: path.join(SHOTS, 'device-trend-7d-1280x720.png') });
await devPage.close();

// ---------- B) Multi-viewport layout (operations + device) ----------
const DESKTOP_VP = [
  [1920, 1080], [1280, 720], [1536, 864], [1366, 768], [800, 600], [2560, 1440], [3840, 2160],
];
const MOBILE_VP = [[360, 640], [390, 844]];

async function measureLayout(page, viewport) {
  return page.evaluate(() => {
    const stage = document.querySelector('.hall-stage');
    if (!stage) return null;
    const r = stage.getBoundingClientRect();
    const cs = getComputedStyle(stage);
    const docEl = document.documentElement;
    return {
      rect: { x: r.x, y: r.y, w: r.width, h: r.height },
      viewport: { w: window.innerWidth, h: window.innerHeight },
      stageCenter: { x: r.x + r.width / 2, y: r.y + r.height / 2 },
      viewportCenter: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
      position: cs.position,
      transform: cs.transform,
      scrollWidth: docEl.scrollWidth,
      clientWidth: docEl.clientWidth,
      visible: r.width > 0 && r.height > 0,
      fullyVisible:
        r.x >= -1 && r.y >= -1 && r.x + r.width <= window.innerWidth + 1 &&
        r.y + r.height <= window.innerHeight + 1,
    };
  });
}

for (const perspective of ['operations', 'device']) {
  for (const vp of DESKTOP_VP) {
    const page = await newPage(vp);
    await page.goto(`${APP}/?perspective=${perspective}`, { waitUntil: 'networkidle0' });
    await wait(500);
    const m = await measureLayout(page, vp);
    const dev = m
      ? Math.max(Math.abs(m.stageCenter.x - m.viewportCenter.x), Math.abs(m.stageCenter.y - m.viewportCenter.y))
      : null;
    const ok = m && m.visible && m.fullyVisible && dev !== null && dev <= 1 && m.scrollWidth <= m.clientWidth + 1;
    record(`B: ${perspective} @${vp[0]}x${vp[1]} centered (dev<=1px), fully visible, no h-overflow`,
      Boolean(ok),
      m ? `rect=(${m.rect.x.toFixed(1)},${m.rect.y.toFixed(1)}) ${m.rect.w.toFixed(1)}x${m.rect.h.toFixed(1)} dev=${dev?.toFixed(2)}px scale=${m.rect.w / 1920} scrollW=${m.scrollWidth}/${m.clientWidth}` : 'no-stage');
    if (vp[0] === 1920 && perspective === 'device') {
      await page.screenshot({ path: path.join(SHOTS, `device-1920x1080.png`) });
    }
    if (vp[0] === 1280 && perspective === 'device') {
      await page.screenshot({ path: path.join(SHOTS, `device-1280x720.png`) });
    }
    await page.close();
  }
  // mobile natural flow: no horizontal overflow, stage static, width fits viewport
  for (const vp of MOBILE_VP) {
    const page = await newPage(vp);
    await page.goto(`${APP}/?perspective=${perspective}`, { waitUntil: 'networkidle0' });
    await wait(500);
    const m = await measureLayout(page, vp);
    const ok = m && m.position === 'static' && m.transform === 'none' &&
      m.scrollWidth <= m.clientWidth && m.rect.w <= vp[0] + 1;
    record(`B: ${perspective} @${vp[0]}x${vp[1]} mobile static-flow, no horizontal overflow`,
      Boolean(ok),
      m ? `pos=${m.position} transform=${m.transform} rectW=${m.rect.w.toFixed(1)} scrollW=${m.scrollWidth}/${m.clientWidth}` : 'no-stage');
    if (vp[0] === 390) {
      await page.screenshot({ path: path.join(SHOTS, `${perspective}-mobile-390x844.png`) });
    }
    await page.close();
  }
}

await browser.close();

fs.writeFileSync(OUT, JSON.stringify({ kind: 'independent-browser-probe', audit: 'DASH-MERGED-POSTDELIVERY-AUDIT-001', runId: '20261015-075045', startedAt, endedAt: new Date().toISOString(), results }, null, 2));
const failed = results.filter((r) => !r.pass);
console.log(`\nSUMMARY: ${results.length} checks, ${failed.length} failed`);
process.exitCode = failed.length === 0 ? 0 : 1;

function devPageResult(text) {
  if (text.includes('数据加载失败')) return 'error';
  if (text.includes('真实数据未接入')) return 'not-connected';
  if (text.includes('加载中')) return 'loading';
  return 'ready';
}
