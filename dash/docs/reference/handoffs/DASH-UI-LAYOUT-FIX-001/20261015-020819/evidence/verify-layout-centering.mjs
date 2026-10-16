// DASH-UI-LAYOUT-FIX-001 多视口 Chrome 验证脚本（证据采集，置于本 run evidence 目录，不触碰业务代码）
// 用法（仓库根目录）：
//   node docs/reference/handoffs/DASH-UI-LAYOUT-FIX-001/<run-id>/evidence/verify-layout-centering.mjs
// 前置：node_modules 已安装（puppeteer-core）、本机真实 Chrome 位于 chromePath。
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

const DESKTOP_VIEWPORTS = [
  { id: '1920x1080', width: 1920, height: 1080, expectScale1: true },
  { id: '1280x720', width: 1280, height: 720, expectScale1: false },
  { id: '1536x864', width: 1536, height: 864, expectScale1: false },
  { id: '1366x768', width: 1366, height: 768, expectScale1: false },
  { id: '800x600', width: 800, height: 600, expectScale1: false },
  { id: '2560x1440', width: 2560, height: 1440, expectScale1: true },
  { id: '3840x2160', width: 3840, height: 2160, expectScale1: true },
];

const PERSPECTIVES = [
  { id: 'operations', url: `${viteUrl}/?perspective=operations` },
  { id: 'device', url: `${viteUrl}/?perspective=device` },
];

const MOBILE_VIEWPORTS = [
  { id: 'mobile-390x844', width: 390, height: 844 },
  { id: 'mobile-360x640', width: 360, height: 640 },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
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
      return {
        label,
        pid: child.pid,
        command: `npm ${commandArgs.join(' ')}`,
        exitCode,
        exitSignal,
        stdout: stdoutChunks.join(''),
        stderr: stderrChunks.join(''),
      };
    }
    try {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // process may have already exited
    }
    await exitPromise;
    return {
      label,
      pid: child.pid,
      command: `npm ${commandArgs.join(' ')}`,
      exitCode,
      exitSignal,
      stdout: stdoutChunks.join(''),
      stderr: stderrChunks.join(''),
    };
  }
  return { child, getStdout: () => stdoutChunks.join(''), getStderr: () => stderrChunks.join(''), stopProcess };
}

