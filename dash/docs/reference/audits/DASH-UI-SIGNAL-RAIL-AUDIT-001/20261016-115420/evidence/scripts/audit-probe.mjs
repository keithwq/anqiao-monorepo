// DASH-UI-SIGNAL-RAIL 独立审计浏览器抽样（审计子代理自写，只写本审计 evidence 目录）
// 覆盖：001 ready 五项 / 002 七态映射（1920×1080，含 loading 挂起）/ 003 运行时无持续动画 /
//       004 多视口中心偏差与移动自然流。
import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = process.cwd();
const outDir = resolve(__dirname, '..');
const shotsDir = resolve(outDir, 'screenshots');
mkdirSync(shotsDir, { recursive: true });
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const apiUrl = 'http://127.0.0.1:3100';
const viteUrl = 'http://localhost:5173';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function probeHttp(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.status > 0) return true;
    } catch { /* not ready */ }
    await sleep(250);
  }
  return false;
}

function startNpm(commandArgs, label) {
  const stdoutChunks = [];
  const stderrChunks = [];
  let exitCode = null;
  const child = spawn('cmd.exe', ['/d', '/s', '/c', `npm ${commandArgs.join(' ')}`], {
    cwd: rootDir, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env },
  });
  child.stdout.on('data', (c) => stdoutChunks.push(String(c)));
  child.stderr.on('data', (c) => stderrChunks.push(String(c)));
  const exitPromise = new Promise((res) => child.on('close', (code) => { exitCode = code; res(code); }));
  return {
    child,
    stop: async () => {
      if (exitCode !== null) return;
      try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ }
      await exitPromise;
    },
    getStdout: () => stdoutChunks.join(''),
    getStderr: () => stderrChunks.join(''),
  };
}

const readRail = (page) => page.evaluate(() => {
  const rail = document.querySelector('.signal-rail');
  if (!rail) return null;
  const r = rail.getBoundingClientRect();
  const chrome = document.querySelector('.chrome')?.getBoundingClientRect();
  const main = document.querySelector('.stage-main')?.getBoundingClientRect();
  const items = Array.from(rail.querySelectorAll('.signal-item')).map((el) => ({
    text: (el.textContent || '').trim(),
    dotClass: (el.querySelector('.signal-dot')?.className || '').trim().replace('signal-dot ', ''),
  }));
  const cs = getComputedStyle(rail);
  return {
    label: (rail.querySelector('.signal-label')?.textContent || '').trim(),
    code: (rail.querySelector('.signal-code')?.textContent || '').trim(),
    items,
    rail: { top: r.top, bottom: r.bottom, height: r.height, gapToChrome: r.top - (chrome?.bottom ?? 0) },
    railBelowChromeAboveMain: !!(chrome && main && r.top >= chrome.bottom - 0.5 && r.bottom <= main.top + 0.5),
    railAnimationName: cs.animationName,
    railAnimationIteration: cs.animationIterationCount,
    railTransition: cs.transitionProperty + ' ' + cs.transitionDuration + ' ' + cs.transitionTimingFunction,
    chromeBottom: chrome?.bottom, mainTop: main?.top,
  };
});

const EXPECTED = {
  ready: { items: [['t-warn', '演示空间隔离'], ['t-ok', '数据校验通过'], ['t-ok', '窗口有效']], code: /^SNAP:\/\/SIM-SNAPSHOT-/ },
  empty: { items: [['t-warn', '演示空间隔离'], ['t-mut', '无数据'], ['t-mut', '窗口待生成']], code: /^SNAP:\/\/SIM-SNAPSHOT-/ },
  expired: { items: [['t-warn', '演示空间隔离'], ['t-ok', '数据校验通过'], ['t-warn', '窗口已过期']], code: /^SNAP:\/\/SIM-SNAPSHOT-/ },
  'invalid-data': { items: [['t-warn', '演示空间隔离'], ['t-danger', '数据校验失败'], ['t-danger', '窗口无效']], code: /^SNAP:\/\/PENDING$/ },
  error: { items: [['t-mut', '来源未知'], ['t-danger', '供数故障'], ['t-danger', '窗口失效']], code: /^SNAP:\/\/PENDING$/ },
  'not-connected': { items: [['t-mut', '真实未接入'], ['t-mut', '未校验'], ['t-mut', '窗口未接入']], code: /^SNAP:\/\/PENDING$/ },
  loading: { items: [['t-mut', '来源确认中'], ['t-mut', '校验中'], ['t-mut', '窗口待生成']], code: /^SNAP:\/\/PENDING$/ },
};

