/**
 * DASH-HALL-GEO-001 浏览器程序化验证（1920×1080）。
 * 前置：并行会话占用 5173/3100（dev 服务早于本实现启动，3100 无 hall-plan 路由，不得 kill）；
 * 本脚本使用隔离端口（DASH_LOCAL_API_PORT 与 vite --port 由运行脚本注入，见 browser-run-geo.ps1）。
 * 运行方式：node docs/reference/handoffs/DASH-HALL-GEO-001/<run-id>/evidence/browser-verify-geo.mjs
 * 断言面（DASH-HALL-GEO-003 浏览器部分 + 001/002/004 可观察项）：
 *  1) 运营维度巡航进入 hall-plan 页位渲染真实楼层平面页（运营变体：SVG＋10 房间矩形＋40 床锚点）；
 *  2) 设备维度巡航进入 hall-device-plan 页位渲染设备变体（SVG 同一几何＋13 设备点位在线/离线着色）；
 *  3) 运营变体床锚点三态语义色存在；设备变体图例在线/离线计数与钉死口径一致（10/2，共 13）；
 *  4) scenario=error → 503 SERVICE_UNAVAILABLE → 数据加载失败态（确认使用 --demo-scenarios 服务）；
 *  5) space=real → 503 REAL_SOURCE_NOT_CONNECTED → 真实未接入态且不回退演示（无业务数字）；
 *  6) 非法平面 scenario=invalid（运营/设备两变体）→ invalid-data 清数值态（无床锚点/设备点位）；
 *  7) 快照元（快照时间/有效期/演示标识）在错误/未接入/校验失败态常驻；
 *  8) 离开 hall-plan 页位即卸载组件（进入 hall-profile 占位时页面 DOM 不存在）。
 * 产物：browser-assertions.json（逐项 PASS/FAIL）＋ 截图 PNG ＋ browser-verify-run.log（进度）。
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = process.cwd();
const runId = process.env.GEO_RUN_ID ?? '';
const viteUrl = process.env.GEO_VITE_URL ?? 'http://127.0.0.1:5176';
const apiBaseUrl = process.env.GEO_API_URL ?? 'http://127.0.0.1:3111';
const evidenceDir = resolve(
  rootDir,
  'docs/reference/handoffs/DASH-HALL-GEO-001',
  runId,
  'evidence'
);
const logFile = resolve(evidenceDir, 'browser-verify-run.log');

mkdirSync(evidenceDir, { recursive: true });

function log(line) {
  const text = `[${new Date().toISOString()}] ${line}`;
  console.log(text);
  try {
    appendFileSync(logFile, text + '\n', 'utf-8');
  } catch {
    /* keep going */
  }
}

const CHROME_CANDIDATES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.CHROME_PATH ?? '',
].filter(Boolean);
const chromePath = CHROME_CANDIDATES.find((p) => existsSync(p));
if (!chromePath) {
  log('FATAL: Chrome executable not found');
  process.exit(2);
}

const DWELL_TEST_MS = 1300;

const results = [];
function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` :: ${detail}` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiCheck(path) {
  try {
    const res = await fetch(`${apiBaseUrl}${path}`, { signal: AbortSignal.timeout(5000) });
    return { status: res.status, ok: true };
  } catch (err) {
    return { status: 0, ok: false, error: err.message };
  }
}

async function evaluateCruiseState(page) {
  return page.evaluate(() => {
    const c = document.querySelector('.hall-cruise-container');
    if (!c) return null;
    return {
      page: c.getAttribute('data-cruise-page'),
      index: Number(c.getAttribute('data-cruise-page-index')),
      perspective: c.getAttribute('data-perspective'),
    };
  });
}

async function waitForCruisePage(page, perspective, pageId, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const st = await evaluateCruiseState(page);
    if (st && st.perspective === perspective && st.page === pageId) return st;
    await sleep(120);
  }
  return null;
}

