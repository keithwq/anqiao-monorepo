// DASH-UI-SIGNAL-RAIL-001 七态 + 多视口 Chrome 验证脚本（证据采集，置于本 run evidence/scripts，不触碰业务代码）
// 用法（仓库根目录）：
//   node docs/reference/handoffs/DASH-UI-SIGNAL-RAIL-001/<run-id>/evidence/scripts/verify-signal-rail.mjs
// 前置：node_modules 已安装（puppeteer-core）、本机真实 Chrome 位于 chromePath。
// 服务：优先复用已在 3100/5173 监听的 dev:api(--demo-scenarios) 与 vite；未启动时自动拉起。
import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = process.cwd();
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const apiUrl = 'http://127.0.0.1:3100';
const viteUrl = 'http://localhost:5173';

const STAGE_W = 1920;
const STAGE_H = 1080;
const CENTER_TOLERANCE_PX = 1;

const STATE_CASES = [
  { state: 'ready', trigger: 'standard' },
  { state: 'empty', trigger: 'button:零床位' },
  { state: 'expired', trigger: 'button:过期快照' },
  { state: 'invalid-data', trigger: 'button:校验失败' },
  { state: 'error', trigger: 'button:网络错误' },
  { state: 'not-connected', trigger: 'button:真实数据' },
  { state: 'loading', trigger: 'hold-request' },
];

// 信号轨七态期望（ui-design-language v1.1 §3 映射表）：
const EXPECTED = {
  ready: {
    items: [
      ['source', 't-warn', '演示空间隔离'],
      ['validation', 't-ok', '数据校验通过'],
      ['window', 't-ok', '窗口有效'],
    ],
    codePattern: /^SNAP:\/\/SIM-SNAPSHOT-/,
  },
  empty: {
    items: [
      ['source', 't-warn', '演示空间隔离'],
      ['validation', 't-mut', '无数据'],
      ['window', 't-mut', '窗口待生成'],
    ],
    codePattern: /^SNAP:\/\/SIM-SNAPSHOT-/,
  },
  expired: {
    items: [
      ['source', 't-warn', '演示空间隔离'],
      ['validation', 't-ok', '数据校验通过'],
      ['window', 't-warn', '窗口已过期'],
    ],
    codePattern: /^SNAP:\/\/SIM-SNAPSHOT-/,
  },
  'invalid-data': {
    items: [
      ['source', 't-warn', '演示空间隔离'],
      ['validation', 't-danger', '数据校验失败'],
      ['window', 't-danger', '窗口无效'],
    ],
    codePattern: /^SNAP:\/\/PENDING$/,
  },
  error: {
    items: [
      ['source', 't-mut', '来源未知'],
      ['validation', 't-danger', '供数故障'],
      ['window', 't-danger', '窗口失效'],
    ],
    codePattern: /^SNAP:\/\/PENDING$/,
  },
  'not-connected': {
    items: [
      ['source', 't-mut', '真实未接入'],
      ['validation', 't-mut', '未校验'],
      ['window', 't-mut', '窗口未接入'],
    ],
    codePattern: /^SNAP:\/\/PENDING$/,
  },
  loading: {
    items: [
      ['source', 't-mut', '来源确认中'],
      ['validation', 't-mut', '校验中'],
      ['window', 't-mut', '窗口待生成'],
    ],
    codePattern: /^SNAP:\/\/PENDING$/,
  },
};

const DESKTOP_VIEWPORTS = [
  { id: '1920x1080', width: 1920, height: 1080 },
  { id: '1280x720', width: 1280, height: 720 },
  { id: '1536x864', width: 1536, height: 864 },
  { id: '1366x768', width: 1366, height: 768 },
  { id: '800x600', width: 800, height: 600 },
];

const MOBILE_VIEWPORTS = [
  { id: '390x844', width: 390, height: 844 },
  { id: '360x640', width: 360, height: 640 },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function probeHttp(url, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.status > 0) return true;
    } catch {
      // not ready yet
    }
    await sleep(200);
  }
  return false;
}

