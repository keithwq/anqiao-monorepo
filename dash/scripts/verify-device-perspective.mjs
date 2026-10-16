import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const handoffDir = resolve(rootDir, 'docs/reference/handoffs/DASH-HALL-DEVICE-001/20261013-132100');
const evidenceDir = resolve(handoffDir, 'evidence');

mkdirSync(evidenceDir, { recursive: true });

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const apiUrl = 'http://127.0.0.1:3100/api/dash/hall-overview?space=demo';
const viteUrl = 'http://localhost:5173';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function startProcess(cmd, args) {
  const child = spawn(cmd, args, {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
  });

  const logs = [];
  child.stdout.on('data', (d) => logs.push(d.toString()));
  child.stderr.on('data', (d) => logs.push(d.toString()));

  return {
    child,
    getLog: () => logs.join(''),
    kill: () => {
      try {
        execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        // ignore
      }
    },
  };
}

async function waitForHttp(url, timeoutMs = 15000) {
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

async function main() {
  console.log('[1/5] Starting backend and frontend dev servers...');
  const apiProc = startProcess('node', ['server/start.mjs', '--demo-scenarios']);
  const viteProc = startProcess('npx', ['vite', '--port', '5173']);

  try {
    await waitForHttp(apiUrl, 15000);
    console.log('✓ API server is up');
    await waitForHttp(viteUrl, 15000);
    console.log('✓ Vite dev server is up');

    console.log('[2/5] Launching Chrome via Puppeteer...');
    const browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080'],
      defaultViewport: { width: 1920, height: 1080 },
    });

    const page = await browser.newPage();

    // 1. DASH-HALL-DEVICE-001: 设备维度聚合指标正确展示
    console.log('Verifying 001: Device perspective aggregated metrics');
    await page.goto(`${viteUrl}/?perspective=device`, { waitUntil: 'networkidle0' });
    await sleep(800);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-001.png') });
    console.log('✓ screenshot-001.png saved');

    // 2. DASH-HALL-DEVICE-002: 运营→设备维度切换
    console.log('Verifying 002: Operations to Device perspective switch with password');
    await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0' });
    await sleep(600);
    // Click perspective badge button
    await page.click('.perspective-badge-btn');
    await sleep(300);
    // Type password demo123
    await page.type('.pwd-input', 'demo123');
    await sleep(200);
    // Submit
    await page.click('.btn-submit');
    await sleep(800);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-002.png') });
    console.log('✓ screenshot-002.png saved');

    // 3. DASH-HALL-DEVICE-003: 设备→运营维度切换
    console.log('Verifying 003: Device to Operations perspective switch with password');
    // Now on device perspective, click badge
    await page.click('.perspective-badge-btn');
    await sleep(300);
    // Type password demo123
    await page.type('.pwd-input', 'demo123');
    await sleep(200);
    // Submit
    await page.click('.btn-submit');
    await sleep(800);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-003.png') });
    console.log('✓ screenshot-003.png saved');

    // 4. DASH-HALL-DEVICE-004: 切换失败/取消保持原维度
    console.log('Verifying 004: Switch failure/cancel keeps current perspective');
    await page.click('.perspective-badge-btn');
    await sleep(300);
    await page.type('.pwd-input', 'wrong-pass');
    await sleep(200);
    await page.click('.btn-submit');
    await sleep(500);
    // Screenshot showing error message and original perspective maintained
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-004.png') });
    console.log('✓ screenshot-004.png saved');
    // Close modal
    await page.click('.close-icon-btn');
    await sleep(300);

    // 5. DASH-HALL-DEVICE-005: 供数故障处理
    console.log('Verifying 005: Upstream error 503 handling');
    await page.goto(`${viteUrl}/?perspective=device`, { waitUntil: 'networkidle0' });
    await sleep(600);
    // Click error scenario button
    await page.click('.test-btn-err');
    await sleep(800);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-005.png') });
    console.log('✓ screenshot-005.png saved');

    // 6. DASH-HALL-DEVICE-006: 演示/真实数据隔离
    console.log('Verifying 006: Demo/Real space isolation');
    await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0' });
    await sleep(600);
    // Click Real Data toggle button
    const toggleBtns = await page.$$('.toggle-btn');
    if (toggleBtns.length >= 2) {
      await toggleBtns[1].click(); // Real Data
    }
    await sleep(800);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-006.png') });
    console.log('✓ screenshot-006.png saved');

    await browser.close();
    console.log('✓ Browser closed');
  } finally {
    console.log('[3/5] Stopping dev servers...');
    apiProc.kill();
    viteProc.kill();
  }

  // Copy demo data files
  console.log('[4/5] Copying demo data files to evidence...');
  copyFileSync(
    resolve(rootDir, 'server/data/demo-devices.json'),
    resolve(evidenceDir, 'demo-devices.json')
  );
  copyFileSync(
    resolve(rootDir, 'server/data/demo-device-alerts.json'),
    resolve(evidenceDir, 'demo-device-alerts.json')
  );

  console.log('[5/5] Verification script completed successfully!');
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
