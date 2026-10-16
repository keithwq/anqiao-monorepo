// DASH-MERGED-POSTDELIVERY-AUDIT-001 / 20261015-075638-kimi-k3-independent-audit
// Independent Chrome/Puppeteer probe.
// Covers:
//   - ADMISSION: projection boundary executed in-browser via Vite-transformed
//     module (valid projection, small-sample, empty, invalid inputs, no-rollback)
//     + operations page demo/real rendering.
//   - DEVICE-TREND: standard tab + two SVG polylines, expired (trend retained),
//     empty (暂无趋势数据), error (数据加载失败), real (真实数据未接入), isolation.
//   - UI fix observation: desktop multi-viewport centering + 390x844 no overflow.
// Written from scratch by the audit session; not derived from implementation logs.
// Run: node <this-file>   (from repo root)
import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../raw');
const SHOT_DIR = resolve(__dirname, '../screenshots');
const ROOT = resolve(__dirname, '../../../../../../..'); // dash repo root

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const API_PORT = 3191;
const VITE_PORT = 5275;
const API_URL = `http://127.0.0.1:${API_PORT}`;
const VITE_URL = `http://localhost:${VITE_PORT}`;

const checks = [];
const failures = [];
function record(name, pass, detail) {
  checks.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${detail ?? ''}`);
  if (!pass) failures.push(name);
}

function startProc(cmdArgs, label, envExtra = {}) {
  const stdout = [];
  const stderr = [];
  let exitCode = null;
  const child = spawn('cmd.exe', ['/d', '/s', '/c', cmdArgs], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...envExtra },
  });
  child.stdout.on('data', (c) => stdout.push(String(c)));
  child.stderr.on('data', (c) => stderr.push(String(c)));
  const exitPromise = new Promise((res) => child.on('close', (code) => { exitCode = code; res(code); }));
  return {
    child,
    stdout: () => stdout.join(''),
    stderr: () => stderr.join(''),
    kill: async () => {
      if (exitCode !== null) return { exitCode };
      try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ }
      await exitPromise;
      return { exitCode };
    },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitHttp(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return true;
    } catch { /* retry */ }
    await sleep(250);
  }
  throw new Error(`timed out waiting for ${url}`);
}

async function waitPortClosed(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { await fetch(url); } catch { return true; }
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${url} to close`);
}

