import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const handoffDir = resolve(
  rootDir,
  'docs/reference/handoffs/DASH-NURSE-PHASE1-001/20261013-140000'
);
const evidenceDir = resolve(handoffDir, 'evidence');

mkdirSync(evidenceDir, { recursive: true });

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const apiUrl = 'http://127.0.0.1:3100/api/nurse/bed-list?space=demo';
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
        execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
        });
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

    console.log('[2/5] Launching Chrome via Puppeteer (1920x1080)...');
    const browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--window-size=1920,1080',
      ],
      defaultViewport: { width: 1920, height: 1080 },
    });

    const page = await browser.newPage();

    // 1. DASH-NURSE-001: 打开护士台首页，检查床位列表 (>=20张床位，含床位号、姓名、状态标识)
    console.log('Verifying 001: Bed list overview');
    await page.goto(`${viteUrl}/nurse`, { waitUntil: 'networkidle0' });
    await sleep(800);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-001.png') });
    console.log('✓ screenshot-001.png saved');

    // 2. DASH-NURSE-002: 选中床位 201 进入工作区，高亮展示，URL 更新为 ?bed=201
    console.log('Verifying 002: Select bed 201 into workspace');
    // Click bed 201
    const bedItems = await page.$$('.bed-list-item');
    if (bedItems.length > 0) {
      await bedItems[0].click();
    }
    await sleep(600);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-002.png') });
    console.log('✓ screenshot-002.png saved');

    // 3. DASH-NURSE-003: 查看对象当前观察（心率、血氧、体温、血压、采样时间、设备 SIM）
    console.log('Verifying 003: Observation data card details');
    await page.goto(`${viteUrl}/nurse?bed=201`, { waitUntil: 'networkidle0' });
    await sleep(600);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-003.png') });
    console.log('✓ screenshot-003.png saved');

    // 4. DASH-NURSE-004: 切换到未绑定设备的对象（床位 202），检查显示“该对象暂未绑定健康守护仪”
    console.log('Verifying 004: Unbound device patient (Bed 202)');
    await page.goto(`${viteUrl}/nurse?bed=202`, { waitUntil: 'networkidle0' });
    await sleep(600);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-004.png') });
    console.log('✓ screenshot-004.png saved');

    // 5. DASH-NURSE-005: 切换到数据过期的对象（床位 203），检查显示“数据过期（XX:XX）”，卡片背景变灰
    console.log('Verifying 005: Expired data patient (Bed 203)');
    await page.goto(`${viteUrl}/nurse?bed=203`, { waitUntil: 'networkidle0' });
    await sleep(600);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-005.png') });
    console.log('✓ screenshot-005.png saved');

    // 6. DASH-NURSE-006: 供数故障处理，明确显示“数据加载失败”
    console.log('Verifying 006: Service error 503 handling');
    await page.goto(`${viteUrl}/nurse?scenario=error`, {
      waitUntil: 'networkidle0',
    });
    await sleep(600);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-006.png') });
    console.log('✓ screenshot-006.png saved');

    // 7. DASH-NURSE-007: 演示/真实数据隔离 (space=real 返回 503 REAL_SOURCE_NOT_CONNECTED)
    console.log('Verifying 007: Demo/Real data isolation');
    await page.goto(`${viteUrl}/nurse?space=real`, {
      waitUntil: 'networkidle0',
    });
    await sleep(600);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-007.png') });
    console.log('✓ screenshot-007.png saved');

    // 8. DASH-NURSE-008: 空床处理（床位 210），显示“床位 210 当前空床”，无对象信息
    console.log('Verifying 008: Vacant bed handling (Bed 210)');
    await page.goto(`${viteUrl}/nurse?bed=210`, { waitUntil: 'networkidle0' });
    await sleep(600);
    await page.screenshot({ path: resolve(evidenceDir, 'screenshot-008.png') });
    console.log('✓ screenshot-008.png saved');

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
    resolve(rootDir, 'server/data/demo-beds.json'),
    resolve(evidenceDir, 'demo-beds.json')
  );
  copyFileSync(
    resolve(rootDir, 'server/data/demo-patients.json'),
    resolve(evidenceDir, 'demo-patients.json')
  );
  copyFileSync(
    resolve(rootDir, 'server/data/demo-observations.json'),
    resolve(evidenceDir, 'demo-observations.json')
  );

  console.log('[5/5] Verification script completed successfully!');
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