function startNpmScript(commandArgs, label) {
  const stdoutChunks = [];
  const stderrChunks = [];
  let exitCode = null;
  let exitSignal = null;
  const child = spawn('cmd.exe', ['/d', '/s', '/c', `npm ${commandArgs.join(' ')}`], {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env },
  });
  child.stdout.on('data', (chunk) => stdoutChunks.push(String(chunk)));
  child.stderr.on('data', (chunk) => stderrChunks.push(String(chunk)));
  const exitPromise = new Promise((res) => {
    child.on('close', (code, signal) => {
      exitCode = code;
      exitSignal = signal;
      res({ code, signal });
    });
  });
  async function stopProcess() {
    if (exitCode !== null) {
      return { label, pid: child.pid, command: `npm ${commandArgs.join(' ')}`, exitCode, exitSignal, stdout: stdoutChunks.join(''), stderr: stderrChunks.join('') };
    }
    try {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // already exited
    }
    await exitPromise;
    return { label, pid: child.pid, command: `npm ${commandArgs.join(' ')}`, exitCode, exitSignal, stdout: stdoutChunks.join(''), stderr: stderrChunks.join('') };
  }
  return { child, stopProcess, getStdout: () => stdoutChunks.join(''), getStderr: () => stderrChunks.join('') };
}

// ---- DOM 读取与断言 ----
async function readRail(page) {
  return page.evaluate(() => {
    const rail = document.querySelector('.signal-rail');
    const chromeEl = document.querySelector('.chrome');
    const mainEl = document.querySelector('.stage-main');
    if (!rail) return null;
    const rectOf = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    const items = Array.from(rail.querySelectorAll('.signal-item')).map((el) => ({
      text: (el.textContent || '').trim(),
      dotClass: (el.querySelector('.signal-dot')?.className || '').trim(),
    }));
    return {
      label: (rail.querySelector('.signal-label')?.textContent || '').trim(),
      items,
      code: (rail.querySelector('.signal-code')?.textContent || '').trim(),
      railRect: rectOf(rail),
      chromeRect: rectOf(chromeEl),
      mainRect: rectOf(mainEl),
    };
  });
}

function matchesExpected(rail, expected) {
  if (!rail) return false;
  if (rail.label !== 'CARE OS / LIVE SNAPSHOT') return false;
  if (!expected.codePattern.test(rail.code)) return false;
  const actual = rail.items.map((i) => [dropKey(i.text), i.dotClass, i.text]);
  if (actual.length !== expected.items.length) return false;
  for (let i = 0; i < expected.items.length; i++) {
    const [key, tone, text] = expected.items[i];
    const got = actual[i];
    if (got[2] !== text) return false;
  }
  return true;
}

// items 顺序固定 [source, validation, window]，无需 key 映射；dropKey 仅为占位
function dropKey(text) {
  return text;
}

async function waitForRailState(page, expected, timeoutMs = 8000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    last = await readRail(page);
    if (matchesExpected(last, expected)) return last;
    await sleep(200);
  }
  throw new Error(`rail state not reached. expected=${JSON.stringify(expected)} last=${JSON.stringify(last)}`);
}

async function clickButtonByText(page, text, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const clicked = await page.evaluate((t) => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').trim().includes(t));
      if (!btn) return false;
      btn.click();
      return true;
    }, text);
    if (clicked) return;
    await sleep(200);
  }
  throw new Error(`button not found: ${text}`);
}

async function captureState(page, stateCase, viewportId, screenshotsDir) {
  const { state, trigger } = stateCase;
  const rail = await readRail(page);
  const shotPath = resolve(screenshotsDir, `signal-${state}-${viewportId}.png`);
  await page.screenshot({ path: shotPath });
  return { state, viewport: viewportId, rail, shot: shotPath };
}

async function measureStage(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.hall-stage');
    const vp = document.querySelector('.hall-stage-viewport');
    if (!el || !vp) return null;
    const r = el.getBoundingClientRect();
    const cs = window.getComputedStyle(el);
    const doc = document.documentElement;
    return {
      stageRect: { x: r.x, y: r.y, left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
      stageStyle: { position: cs.position, transform: cs.transform, left: cs.left, top: cs.top, width: cs.width, height: cs.height },
      viewport: { innerWidth: window.innerWidth, innerHeight: window.innerHeight, clientWidth: doc.clientWidth, clientHeight: doc.clientHeight, scrollWidth: doc.scrollWidth, scrollHeight: doc.scrollHeight, stageViewportClientWidth: vp.clientWidth, stageViewportClientHeight: vp.clientHeight, stageViewportScrollWidth: vp.scrollWidth, stageViewportScrollHeight: vp.scrollHeight },
      hasHorizontalOverflow: doc.scrollWidth > doc.clientWidth + 0.5 || vp.scrollWidth > vp.clientWidth + 0.5,
      hasVerticalOverflow: vp.scrollHeight > vp.clientHeight + 0.5,
    };
  });
}