async function planPageInfo(page) {
  return page.evaluate(() => {
    const root = document.querySelector('[data-hall-plan-page]');
    if (!root) return null;
    const q = (sel) => root.querySelector(sel)?.textContent?.trim().replace(/\s+/g, ' ') ?? null;
    return {
      status: root.getAttribute('data-plan-status'),
      variant: root.getAttribute('data-plan-variant'),
      svg: !!root.querySelector('[data-plan-svg]'),
      rooms: root.querySelectorAll('[data-plan-room]').length,
      beds: root.querySelectorAll('[data-plan-bed]').length,
      bedStates: {
        occupied: root.querySelectorAll('[data-plan-bed].is-occupied').length,
        vacant: root.querySelectorAll('[data-plan-bed].is-vacant').length,
        reserved: root.querySelectorAll('[data-plan-bed].is-reserved').length,
      },
      devices: root.querySelectorAll('[data-plan-device]').length,
      deviceOnline: root.querySelectorAll('[data-plan-device].is-online').length,
      deviceOffline: root.querySelectorAll('[data-plan-device].is-offline').length,
      legend: q('.plan-legend'),
      statePanels: {
        loading: !!root.querySelector('[data-plan-loading]'),
        notConnected: !!root.querySelector('[data-plan-not-connected]'),
        error: !!root.querySelector('[data-plan-error]'),
        invalid: !!root.querySelector('[data-plan-invalid]'),
      },
      clock: q('.clock-a'),
      demo: q('.chip-demo'),
      statusLabel: q('[data-plan-status-label]'),
      bodyText: root.textContent ?? '',
    };
  });
}

