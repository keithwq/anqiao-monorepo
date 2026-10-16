/**
 * DASH-UI-LAYOUT-FIX-001 视口居中诊断（.tmp_verify 临时诊断证据，任务包授权）
 *
 * 真实 Chrome（puppeteer-core）多视口实测：
 *   - 1920×1080 / 1280×720 / 1536×864 / 1366×768 / 800×600 / 390×844
 *   - 大厅运营（?perspective=operations）与设备（?perspective=device）两个维度
 *   - 判定：非移动视口舞台视觉盒中心与视口中心偏差 <=1px 且完整可见；
 *           移动视口（<=700px）自然流可滚动、无横向裁切（scrollWidth <= clientWidth）。
 *
 * 用法：node .tmp_verify/DASH-UI-LAYOUT-FIX-001/run-layout-diagnostic.mjs --tag <before|after>
 */
import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..', '..');
const evidenceDir = __dirname;

const tagArg = process.argv.indexOf('--tag');
const tag = tagArg >= 0 && process.argv[tagArg + 1] ? process.argv[tagArg + 1] : 'run';
const outJson = resolve(evidenceDir, `diagnostic-${tag}.json`);

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
// 自包含端口，避免与环境中既有 dev/api 服务冲突（不影响既有 5173/3100 服务）
const apiPort = 3199;
const vitePort = 5199;
const apiUrl = `http://127.0.0.1:${apiPort}/api/dash/hall-overview?space=demo`;
const viteUrl = `http://localhost:${vitePort}`;

const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
  { width: 1536, height: 864 },
  { width: 1366, height: 768 },
  { width: 800, height: 600 },
  { width: 390, height: 844 },
  { width: 2560, height: 1440 },
  { width: 3840, height: 2160 },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function startProcess(cmd, args, extraEnv = {}) {
  const child = spawn(cmd, args, {
    cwd: rootDir,
    stdio: 'inherit', // 不建管道，避免受限环境 EPERM；就绪与否以 HTTP 轮询为准
    shell: true,
    env: { ...process.env, ...extraEnv },
  });
  return {
    child,
    kill: () => {
      try {
        execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        // ignore
      }
    },
  };
}

async function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return true;
    } catch {
      // waiting
    }
    await sleep(200);
  }
  throw new Error(`Timeout waiting for ${url}`);
}

const start = Date.now();
const report = { tag, generatedAt: new Date().toISOString(), viewports: [], verdicts: [] };