function matches(rail, exp) {
  if (!rail || rail.label !== 'CARE OS / LIVE SNAPSHOT') return false;
  if (!exp.code.test(rail.code)) return false;
  if (rail.items.length !== exp.items.length) return false;
  for (let i = 0; i < exp.items.length; i++) {
    if (rail.items[i].dotClass !== exp.items[i][0] || rail.items[i].text !== exp.items[i][1]) return false;
  }
  return true;
}

async function waitRail(page, exp, timeoutMs = 12000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    last = await readRail(page);
    if (matches(last, exp)) return last;
    await sleep(250);
  }
  throw new Error(`rail not reached; expected=${JSON.stringify(exp)} last=${JSON.stringify(last)}`);
}

async function clickButton(page, text) {
  await page.evaluate((t) => {
    const btn = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').trim().includes(t));
    if (btn) btn.click();
  }, text);
}

async function measureStage(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.hall-stage');
    const vp = document.querySelector('.hall-stage-viewport');
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      x: r.x, y: r.y, width: r.width, height: r.height,
      pos: cs.position, transform: cs.transform,
      vw: window.innerWidth, vh: window.innerHeight,
      docSW: document.documentElement.scrollWidth, docCW: document.documentElement.clientWidth,
      vpSW: vp?.scrollWidth, vpCW: vp?.clientWidth, vpSH: vp?.scrollHeight, vpCH: vp?.clientHeight,
      stageViewportScrollHeight: vp?.scrollHeight, stageViewportClientHeight: vp?.clientHeight,
    };
  });
}