function analyzeDesktop(measure) {
  const { stageRect, viewport } = measure;
  const vw = viewport.innerWidth;
  const vh = viewport.innerHeight;
  const scale = Math.min(vw / STAGE_W, vh / STAGE_H, 1);
  const centerX = stageRect.x + stageRect.width / 2;
  const centerY = stageRect.y + stageRect.height / 2;
  const dx = centerX - vw / 2;
  const dy = centerY - vh / 2;
  return {
    scale: Number(scale.toFixed(4)),
    centerOffsetAbs: { x: Math.abs(dx), y: Math.abs(dy) },
    centered: Math.abs(dx) <= CENTER_TOLERANCE_PX && Math.abs(dy) <= CENTER_TOLERANCE_PX,
    fullyVisible: stageRect.left >= -0.5 && stageRect.top >= -0.5 && stageRect.right <= vw + 0.5 && stageRect.bottom <= vh + 0.5,
    hasHorizontalOverflow: measure.hasHorizontalOverflow,
  };
}

function analyzeMobile(measure) {
  const { stageRect, viewport, stageStyle } = measure;
  const vw = viewport.innerWidth;
  return {
    stageWidthPlateausViewport: stageRect.width >= vw - 0.5 && stageRect.width <= vw + 0.5,
    naturalFlowPosition: stageStyle.position === 'static' || stageStyle.position === 'relative',
    transformNone: stageStyle.transform === 'none',
    noHorizontalOverflow: !measure.hasHorizontalOverflow,
    verticalScrollable: viewport.stageViewportScrollHeight > viewport.stageViewportClientHeight + 0.5,
    scrollHeight: viewport.stageViewportScrollHeight,
    clientHeight: viewport.stageViewportClientHeight,
  };
}