async function main() {
  console.log(`[diagnostic:${tag}] Starting API(:${apiPort}) + Vite(:${vitePort}) dev servers...`);
  const apiProc = startProcess('node', ['server/start.mjs', '--demo-scenarios'], {
    DASH_LOCAL_API_PORT: String(apiPort),
  });
  const viteProc = startProcess('npx', ['vite', '--port', String(vitePort), '--strictPort', '--host', '127.0.0.1'], {
    DASH_LOCAL_API_PORT: String(apiPort),
  });

  let browser;
  try {
    await waitForHttp(apiUrl);
    console.log('  OK  API up');
    await waitForHttp(viteUrl);
    console.log('  OK  Vite up');

    browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      defaultViewport: { width: 1920, height: 1080 },
    });

    for (const vp of VIEWPORTS) {
      for (const perspective of ['operations', 'device']) {
        const page = await browser.newPage();
        await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 1 });
        await page.goto(`${viteUrl}/?perspective=${perspective}`, {
          waitUntil: 'networkidle0',
          timeout: 30000,
        });
        await page.waitForSelector('.hall-stage', { timeout: 10000 });
        // 等待 fitStage 应用 transform（onMounted + 可能的 resize）
        await sleep(500);

        const m = await page.evaluate(() => {
          const stage = document.querySelector('.hall-stage');
          if (!stage) return null;
          const rect = stage.getBoundingClientRect();
          const cs = getComputedStyle(stage);
          return {
            rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
            transform: cs.transform,
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
            docScrollWidth: document.documentElement.scrollWidth,
            docClientWidth: document.documentElement.clientWidth,
            bodyScrollWidth: document.body.scrollWidth,
            bodyClientWidth: document.body.clientWidth,
          };
        });

        const shot = resolve(evidenceDir, `shot-${tag}-${vp.width}x${vp.height}-${perspective}.png`);
        await page.screenshot({ path: shot });

        await page.close();

        const entry = {
          viewport: `${vp.width}x${vp.height}`,
          perspective,
          ...m,
        };
        if (m) {
          const vcx = m.innerWidth / 2;
          const vcy = m.innerHeight / 2;
          const scx = m.rect.x + m.rect.width / 2;
          const scy = m.rect.y + m.rect.height / 2;
          entry.visualCenter = { x: scx, y: scy };
          entry.viewportCenter = { x: vcx, y: vcy };
          entry.deviation = { dx: scx - vcx, dy: scy - vcy };

          const isMobile = vp.width <= 700;
          let pass = false;
          const checks = {};
          if (isMobile) {
            checks.noHorizontalClip =
              m.docScrollWidth <= m.innerWidth + 1 && m.bodyScrollWidth <= m.innerWidth + 1;
            checks.insideViewportX = m.rect.x >= -1 && m.rect.x + m.rect.width <= m.innerWidth + 1;
            pass = checks.noHorizontalClip && checks.insideViewportX;
            entry.mode = 'mobile-natural-flow';
          } else {
            checks.centerDeviation =
              Math.abs(entry.deviation.dx) <= 1 && Math.abs(entry.deviation.dy) <= 1;
            checks.fullyVisible =
              m.rect.x >= -1 &&
              m.rect.y >= -1 &&
              m.rect.x + m.rect.width <= m.innerWidth + 1 &&
              m.rect.y + m.rect.height <= m.innerHeight + 1;
            pass = checks.centerDeviation && checks.fullyVisible;
            entry.mode = 'scaled-stage';
          }
          entry.checks = checks;
          entry.pass = pass;
          entry.screenshot = shot;
          report.verdicts.push({ viewport: vp.width + 'x' + vp.height, perspective, pass });
          console.log(
            `  ${vp.width}x${vp.height} ${perspective.padEnd(10)} -> ${pass ? 'PASS' : 'FAIL'}` +
              `  stage=${JSON.stringify(m.rect)} dev=(${entry.deviation.dx.toFixed(2)}, ${entry.deviation.dy.toFixed(2)})` +
              (isMobile ? ` scrollW=${m.docScrollWidth}/${m.innerWidth}` : '')
          );
        } else {
          entry.pass = false;
          report.verdicts.push({ viewport: vp.width + 'x' + vp.height, perspective, pass: false, note: 'no .hall-stage' });
          console.log(`  ${vp.width}x${vp.height} ${perspective} -> FAIL (no .hall-stage)`);
        }
        report.viewports.push(entry);
      }
    }

    report.pass = report.verdicts.length > 0 && report.verdicts.every((v) => v.pass);
    writeFileSync(outJson, JSON.stringify(report, null, 2));
    console.log(`\n[diagnostic:${tag}] verdict: ${report.pass ? 'ALL PASS' : 'HAS FAILURES'}`);
    console.log(`[diagnostic:${tag}] evidence: ${outJson}`);
    console.log(`[diagnostic:${tag}] elapsed ${((Date.now() - start) / 1000).toFixed(1)}s`);
  } finally {
    if (browser) await browser.close();
    apiProc.kill();
    viteProc.kill();
  }
}

main().catch((err) => {
  console.error(`[diagnostic:${tag}] FAILED:`, err);
  writeFileSync(
    outJson,
    JSON.stringify({ tag, generatedAt: new Date().toISOString(), fatal: String(err), viewports: [], verdicts: [] }, null, 2)
  );
  process.exit(1);
});