async function waitForHttpReady(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return true;
    } catch {
      // not ready yet
    }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function waitForPortClosed(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      await fetch(url);
    } catch {
      return true;
    }
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${url} to close`);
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
      stageRect: {
        x: r.x, y: r.y, left: r.left, top: r.top, right: r.right, bottom: r.bottom,
        width: r.width, height: r.height,
      },
      stageStyle: {
        position: cs.position,
        transform: cs.transform,
        transformOrigin: cs.transformOrigin,
        left: cs.left,
        top: cs.top,
        width: cs.width,
        height: cs.height,
        overflow: cs.overflow,
      },
      viewport: {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        clientWidth: doc.clientWidth,
        clientHeight: doc.clientHeight,
        scrollWidth: doc.scrollWidth,
        scrollHeight: doc.scrollHeight,
        stageViewportClientWidth: vp.clientWidth,
        stageViewportClientHeight: vp.clientHeight,
        stageViewportScrollWidth: vp.scrollWidth,
        stageViewportScrollHeight: vp.scrollHeight,
      },
      wideElements: Array.from(vp.querySelectorAll('*')).map((node) => {
        const r = node.getBoundingClientRect();
        return { tag: node.tagName, className: node.className, left: r.left, right: r.right, width: r.width };
      }).filter((item) => item.right > window.innerWidth + 0.5 || item.left < -0.5).slice(0, 20),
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
    scale,
    dx,
    dy,
    centerOffsetAbs: { x: Math.abs(dx), y: Math.abs(dy) },
    centered: Math.abs(dx) <= CENTER_TOLERANCE_PX && Math.abs(dy) <= CENTER_TOLERANCE_PX,
    fullyVisible:
      stageRect.left >= -0.5 &&
      stageRect.top >= -0.5 &&
      stageRect.right <= vw + 0.5 &&
      stageRect.bottom <= vh + 0.5,
    widthOneToOne: Math.abs(stageRect.width - STAGE_W) <= 0.5 && Math.abs(stageRect.height - STAGE_H) <= 0.5,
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

async function main() {
  const checks = [];
  const failures = [];
  const processLogs = {};
  const diagnostics = { verifiedAt: new Date().toISOString(), cases: [] };
  const screenshotsDir = resolve(__dirname, 'screenshots');
  mkdirSync(screenshotsDir, { recursive: true });

  const apiProc = startNpmScript(['run', 'dev:api', '--', '--demo-scenarios'], 'dev:api (--demo-scenarios)');
  const viteProc = startNpmScript(['run', 'dev', '--', '--port', '5173', '--strictPort'], 'dev (vite)');
  let browser = null;

  try {
    await waitForHttpReady(`${apiUrl}/api/dash/hall-overview?space=demo`);
    await waitForHttpReady(viteUrl);

    browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    const page = await browser.newPage();

    for (const viewport of DESKTOP_VIEWPORTS) {
      await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
      for (const perspective of PERSPECTIVES) {
        await page.goto(perspective.url, { waitUntil: 'networkidle0' });
        await sleep(400);
        const measure = await measureStage(page);
        const caseId = `${perspective.id}-${viewport.id}`;
        if (!measure) {
          checks.push({
            id: caseId, phase: 'desktop', passed: false, description: '未找到 .hall-stage',
            details: null,
          });
          failures.push(caseId);
          continue;
        }
        const analysis = analyzeDesktop(measure);
        const centeredPass = analysis.centered && analysis.fullyVisible;
        const scalePass = viewport.expectScale1 ? analysis.widthOneToOne : true;
        const pass = centeredPass && scalePass && !measure.hasHorizontalOverflow;
        if (!pass) failures.push(caseId);
        checks.push({
          id: caseId, phase: 'desktop', passed: pass,
          description: `${perspective.id}@${viewport.id} 舞台中心偏差≤1px、完整可见、${viewport.expectScale1 ? '1:1' : `scale=${analysis.scale.toFixed(4)}`}`,
          details: { viewport: measure.viewport, stageRect: measure.stageRect, stageStyle: measure.stageStyle, analysis, hasHorizontalOverflow: measure.hasHorizontalOverflow, hasVerticalOverflow: measure.hasVerticalOverflow },
        });
        diagnostics.cases.push({ id: caseId, phase: 'desktop', viewport, perspective: perspective.id, measure, analysis });
        const shot = resolve(screenshotsDir, `${caseId}.png`);
        await page.screenshot({ path: shot });
      }
    }

    for (const viewport of MOBILE_VIEWPORTS) {
      await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
      for (const perspective of PERSPECTIVES) {
        await page.goto(perspective.url, { waitUntil: 'networkidle0' });
        await sleep(400);
        const measure = await measureStage(page);
        const caseId = `${perspective.id}-${viewport.id}`;
        if (!measure) {
          checks.push({ id: caseId, phase: 'mobile', passed: false, description: '未找到 .hall-stage', details: null });
          failures.push(caseId);
          continue;
        }
        const analysis = analyzeMobile(measure);
        const pass = analysis.noHorizontalOverflow && analysis.transformNone && analysis.naturalFlowPosition && analysis.stageWidthPlateausViewport;
        if (!pass) failures.push(caseId);
        checks.push({
          id: caseId, phase: 'mobile', passed: pass,
          description: `${perspective.id}@${viewport.id} 移动自然流：无横向溢出、transform none、宽度贴合视口`,
          details: { viewport: measure.viewport, stageRect: measure.stageRect, stageStyle: measure.stageStyle, analysis },
        });
        diagnostics.cases.push({ id: caseId, phase: 'mobile', viewport, perspective: perspective.id, measure, analysis });
        const shot = resolve(screenshotsDir, `${caseId}.png`);
        await page.screenshot({ path: shot });
      }
    }
  } finally {
    if (browser) await browser.close();
    processLogs.devApi = await apiProc.stopProcess();
    processLogs.viteDev = await viteProc.stopProcess();
  }

  const total = checks.length;
  const passed = checks.filter((c) => c.passed).length;
  diagnostics.summary = { total, passed, failed: total - passed, failures };
  diagnostics.checks = checks;
  diagnostics.processLogs = {
    devApi: { exitCode: processLogs.devApi.exitCode, exitSignal: processLogs.devApi.exitSignal },
    viteDev: { exitCode: processLogs.viteDev.exitCode, exitSignal: processLogs.viteDev.exitSignal },
  };

  writeFileSync(resolve(__dirname, 'layout-diagnostics.json'), JSON.stringify(diagnostics, null, 2), 'utf-8');
  writeFileSync(
    resolve(__dirname, 'dev-api.log'),
    `COMMAND: ${processLogs.devApi.command}\nPID: ${processLogs.devApi.pid}\nEXIT_CODE: ${processLogs.devApi.exitCode}\n--- STDOUT ---\n${processLogs.devApi.stdout}\n--- STDERR ---\n${processLogs.devApi.stderr}\n`,
    'utf-8'
  );
  writeFileSync(
    resolve(__dirname, 'vite-dev.log'),
    `COMMAND: ${processLogs.viteDev.command}\nPID: ${processLogs.viteDev.pid}\nEXIT_CODE: ${processLogs.viteDev.exitCode}\n--- STDOUT ---\n${processLogs.viteDev.stdout}\n--- STDERR ---\n${processLogs.viteDev.stderr}\n`,
    'utf-8'
  );

  console.log(`layout verification: ${passed}/${total} checks passed; failures=${JSON.stringify(failures)}`);
  if (failures.length > 0) {
    console.error('FAILED CASES:', failures.join(', '));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});