async function main() {
  // ---------- 前置：API 服务（隔离端口）连通 + demo-scenarios 生效 + hall-plan 路由在位 ----------
  log('[pre] Verifying isolated API service...');
  const hallPlanCheck = await apiCheck('/api/dash/hall-plan?space=demo&perspective=operations');
  record('isolated api (::GEO_API_URL) hall-plan route present', hallPlanCheck.status === 200, `status=${hallPlanCheck.status}`);
  const scCheck = await apiCheck('/api/dash/hall-plan?space=demo&perspective=operations&scenario=error');
  record('isolated api demo-scenarios enabled (scenario=error → 503)', scCheck.status === 503, `status=${scCheck.status}`);
  const dpCheck = await apiCheck('/api/device-perspective?space=demo');
  record('device-perspective endpoint reachable (对账口径源)', dpCheck.status === 200, `status=${dpCheck.status}`);

  let browser = null;
  try {
    browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080'],
      defaultViewport: { width: 1920, height: 1080 },
      protocolTimeout: 60000,
    });
  } catch (err) {
    record('puppeteer launch', false, err.message);
    process.exit(1);
  }

  try {
    // ================= 断言 A1：运营维度巡航 hall-plan 页位 =================
    log('[A] Operations cruise → hall-plan (运营变体)');
    const page = await browser.newPage();
    let planApiRequests = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/dash/hall-plan')) planApiRequests += 1;
    });
    await page.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    const gotPlan = await waitForCruisePage(page, 'operations', 'hall-plan', 20000);
    record('cruise reaches hall-plan slot (operations)', !!gotPlan, JSON.stringify(gotPlan));

    let opsInfo = null;
    const opsStart = Date.now();
    while (Date.now() - opsStart < 10000) {
      opsInfo = await planPageInfo(page);
      if (opsInfo && opsInfo.status === 'ready' && opsInfo.rooms === 10 && opsInfo.beds === 40) break;
      await sleep(150);
    }
    record(
      '运营变体：SVG 平面 + 10 房间矩形 + 40 床锚点（ready）',
      !!opsInfo && opsInfo.svg && opsInfo.rooms === 10 && opsInfo.beds === 40,
      JSON.stringify(opsInfo && { rooms: opsInfo.rooms, beds: opsInfo.beds })
    );
    record(
      '运营变体：床锚点三态语义色（occupied/vacant/reserved 均在屏）',
      !!opsInfo &&
        opsInfo.bedStates.occupied > 0 &&
        opsInfo.bedStates.vacant > 0 &&
        opsInfo.bedStates.reserved > 0,
      JSON.stringify(opsInfo && opsInfo.bedStates)
    );
    record(
      '运营变体：页面请求 /api/dash/hall-plan?perspective=operations（进入即拉取）',
      planApiRequests >= 1,
      `count=${planApiRequests}`
    );
    record(
      '运营变体：快照元常驻（快照时间 + 演示标识 + 状态标签）',
      !!opsInfo && !!opsInfo.clock && opsInfo.demo === '【演示模式】' && !!opsInfo.statusLabel,
      JSON.stringify(opsInfo && { clock: opsInfo.clock, demo: opsInfo.demo })
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-plan-ops-ready.png') });

    // 离开 hall-plan → hall-profile 占位：平面页卸载（组件数据清理）
    const gotProfile = await waitForCruisePage(page, 'operations', 'hall-profile', 15000);
    const planGone = await page.evaluate(() => !document.querySelector('[data-hall-plan-page]'));
    record(
      '离开 hall-plan 页位：平面页组件卸载（组件数据清理）',
      !!gotProfile && planGone,
      JSON.stringify(gotProfile)
    );
    await page.close();

    // ================= 断言 A2：设备维度巡航 hall-device-plan 页位 =================
    log('[B] Device cruise → hall-device-plan (设备变体)');
    const devPage = await browser.newPage();
    let devPlanApi = 0;
    devPage.on('request', (req) => {
      if (req.url().includes('/api/dash/hall-plan')) devPlanApi += 1;
    });
    await devPage.goto(`${viteUrl}/?perspective=device&cruiseDwell=${DWELL_TEST_MS}`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    const gotDevPlan = await waitForCruisePage(devPage, 'device', 'hall-device-plan', 20000);
    record('cruise reaches hall-device-plan slot (device)', !!gotDevPlan, JSON.stringify(gotDevPlan));

    let devInfo = null;
    const devStart = Date.now();
    while (Date.now() - devStart < 10000) {
      devInfo = await planPageInfo(devPage);
      if (devInfo && devInfo.status === 'ready' && devInfo.devices === 13) break;
      await sleep(150);
    }
    record(
      '设备变体：SVG 同一几何（10 房间矩形）＋13 设备点位（ready）',
      !!devInfo && devInfo.svg && devInfo.rooms === 10 && devInfo.devices === 13,
      JSON.stringify(devInfo && { rooms: devInfo.rooms, devices: devInfo.devices })
    );
    record(
      '设备变体：点位在线/离线着色同在（is-online 与 is-offline 均有）',
      !!devInfo && devInfo.deviceOnline >= 1 && devInfo.deviceOffline >= 1,
      JSON.stringify(devInfo && { online: devInfo.deviceOnline, offline: devInfo.deviceOffline })
    );
    record(
      '设备变体：图例在线/离线计数与钉死口径一致（在线 10 · 离线 2 · 共 13）',
      !!devInfo &&
        devInfo.legend.includes('在线') &&
        devInfo.legend.replace(/\s+/g, ' ').includes('在线 10') &&
        devInfo.legend.replace(/\s+/g, ' ').includes('离线 2') &&
        devInfo.legend.replace(/\s+/g, ' ').includes('共 13'),
      JSON.stringify(devInfo && { legend: devInfo.legend })
    );
    record(
      '设备变体：页面请求 /api/dash/hall-plan?perspective=device（进入即拉取）',
      devPlanApi >= 1,
      `count=${devPlanApi}`
    );
    await devPage.screenshot({ path: resolve(evidenceDir, 'browser-plan-dev-ready.png') });
    await devPage.close();

    // ================= 断言 A3：scenario=error → 数据加载失败态 =================
    log('[C] scenario=error → 数据加载失败');
    const errPage = await browser.newPage();
    await errPage.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}&planScenario=error`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    await waitForCruisePage(errPage, 'operations', 'hall-plan', 15000);
    let errInfo = null;
    const errStart = Date.now();
    while (Date.now() - errStart < 10000) {
      errInfo = await planPageInfo(errPage);
      if (errInfo && errInfo.status === 'error' && errInfo.statePanels.error) break;
      await sleep(150);
    }
    record(
      'scenario=error → 503 SERVICE_UNAVAILABLE → 数据加载失败态（无房间/床/点位业务数字）',
      !!errInfo &&
        errInfo.status === 'error' &&
        errInfo.statePanels.error &&
        errInfo.rooms === 0 &&
        errInfo.beds === 0 &&
        errInfo.devices === 0,
      JSON.stringify(errInfo && { status: errInfo.status, rooms: errInfo.rooms, beds: errInfo.beds })
    );
    record(
      'error 态快照元常驻（快照时间/演示标识仍显示）',
      !!errInfo && !!errInfo.demo && !!errInfo.clock,
      JSON.stringify(errInfo && { clock: errInfo.clock, demo: errInfo.demo })
    );
    await errPage.screenshot({ path: resolve(evidenceDir, 'browser-plan-error.png') });
    await errPage.close();

    // ================= 断言 A4：space=real → 真实未接入态 =================
    log('[D] space=real → 真实未接入');
    const realPage = await browser.newPage();
    await realPage.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}&planSpace=real`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    await waitForCruisePage(realPage, 'operations', 'hall-plan', 15000);
    let realInfo = null;
    const realStart = Date.now();
    while (Date.now() - realStart < 10000) {
      realInfo = await planPageInfo(realPage);
      if (realInfo && realInfo.status === 'not-connected' && realInfo.statePanels.notConnected) break;
      await sleep(150);
    }
    record(
      'space=real → 503 REAL_SOURCE_NOT_CONNECTED → 真实未接入态且不回退演示（无业务数字）',
      !!realInfo &&
        realInfo.status === 'not-connected' &&
        realInfo.statePanels.notConnected &&
        !realInfo.bodyText.includes('201') &&
        !realInfo.bodyText.includes('DEV-'),
      JSON.stringify(realInfo && { status: realInfo.status, label: realInfo.statusLabel })
    );
    record(
      'not-connected 态快照元常驻 + 演示标识',
      !!realInfo && !!realInfo.demo && realInfo.demo === '【演示模式】' && !!realInfo.clock,
      JSON.stringify(realInfo && { clock: realInfo.clock, demo: realInfo.demo })
    );
    await realPage.screenshot({ path: resolve(evidenceDir, 'browser-plan-real-notconnected.png') });
    await realPage.close();

    // ================= 断言 A5：scenario=invalid → invalid-data 清数值（运营） =================
    log('[E] scenario=invalid → invalid-data（运营变体）');
    const invPage = await browser.newPage();
    await invPage.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}&planScenario=invalid`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    await waitForCruisePage(invPage, 'operations', 'hall-plan', 15000);
    let invInfo = null;
    const invStart = Date.now();
    while (Date.now() - invStart < 10000) {
      invInfo = await planPageInfo(invPage);
      if (invInfo && invInfo.status === 'invalid-data' && invInfo.statePanels.invalid) break;
      await sleep(150);
    }
    record(
      '非法平面（运营）→ invalid-data 清数值（无房间卡/床锚点/业务数字）',
      !!invInfo &&
        invInfo.status === 'invalid-data' &&
        invInfo.statePanels.invalid &&
        invInfo.rooms === 0 &&
        invInfo.beds === 0,
      JSON.stringify(invInfo && { status: invInfo.status, rooms: invInfo.rooms, beds: invInfo.beds })
    );
    record('invalid-data（运营）态快照元常驻', !!invInfo && !!invInfo.clock && !!invInfo.demo);
    await invPage.screenshot({ path: resolve(evidenceDir, 'browser-plan-invalid.png') });
    await invPage.close();

    // ================= 断言 A6：scenario=invalid → invalid-data 清数值（设备） =================
    log('[F] scenario=invalid → invalid-data（设备变体）');
    const invDevPage = await browser.newPage();
    await invDevPage.goto(`${viteUrl}/?perspective=device&cruiseDwell=${DWELL_TEST_MS}&planScenario=invalid`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    await waitForCruisePage(invDevPage, 'device', 'hall-device-plan', 15000);
    let invDev = null;
    const invDevStart = Date.now();
    while (Date.now() - invDevStart < 10000) {
      invDev = await planPageInfo(invDevPage);
      if (invDev && invDev.status === 'invalid-data' && invDev.statePanels.invalid) break;
      await sleep(150);
    }
    record(
      '非法平面（设备）→ invalid-data 清数值（无设备点位/业务数字）',
      !!invDev &&
        invDev.status === 'invalid-data' &&
        invDev.statePanels.invalid &&
        invDev.devices === 0,
      JSON.stringify(invDev && { status: invDev.status, devices: invDev.devices })
    );
    await invDevPage.screenshot({ path: resolve(evidenceDir, 'browser-plan-invalid-dev.png') });
    await invDevPage.close();
  } finally {
    await browser.close().catch(() => {});
  }

  const passCount = results.filter((r) => r.ok).length;
  const summary = {
    generatedAt: new Date().toISOString(),
    dwellTestMs: DWELL_TEST_MS,
    viteUrl,
    apiBaseUrl,
    total: results.length,
    passed: passCount,
    failed: results.length - passCount,
    results,
  };
  writeFileSync(resolve(evidenceDir, 'browser-assertions.json'), JSON.stringify(summary, null, 2), 'utf-8');
  log(`SUMMARY: ${passCount}/${results.length} passed`);
  process.exit(results.some((r) => !r.ok) ? 1 : 0);
}

main().catch((err) => {
  log(`browser-verify unsupported failure: ${err.stack ?? err.message}`);
  process.exit(1);
});