async function main() {
  const results = { states: [], layout: [], animation: [], banner: [] };
  let apiProc = null, viteProc = null, browser = null;
  try {
    const apiUp = await probeHttp(`${apiUrl}/api/dash/hall-overview?space=demo`, 5000);
    const viteUp = await probeHttp(viteUrl, 5000);
    if (!apiUp) apiProc = startNpm(['run', 'dev:api', '--', '--demo-scenarios'], 'api');
    if (!viteUp) viteProc = startNpm(['run', 'dev', '--', '--port', '5173', '--strictPort'], 'vite');
    if (!(await probeHttp(apiUrl, 40000))) throw new Error('api not up');
    if (!(await probeHttp(viteUrl, 60000))) throw new Error('vite not up');

    browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();

    // ---- 七态 × 1920×1080 ----
    await page.setViewport({ width: 1920, height: 1080 });
    for (const [state, exp] of Object.entries(EXPECTED)) {
      try {
        if (state === 'loading') {
          const cdp = await page.createCDPSession();
          const paused = [];
          cdp.on('Fetch.requestPaused', ({ requestId }) => paused.push(requestId));
          await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*api/dash/hall-overview*', requestStage: 'Request' }] });
          try {
            await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'domcontentloaded', timeout: 20000 });
            await sleep(900);
            const rail = await readRail(page);
            results.states.push({ state, passed: matches(rail, exp), rail });
            await page.screenshot({ path: resolve(shotsDir, `audit-${state}-1920x1080.png`) });
          } finally {
            for (const id of paused) { try { await cdp.send('Fetch.continueRequest', { requestId: id }); } catch { /* */ } }
            try { await cdp.send('Fetch.disable'); } catch { /* */ }
            try { await cdp.detach(); } catch { /* */ }
          }
        } else {
          await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 20000 });
          await sleep(250);
          if (state === 'ready') { await clickButton(page, '标准演示').catch(() => {}); }
          else if (state === 'empty') { await clickButton(page, '零床位空态'); }
          else if (state === 'expired') { await clickButton(page, '过期快照'); }
          else if (state === 'invalid-data') { await clickButton(page, '校验失败'); }
          else if (state === 'error') { await clickButton(page, '网络错误'); }
          else if (state === 'not-connected') { await clickButton(page, '真实数据'); }
          const rail = await waitRail(page, exp);
          results.states.push({ state, passed: true, rail });
          await page.screenshot({ path: resolve(shotsDir, `audit-${state}-1920x1080.png`) });
        }
      } catch (err) {
        results.states.push({ state, passed: false, error: String(err.message || err) });
      }
    }

    // ---- 001/003：ready@1920 详细（含动画属性）----
    await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 20000 });
    await waitRail(page, EXPECTED.ready);
    const del1 = await readRail(page);
    results.animation.push({
      state: 'ready@1920x1080',
      railAnimationName: del1.railAnimationName,
      railAnimationIteration: del1.railAnimationIteration,
      railTransition: del1.railTransition,
      railBelowChromeAboveMain: del1.railBelowChromeAboveMain,
      railHeight: del1.rail.height,
      gapToChrome: del1.rail.gapToChrome,
      label: del1.label,
      code: del1.code,
    });

    // ---- 004：多视口中心偏差（ready 态）----
    for (const vp of [{ id: '1280x720', w: 1280, h: 720 }, { id: '1366x768', w: 1366, h: 768 }, { id: '1536x864', w: 1536, h: 864 }]) {
      await page.setViewport({ width: vp.w, height: vp.h });
      await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 20000 });
      await waitRail(page, EXPECTED.ready);
      const m = await measureStage(page);
      const cx = m.x + m.width / 2, cy = m.y + m.height / 2;
      results.layout.push({ id: vp.id, transform: m.transform, centerOffsetAbs: { x: Math.abs(cx - m.vw / 2), y: Math.abs(cy - m.vh / 2) }, hOverflow: m.docSW > m.docCW + 0.5 || m.vpSW > m.vpCW + 0.5 });
    }

    // ---- 004：移动自然流（≤700px）----
    for (const vp of [{ id: '390x844', w: 390, h: 844 }, { id: '360x640', w: 360, h: 640 }]) {
      await page.setViewport({ width: vp.w, height: vp.h, isMobile: true });
      await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 20000 });
      await waitRail(page, EXPECTED.ready);
      const m = await measureStage(page);
      results.layout.push({
        id: vp.id, pos: m.pos, transform: m.transform,
        widthPlateaus: Math.abs(m.width - m.vw) <= 0.5,
        hOverflow: m.docSW > m.docCW + 0.5 || m.vpSW > m.vpCW + 0.5,
        verticalScrollable: m.vpSH > m.vpCH + 0.5,
      });
    }

    // 截图 ready@1920 + 1280 各一张并存档
    await page.setViewport({ width: 1920, height: 1080 });
    await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 20000 });
    await waitRail(page, EXPECTED.ready);
    await page.screenshot({ path: resolve(shotsDir, 'audit-ready-final-1920x1080.png') });
  } finally {
    if (browser) await browser.close();
    if (apiProc) await apiProc.stop();
    if (viteProc) await viteProc.stop();
  }
  const statePass = results.states.filter((s) => s.passed).length;
  const layoutFail = results.layout.filter((l) =>
    l.hOverflow || (l.centerOffsetAbs && (l.centerOffsetAbs.x > 1 || l.centerOffsetAbs.y > 1)) || (l.widthPlateaus === false)
  ).length;
  results.summary = { statesTotal: results.states.length, statesPassed: statePass, layoutFail, animation: results.animation, bannerMsg: 'done' };
  writeFileSync(resolve(outDir, 'audit-probe-results.json'), JSON.stringify(results, null, 2), 'utf-8');
  console.log(`AUDIT-PROBE states=${results.states.length} passed=${statePass}; layoutFail=${layoutFail}; animation=see results`);
  console.log(JSON.stringify(results.animation));
  if (results.states.some((s) => !s.passed) || layoutFail > 0) process.exitCode = 1;
}

main().catch((err) => { console.error('AUDIT-PROBE-ERROR', err); process.exit(1); });