function analyzeDesktop(rect, vw, vh) {
  const scale = Math.min(vw / 1920, vh / 1080, 1);
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  return {
    scale,
    dx: cx - vw / 2,
    dy: cy - vh / 2,
    centered: Math.abs(cx - vw / 2) <= 1 && Math.abs(cy - vh / 2) <= 1,
    fullyVisible: rect.x >= -0.5 && rect.y >= -0.5 && rect.x + rect.width <= vw + 0.5 && rect.y + rect.height <= vh + 0.5,
  };
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(SHOT_DIR, { recursive: true });

  const apiProc = startProc(`npm run dev:api -- --demo-scenarios`, 'dev:api', { DASH_LOCAL_API_PORT: String(API_PORT) });
  const viteProc = startProc(`npm run dev -- --port ${VITE_PORT} --strictPort`, 'vite', { DASH_LOCAL_API_PORT: String(API_PORT) });
  let browser = null;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    await waitHttp(`${API_URL}/api/dash/hall-overview?space=demo`);
    await waitHttp(VITE_URL);
    await sleep(1200);

    browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--force-device-scale-factor=1'] });
    const page = await browser.newPage();
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

    // ================= ADMISSION boundary (in-browser execution) =================
    await page.goto(`${VITE_URL}/?perspective=operations`, { waitUntil: 'networkidle0' });
    await sleep(900);
    // Execute the projection module boundary inside real Chrome through the
    // Vite-transformed source module.
    const admission = await page.evaluate(async () => {
      const mod = await import('/src/features/hall-overview/index.ts');
      const { projectSaasRoomState, createHallOverviewController, createDemoHallOverviewProvider, createRealHallOverviewProvider } = mod;
      const t0 = 1776000000000;
      const out = [];
      const chk = (name, pass, detail) => out.push({ name, pass, detail: String(detail) });
      const body = (b, extra = {}) => ({ ok: true, data: { ...b, occupancyRate: b.totalBeds ? b.occupied / b.totalBeds : null, floors: [{ floorId: 'f1', ...b }], ...extra } });

      const r1 = projectSaasRoomState(body({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }), { now: () => t0 });
      chk('ADMISSION-001 projection ok', r1.ok === true, JSON.stringify(r1));
      if (r1.ok) {
        const s = r1.snapshot;
        chk('ADMISSION-001 hall-ops/1 demo snapshot', s.schemaVersion === 'hall-ops/1' && s.space === 'demo' && s.institutionLabel === '示例养老机构', JSON.stringify(s));
        chk('ADMISSION-001 four numbers conserved', s.beds.occupied + s.beds.vacant + s.beds.reserved === s.beds.totalBeds && JSON.stringify(s.beds) === JSON.stringify({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }), JSON.stringify(s.beds));
        chk('ADMISSION-001 no leak fields', !JSON.stringify(s).includes('occupancyRate') && !JSON.stringify(s).includes('floors') && !JSON.stringify(s).includes('bedId') && !JSON.stringify(s).includes('profileId') && !JSON.stringify(s).includes('displayName'), JSON.stringify(s));
      }

      const r2 = projectSaasRoomState(body({ totalBeds: 4, occupied: 1, vacant: 2, reserved: 1 }), { now: () => t0 });
      if (r2.ok) {
        const c2 = createHallOverviewController({ loadOverview: async () => ({ kind: 'snapshot', snapshot: r2.snapshot }), now: () => t0 });
        await c2.load('demo');
        const st2 = c2.getState();
        c2.dispose();
        chk('ADMISSION-002 4/1/2/1 small-sample protected', st2.status === 'ready' && st2.occupancyRate === null && st2.isProtected === true && st2.protectionReason === 'small-sample', JSON.stringify(st2));
      } else chk('ADMISSION-002 4/1/2/1 projection ok', false, JSON.stringify(r2));

      const r3 = projectSaasRoomState(body({ totalBeds: 0, occupied: 0, vacant: 0, reserved: 0 }), { now: () => t0 });
      if (r3.ok) {
        const c3 = createHallOverviewController({ loadOverview: async () => ({ kind: 'snapshot', snapshot: r3.snapshot }), now: () => t0 });
        await c3.load('demo');
        const st3 = c3.getState();
        c3.dispose();
        chk('ADMISSION-002 0/0/0/0 empty state', st3.status === 'empty' && st3.occupancyRate === null, JSON.stringify(st3));
      } else chk('ADMISSION-002 0/0/0/0 projection ok', false, JSON.stringify(r3));

      const invalids = [
        { ok: true, data: { totalBeds: 3, occupied: 1, vacant: 1 } },
        { ok: true, data: { totalBeds: 3, occupied: -1, vacant: 3, reserved: 1 } },
        { ok: true, data: { totalBeds: 3, occupied: 1.5, vacant: 0.5, reserved: 1 } },
        { ok: true, data: { totalBeds: 3, occupied: 1, vacant: 1, reserved: 0 } },
        { ok: false, error: { code: 'UNAUTHENTICATED' } },
        { kind: 'not-connected', code: 'REAL_SOURCE_NOT_CONNECTED' },
      ];
      const invalidResults = invalids.map((p) => projectSaasRoomState(p, { now: () => t0 }));
      chk('ADMISSION-003 invalid inputs all reject', invalidResults.every((r) => r.ok === false), JSON.stringify(invalidResults));

      const withForbidden = [
        body({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }, { isDemo: false }),
        body({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }, { space: 'demo' }),
        { ...body({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }), isDemo: true },
      ];
      chk('ADMISSION-003 isDemo/space bodies reject', withForbidden.every((p) => projectSaasRoomState(p, { now: () => t0 }).ok === false), '');

      const demo = await createDemoHallOverviewProvider({ now: () => t0 })('demo');
      const real = await createRealHallOverviewProvider()('real');
      chk('ADMISSION-003 demo 40/24/12/4 not replaced', demo.kind === 'snapshot' && demo.snapshot.beds.totalBeds === 40 && demo.snapshot.beds.occupied === 24 && demo.snapshot.beds.vacant === 12 && demo.snapshot.beds.reserved === 4, JSON.stringify(demo));
      chk('ADMISSION-003 real still not-connected', real.kind === 'not-connected', JSON.stringify(real));

      return { checks: out, pageErrors: [] };
    });
    for (const c of admission.checks) record(`browser-ADMISSION ${c.name}`, c.pass, c.detail);

    // Operations page: demo numbers visible, then switch to real -> not-connected.
    const opsDemo = await page.evaluate(() => {
      const text = document.body.innerText;
      return {
        has40: text.includes('40'), has24: text.includes('24'), has12: text.includes('12'), has4: text.includes('4'),
        has60: text.includes('60.0%'),
        demoLabel: text.includes('演示数据') || text.includes('演示模式'),
        instLabel: text.includes('示例养老机构'),
      };
    });
    record('browser-ADMISSION operations page shows demo 40/24/12/4 + 60.0% + labels',
      opsDemo.has40 && opsDemo.has24 && opsDemo.has12 && opsDemo.has4 && opsDemo.has60 && opsDemo.demoLabel && opsDemo.instLabel,
      JSON.stringify(opsDemo));
    await page.screenshot({ path: resolve(SHOT_DIR, 'admission-operations-demo-1920x1080.png') });

    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const realBtn = btns.find((b) => b.textContent.includes('真实数据'));
      realBtn?.click();
    });
    await sleep(700);
    const opsReal = await page.evaluate(() => {
      const text = document.body.innerText;
      return { notConnected: text.includes('真实数据未接入'), noDemoNumbers: !(text.includes('60.0%')), chipReal: text.includes('真实来源 · 未接入') };
    });
    record('browser-ADMISSION real switch clears demo and shows 真实数据未接入',
      opsReal.notConnected && opsReal.noDemoNumbers && opsReal.chipReal, JSON.stringify(opsReal));
    await page.screenshot({ path: resolve(SHOT_DIR, 'admission-operations-real-1920x1080.png') });

    // ================= DEVICE-TREND browser =================
    await page.goto(`${VITE_URL}/?perspective=device`, { waitUntil: 'networkidle0' });
    await sleep(1000);

    // switch to 近 7 日 tab
    await page.evaluate(() => {
      const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
      const tab7 = tabs.find((t) => t.textContent.includes('近 7 日'));
      tab7?.click();
    });
    await sleep(600);
    const trendState = await page.evaluate(() => {
      const svgPaths = Array.from(document.querySelectorAll('.trend-line'));
      const labels = Array.from(document.querySelectorAll('.trend-pt-label'));
      const dates = Array.from(document.querySelectorAll('.trend-pt-date'));
      const units = Array.from(document.querySelectorAll('.trend-unit')).map((e) => e.textContent);
      const winLabel = Array.from(document.querySelectorAll('.rtab')).map((e) => e.textContent);
      return {
        ratePath: svgPaths.filter((p) => p.classList.contains('is-rate')).length,
        countPath: svgPaths.filter((p) => p.classList.contains('is-sampling')).length,
        labelCount: labels.length,
        dateCount: dates.length,
        units: units.join('|'),
        tabLabels: winLabel.join('|'),
        hasWindowCaption: document.body.innerText.includes('窗口：近 7 自然日（D-6…D-0，Asia/Shanghai 日切）'),
      };
    });
    record('browser-TREND-001 two independent SVG polylines + 7 value labels + 7 dates',
      trendState.ratePath === 1 && trendState.countPath === 1 && trendState.labelCount === 14 && trendState.dateCount === 7,
      JSON.stringify(trendState));
    record('browser-TREND-001 unit labels 在线率:% / 采样量:次 and window caption',
      trendState.units.includes('%') && trendState.units.includes('次') && trendState.hasWindowCaption,
      JSON.stringify(trendState));
    await page.screenshot({ path: resolve(SHOT_DIR, 'device-trend-7d-1920x1080.png') });
    await page.setViewport({ width: 1280, height: 720 });
    await sleep(300);
    await page.screenshot({ path: resolve(SHOT_DIR, 'device-trend-7d-1280x720.png') });
    await page.setViewport({ width: 1920, height: 1080 });
    await sleep(300);

    // expired
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      btns.find((b) => b.textContent.includes('过期快照'))?.click();
    });
    await sleep(900);
    const expiredState = await page.evaluate(() => {
      const text = document.body.innerText;
      return {
        badge: text.includes('快照已过期'),
        trendNote: text.includes('保留最近一次已读趋势'),
        stillHasDates: document.querySelectorAll('.trend-pt-date').length,
      };
    });
    record('browser-TREND-003 expired keeps trend and marks 快照已过期',
      expiredState.badge && expiredState.trendNote && expiredState.stillHasDates >= 7,
      JSON.stringify(expiredState));
    await page.screenshot({ path: resolve(SHOT_DIR, 'device-trend-expired-1920x1080.png') });

    // trend-empty
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      btns.find((b) => b.textContent.includes('空系集'))?.click();
    });
    await sleep(900);
    const emptyState = await page.evaluate(() => {
      const text = document.body.innerText;
      return { emptyText: text.includes('暂无趋势数据'), desc: text.includes('无有效在线率/采样量数据') };
    });
    record('browser-TREND-002 empty fleet shows 暂无趋势数据',
      emptyState.emptyText && emptyState.desc, JSON.stringify(emptyState));
    await page.screenshot({ path: resolve(SHOT_DIR, 'device-trend-empty-1920x1080.png') });

    // error
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      btns.find((b) => b.textContent.includes('模拟供数故障'))?.click();
    });
    await sleep(900);
    const errorState = await page.evaluate(() => {
      const text = document.body.innerText;
      return { errorTitle: text.includes('数据加载失败'), retry: Array.from(document.querySelectorAll('button')).some((b) => b.textContent.includes('重试正常供数')) };
    });
    record('browser-TREND-003 supply failure shows 数据加载失败 + retry',
      errorState.errorTitle && errorState.retry, JSON.stringify(errorState));
    await page.screenshot({ path: resolve(SHOT_DIR, 'device-error-1920x1080.png') });

    // real space
    await page.goto(`${VITE_URL}/?perspective=device&space=real`, { waitUntil: 'networkidle0' });
    await sleep(900);
    const realState = await page.evaluate(() => {
      const text = document.body.innerText;
      return { notConnected: text.includes('真实数据未接入'), demoChip: text.includes('真实模式 (未接入)'), noTrendTabs: document.querySelectorAll('.rtab').length };
    });
    record('browser-TREND-003 real space shows 真实数据未接入 and no trend tabs',
      realState.notConnected && realState.demoChip && realState.noTrendTabs === 0,
      JSON.stringify(realState));
    await page.screenshot({ path: resolve(SHOT_DIR, 'device-real-1920x1080.png') });

    // isolation: rendered page must not contain actual demo identifiers/finance tokens
    await page.goto(`${VITE_URL}/?perspective=device`, { waitUntil: 'networkidle0' });
    await sleep(1000);
    const isolation = await page.evaluate(() => {
      const text = document.body.innerText;
      const tokens = ['B-101', 'B-102', 'R-101', 'R-201', 'W-01', 'SIM-DEMO-1001', 'residentId', 'simId', 'profileId', 'displayName', '姓名', '金额', '费用'];
      return { leaked: tokens.filter((t) => text.includes(t)) };
    });
    record('browser-TREND-003 rendered page leak-free of identifiers/finance',
      isolation.leaked.length === 0, isolation.leaked.join(',') || 'no-leak');

    // ================= UI layout fix (observation) =================
    const DESKTOP = [
      { id: '1920x1080', w: 1920, h: 1080, expectScale1: true },
      { id: '1280x720', w: 1280, h: 720, expectScale1: false },
      { id: '1536x864', w: 1536, h: 864, expectScale1: false },
      { id: '1366x768', w: 1366, h: 768, expectScale1: false },
      { id: '800x600', w: 800, h: 600, expectScale1: false },
      { id: '2560x1440', w: 2560, h: 1440, expectScale1: true },
      { id: '3840x2160', w: 3840, h: 2160, expectScale1: true },
    ];
    const PERSPECTIVES = [
      { id: 'operations', url: `${VITE_URL}/?perspective=operations` },
      { id: 'device', url: `${VITE_URL}/?perspective=device` },
    ];
    for (const vp of DESKTOP) {
      await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
      for (const p of PERSPECTIVES) {
        await page.goto(p.url, { waitUntil: 'networkidle0' });
        await sleep(700);
        const m = await page.evaluate(() => {
          const el = document.querySelector('.hall-stage');
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const doc = document.documentElement;
          return {
            rect: { x: r.x, y: r.y, width: r.width, height: r.height },
            overflow: doc.scrollWidth > doc.clientWidth + 0.5,
            transform: getComputedStyle(el).transform,
          };
        });
        if (!m) { record(`ui-layout ${p.id}@${vp.id} stage present`, false, 'no .hall-stage'); continue; }
        const a = analyzeDesktop(m.rect, vp.w, vp.h);
        const pass = a.centered && a.fullyVisible && !m.overflow && (vp.expectScale1 ? Math.abs(m.rect.width - 1920) <= 0.5 && Math.abs(m.rect.height - 1080) <= 0.5 : true);
        record(`ui-layout ${p.id}@${vp.id} centered/visible/no-overflow`, pass, `scale=${a.scale.toFixed(4)} dx=${a.dx.toFixed(2)} dy=${a.dy.toFixed(2)} rect=${JSON.stringify(m.rect)}`);
        if (p.id === 'operations' && vp.id === '1280x720') await page.screenshot({ path: resolve(SHOT_DIR, 'ui-layout-operations-1280x720.png') });
        if (p.id === 'device' && vp.id === '1280x720') await page.screenshot({ path: resolve(SHOT_DIR, 'ui-layout-device-1280x720.png') });
      }
    }
    // mobile 390x844
    for (const p of PERSPECTIVES) {
      await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
      await page.goto(p.url, { waitUntil: 'networkidle0' });
      await sleep(700);
      const m = await page.evaluate(() => {
        const el = document.querySelector('.hall-stage');
        const vp = document.querySelector('.hall-stage-viewport');
        const doc = document.documentElement;
        if (!el || !vp) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return {
          stageWidth: r.width,
          vpClientWidth: vp.clientWidth,
          docOverflow: doc.scrollWidth > doc.clientWidth + 0.5,
          vpOverflow: vp.scrollWidth > vp.clientWidth + 0.5,
          position: cs.position,
          transform: cs.transform,
        };
      });
      if (!m) { record(`ui-layout ${p.id}@390x844 mobile stage present`, false, 'no .hall-stage'); continue; }
      const pass = !m.docOverflow && !m.vpOverflow && Math.abs(m.stageWidth - 390) <= 1 && m.position === 'static' && m.transform === 'none';
      record(`ui-layout ${p.id}@390x844 no horizontal overflow / natural flow`, pass, JSON.stringify(m));
      if (p.id === 'device') await page.screenshot({ path: resolve(SHOT_DIR, 'ui-layout-device-390x844.png') });
      if (p.id === 'operations') await page.screenshot({ path: resolve(SHOT_DIR, 'ui-layout-operations-390x844.png') });
    }

    // Console "error" entries with 404/503 resource loads are the INTENTIONAL
    // responses triggered by this probe's error/real scenarios (and a missing
    // favicon), so they are expected; only uncaught page exceptions count.
    const unexpectedConsole = consoleErrors.filter((t) => !t.includes('404 (Not Found)') && !t.includes('503 (Service Unavailable)'));
    record('browser: no uncaught page exceptions / unexpected console errors',
      pageErrors.length === 0 && unexpectedConsole.length === 0,
      `pageErrors=${JSON.stringify(pageErrors)} consoleErrors=${JSON.stringify(consoleErrors.slice(0, 5))}`);
  } finally {
    if (browser) await browser.close();
    const apiLog = await apiProc.kill();
    const viteLog = await viteProc.kill();
    // Write the process log to its own file (browser-probe.log is owned by the
    // shell runner's Tee and would be EBUSY-locked on Windows).
    writeFileSync(resolve(OUT_DIR, 'browser-probe-process.log'),
      `apiExit=${apiLog.exitCode} viteExit=${viteLog.exitCode}\n--- API stdout ---\n${apiProc.stdout()}\n--- API stderr ---\n${apiProc.stderr()}\n--- VITE stdout ---\n${viteProc.stdout()}\n--- VITE stderr ---\n${viteProc.stderr()}\n`, 'utf-8');
    await waitPortClosed(API_URL).catch(() => {});
  }

  const passed = checks.filter((c) => c.pass).length;
  const summary = {
    kind: 'independent-browser-probe',
    audit: 'DASH-MERGED-POSTDELIVERY-AUDIT-001',
    runId: '20261015-075638-kimi-k3-independent-audit',
    startedAt: new Date().toISOString(),
    checks,
    total: checks.length,
    passed,
    failed: checks.length - passed,
    failures,
  };
  writeFileSync(resolve(OUT_DIR, 'browser-probe.json'), JSON.stringify(summary, null, 2), 'utf-8');
  console.log(`\nSUMMARY: ${passed}/${checks.length} browser checks passed; failures=${JSON.stringify(failures)}`);
  process.exit(failures.length === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err); process.exit(1); });