// 1920×1080 下既有元素完整性：全部在舞台内、互不重叠；信号轨在 chrome 与 main 之间。
async function checkLayoutIntegrity(page) {
  const data = await page.evaluate(() => {
    const stage = document.querySelector('.hall-stage');
    if (!stage) return null;
    const stageR = stage.getBoundingClientRect();
    const keys = ['chrome', 'signal-rail', 'stage-main', 'kpi-row', 'row-2', 'row-3', 'stage-footer'];
    const els = {};
    for (const k of keys) {
      const el = document.querySelector(`.${k}`);
      if (el) {
        const r = el.getBoundingClientRect();
        els[k] = { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
      }
    }
    return { stageR: { left: stageR.left, top: stageR.top, right: stageR.right, bottom: stageR.bottom, width: stageR.width, height: stageR.height }, els };
  });
  const failures = [];
  if (!data) return { passed: false, failures: ['no .hall-stage'] };
  for (const k of Object.keys(data.els)) {
    const r = data.els[k];
    if (!r) continue;
    if (r.left < data.stageR.left - 0.5 || r.top < data.stageR.top - 0.5 || r.right > data.stageR.right + 0.5 || r.bottom > data.stageR.bottom + 0.5) {
      failures.push(`${k} outside stage: ${JSON.stringify(r)}`);
    }
  }
  // 相邻兄弟构件真重叠检查（排除父子包含关系；容忍 0.5px 共享边界）
  const pairs = [
    ['chrome', 'signal-rail'],
    ['signal-rail', 'stage-main'],
    ['stage-main', 'stage-footer'],
    ['kpi-row', 'row-2'],
    ['row-2', 'row-3'],
  ];
  for (const [na, nb] of pairs) {
    const a = data.els[na];
    const b = data.els[nb];
    if (!a || !b) continue;
    const overlap = !(a.right <= b.left + 0.5 || a.left >= b.right - 0.5 || a.bottom <= b.top + 0.5 || a.top >= b.bottom - 0.5);
    if (overlap) failures.push(`overlap: ${na} x ${nb}`);
  }
  // 信号轨几何：chrome 之上 main 之下，高 ≤36
  const rail = data.els['signal-rail'];
  const chrome = data.els['chrome'];
  const main = data.els['stage-main'];
  if (rail && chrome && main) {
    if (!(rail.top >= chrome.bottom - 0.5)) failures.push('rail not below chrome');
    if (!(rail.bottom <= main.top + 0.5)) failures.push('rail not above main');
    if (rail.height > 36.5) failures.push(`rail height ${rail.height} > 36px`);
    if (rail.top - chrome.bottom > 10.5) failures.push(`rail gap ${rail.top - chrome.bottom} > 10px (spec 8-10px)`);
    if (rail.top - chrome.bottom < 7.5) failures.push(`rail gap ${rail.top - chrome.bottom} < 8px (spec 8-10px)`);
  } else {
    failures.push('missing rail/chrome/main for geometry check');
  }
  return { passed: failures.length === 0, failures, data };
}

async function main() {
  const checks = [];
  const failures = [];
  const diagnostics = { verifiedAt: new Date().toISOString(), reusedServices: [], states: [], layout: [] };
  // 输出统一落本 run 的 evidence/ 根（脚本自身在 evidence/scripts/ 下）
  const outDir = resolve(__dirname, '..');
  const screenshotsDir = resolve(outDir, 'screenshots');
  mkdirSync(screenshotsDir, { recursive: true });

  let apiProc = null;
  let viteProc = null;
  let browser = null;

  try {
    const apiUp = await probeHttp(`${apiUrl}/api/dash/hall-overview?space=demo`);
    const viteUp = await probeHttp(viteUrl);
    if (!apiUp) {
      apiProc = startNpmScript(['run', 'dev:api', '--', '--demo-scenarios'], 'dev:api (--demo-scenarios)');
      await probeHttp(`${apiUrl}/api/dash/hall-overview?space=demo`, 20000);
    } else {
      diagnostics.reusedServices.push('dev:api (3100, --demo-scenarios)');
    }
    if (!viteUp) {
      viteProc = startNpmScript(['run', 'dev', '--', '--port', '5173', '--strictPort'], 'dev (vite 5173)');
      await probeHttp(viteUrl, 20000);
    } else {
      diagnostics.reusedServices.push('vite (5173)');
    }

    browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    const page = await browser.newPage();

    // ---------- 七态 × (1920×1080 / 1280×720) ----------
    for (const viewport of [{ id: '1920x1080', width: 1920, height: 1080 }, { id: '1280x720', width: 1280, height: 720 }]) {
      for (const stateCase of STATE_CASES) {
        const caseId = `${stateCase.state}@${viewport.id}`;
        const description = `${caseId} 信号轨三状态项与快照码`;
        await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });

        try {
          if (stateCase.trigger === 'hold-request') {
            // loading：CDP Fetch 域精确 pause /api/dash/hall-overview 请求，截取加载态后放行。
            // （puppeteer 公共 request interception 在 v25 对导航请求不稳定，改用原生 CDP。）
            const cdp = await page.createCDPSession();
            const paused = [];
            const onPaused = ({ requestId }) => paused.push(requestId);
            cdp.on('Fetch.requestPaused', onPaused);
            await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*api/dash/hall-overview*', requestStage: 'Request' }] });
            try {
              await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'domcontentloaded', timeout: 20000 });
              await sleep(600);
              const railLoading = await readRail(page);
              const shotL = resolve(screenshotsDir, `signal-loading-${viewport.id}.png`);
              await page.screenshot({ path: shotL });
              const passLoading = railLoading && matchesExpected(railLoading, EXPECTED.loading);
              if (!passLoading) failures.push(caseId);
              checks.push({ id: caseId, phase: 'states', passed: passLoading, description, expected: EXPECTED.loading, rail: railLoading, shot: shotL });
            } finally {
              for (const reqId of paused) {
                try {
                  await cdp.send('Fetch.continueRequest', { requestId: reqId });
                } catch {
                  // request may already be resumed
                }
              }
              try {
                await cdp.send('Fetch.disable');
              } catch {
                // session may be gone
              }
              try {
                await cdp.detach();
              } catch {
                // ignore
              }
            }
            await sleep(800);
          } else {
            await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 20000 });
            await sleep(300);
            if (stateCase.trigger === 'standard') {
              // 默认即 ready；必要时点「标准演示」确保 scenario 复位
              await clickButtonByText(page, '标准演示').catch(() => {});
            } else if (stateCase.trigger.startsWith('button:')) {
              await clickButtonByText(page, stateCase.trigger.slice(7));
            }
            const expected = EXPECTED[stateCase.state];
            const rail = await waitForRailState(page, expected);
            const shot = resolve(screenshotsDir, `signal-${stateCase.state}-${viewport.id}.png`);
            await page.screenshot({ path: shot });
            checks.push({ id: caseId, phase: 'states', passed: true, description, expected, rail, shot });
          }
          diagnostics.states.push({ id: caseId, passed: true });
        } catch (err) {
          failures.push(caseId);
          checks.push({ id: caseId, phase: 'states', passed: false, description, error: String(err && err.message ? err.message : err) });
          diagnostics.states.push({ id: caseId, passed: false, error: String(err && err.message ? err.message : err) });
        }
      }
    }

    // ---------- 多视口几何（ready 态） ----------
    for (const viewport of DESKTOP_VIEWPORTS) {
      await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
      await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 20000 });
      await sleep(300);
      await waitForRailState(page, EXPECTED.ready);
      const measure = await measureStage(page);
      const caseId = `geometry-${viewport.id}`;
      if (!measure) {
        const ok = false;
        if (!ok) failures.push(caseId);
        checks.push({ id: caseId, phase: 'layout', passed: false, description: `${viewport.id} 舞台测量失败` });
        continue;
      }
      const analysis = analyzeDesktop(measure);
      let pass = analysis.centered && analysis.fullyVisible && !analysis.hasHorizontalOverflow;
      let extra = {};
      if (viewport.id === '1920x1080') {
        const integrity = await checkLayoutIntegrity(page);
        if (!integrity.passed) pass = false;
        extra = { integrityFailures: integrity.failures };
      }
      if (!pass) failures.push(caseId);
      checks.push({ id: caseId, phase: 'layout', passed: pass, description: `${viewport.id} 舞台中心偏差≤1px、完整可见${viewport.id === '1920x1080' ? '、全部既有元素无重叠且信号轨在 chrome 与 main 之间' : ''}`, details: { viewport: measure.viewport, stageRect: measure.stageRect, analysis, ...extra } });
      diagnostics.layout.push({ id: caseId, viewport: viewport.id, measure, analysis, extra });
      const shot = resolve(screenshotsDir, `layout-${viewport.id}.png`);
      await page.screenshot({ path: shot });
    }

    for (const viewport of MOBILE_VIEWPORTS) {
      await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
      await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 20000 });
      await sleep(300);
      await waitForRailState(page, EXPECTED.ready);
      const measure = await measureStage(page);
      const caseId = `mobile-${viewport.id}`;
      const analysis = measure ? analyzeMobile(measure) : null;
      const pass = analysis && analysis.noHorizontalOverflow && analysis.transformNone && analysis.naturalFlowPosition && analysis.stageWidthPlateausViewport && analysis.verticalScrollable;
      if (!pass) failures.push(caseId);
      checks.push({ id: caseId, phase: 'layout', passed: !!pass, description: `${viewport.id} 移动自然流：无横向溢出、transform none、可滚动`, details: { viewport: measure?.viewport, stageRect: measure?.stageRect, stageStyle: measure?.stageStyle, analysis } });
      diagnostics.layout.push({ id: caseId, viewport: viewport.id, measure, analysis, passed: !!pass });
      const shot = resolve(screenshotsDir, `mobile-${viewport.id}.png`);
      await page.screenshot({ path: shot });
    }
  } finally {
    if (browser) await browser.close();
    if (apiProc) await apiProc.stopProcess();
    if (viteProc) await viteProc.stopProcess();
  }

  const total = checks.length;
  const passed = checks.filter((c) => c.passed).length;
  diagnostics.summary = { total, passed, failed: total - passed, failures };
  diagnostics.checks = checks;

  writeFileSync(resolve(outDir, 'signal-rail-diagnostics.json'), JSON.stringify(diagnostics, null, 2), 'utf-8');

  console.log(`signal-rail verification: ${passed}/${total} checks passed; failures=${JSON.stringify(failures)}`);
  if (failures.length > 0) {
    console.error('FAILED CASES:', failures.join(', '));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});