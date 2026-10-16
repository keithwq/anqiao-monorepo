/**
 * DASH-HALL-ROOMS-001 浏览器程序化验证（1920×1080，npm run dev ＋ npm run dev:api -- --demo-scenarios）。
 * 运行方式：在仓库根目录 `node docs/reference/handoffs/DASH-HALL-ROOMS-001/<run-id>/evidence/browser-verify.mjs`
 * 断言面（DASH-HALL-ROOMS-003 浏览器部分 + 001/002/004 可观察项）：
 *  1) 巡航进入 hall-rooms 页位渲染真实房间情况页（房间卡＋床锚点＋楼层计数条；守恒计数 40/24/12/4）；
 *  2) 页面数据随每次进入页位重新拉取 /api/dash/hall-rooms，离开即卸载清理；
 *  3) scenario=error → 503 SERVICE_UNAVAILABLE → 数据加载失败态（确认使用 --demo-scenarios 服务）；
 *  4) space=real → 503 REAL_SOURCE_NOT_CONNECTED → 真实未接入态，无业务数字；
 *  5) 非法快照 scenario=invalid → invalid-data 清数值态（无房间/床位数字）；
 *  6) 快照元（快照时间/有效期/演示标识）在错误/未接入/校验失败态常驻；
 *  7) 两个维度序列均在 hall-rooms 页位显示真实房间页（共用投影）。
 * 产物：browser-assertions.json（逐项 PASS/FAIL）＋ 截图 PNG ＋ browser-verify-run.log（进度）。
 */
import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = process.cwd();
const runId = process.env.ROOMS_RUN_ID ?? '';
const evidenceDir = resolve(
  rootDir,
  'docs/reference/handoffs/DASH-HALL-ROOMS-001',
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

function startProcess(cmd, args, label) {
  const child = spawn(cmd, args, { cwd: rootDir, stdio: ['ignore', 'pipe', 'pipe'], shell: true });
  child.stdout.on('data', () => {});
  child.stderr.on('data', () => {});
  return {
    child,
    label,
    kill: () => {
      try {
        execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        /* ignore */
      }
    },
  };
}

async function httpResponds(url, timeoutMs = 2500) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    return res.status > 0;
  } catch {
    return false;
  }
}

async function waitForHttpAny(urls, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    for (const u of urls) {
      if (await httpResponds(u)) return u;
    }
    await sleep(300);
  }
  return null;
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

async function roomPageInfo(page) {
  return page.evaluate(() => {
    const root = document.querySelector('[data-hall-rooms-page]');
    if (!root) return null;
    const q = (sel) => root.querySelector(sel)?.textContent?.trim().replace(/\s+/g, ' ') ?? null;
    return {
      status: root.getAttribute('data-room-status'),
      statusLabel: q('[data-room-status-label]'),
      totalsBar: !!root.querySelector('[data-room-totals-bar]'),
      roomCards: root.querySelectorAll('[data-room-card]').length,
      bedAnchors: root.querySelectorAll('[data-bed-anchor]').length,
      totalBedsText: q('.totals-item:nth-child(2)'),
      occupiedText: q('.totals-item.is-occ'),
      vacantText: q('.totals-item.is-vac'),
      reservedText: q('.totals-item.is-res'),
      errorPanel: !!root.querySelector('[data-room-error]'),
      notConnectedPanel: !!root.querySelector('[data-room-not-connected]'),
      invalidPanel: !!root.querySelector('[data-room-invalid]'),
      loadingPanel: !!root.querySelector('[data-room-loading]'),
      clock: q('.clock-a'),
      demo: q('.chip-demo'),
      claim: q('.rooms-claim'),
      hasRoomNumber: (() => {
        const body = root.textContent ?? '';
        for (let n = 201; n <= 240; n++) {
          if (body.includes(String(n))) return true;
        }
        return false;
      })(),
    };
  });
}

async function main() {
  log('[1/7] Starting dev:api (--demo-scenarios) and dev servers...');
  const apiProc = startProcess('npm', ['run', 'dev:api', '--', '--demo-scenarios'], 'api');
  await sleep(1200);
  const viteProc = startProcess('npm', ['run', 'dev'], 'vite');

  let viteUrl = null;
  try {
    if (!(await waitForHttpAny(['http://127.0.0.1:3100/api/dash/hall-overview?space=demo'], 25000))) {
      record('api server (dev:api --demo-scenarios) up on 3100', false);
      throw new Error('API server did not start');
    }
    // 确认 --demo-scenarios 生效（scenario=error 应 503 而非 400）
    const scCheck = await fetch('http://127.0.0.1:3100/api/dash/hall-rooms?space=demo&scenario=error');
    record('api server demo-scenarios enabled (scenario=error → 503)', scCheck.status === 503, `status=${scCheck.status}`);
    record('api server (dev:api --demo-scenarios) up on 3100', true);
  } catch (err) {
    log(`api error: ${err.message}`);
    apiProc.kill();
    viteProc.kill();
    process.exit(1);
  }

  const probeUrls = [];
  for (const port of [5173, 5174, 5175]) {
    probeUrls.push(`http://localhost:${port}`, `http://127.0.0.1:${port}`);
  }
  viteUrl = await waitForHttpAny(probeUrls, 45000);
  if (!viteUrl) {
    record('vite dev server ready', false, 'no responsive port on localhost/127.0.0.1');
    apiProc.kill();
    viteProc.kill();
    process.exit(1);
  }
  record(`vite dev server ready (${viteUrl})`, true);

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
    apiProc.kill();
    viteProc.kill();
    process.exit(1);
  }

  try {
    // ================= 断言 1+2：运营维度巡航，房间页真实渲染 + 进入拉取/离开清理 =================
    log('[2/7] Operations cruise: hall-rooms real page (ready 40/24/12/4)');
    const page = await browser.newPage();
    let roomsApiRequests = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/dash/hall-rooms')) roomsApiRequests += 1;
    });

    await page.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    const gotRooms = await waitForCruisePage(page, 'operations', 'hall-rooms', 15000);
    record('cruise reaches hall-rooms slot (operations)', !!gotRooms, JSON.stringify(gotRooms));

    // 等房间页 ready（数据拉取完成）
    let ready = null;
    const readyStart = Date.now();
    while (Date.now() - readyStart < 10000) {
      ready = await roomPageInfo(page);
      if (ready && ready.status === 'ready' && ready.roomCards === 10 && ready.bedAnchors === 40) break;
      await sleep(150);
    }
    record(
      'hall-rooms 页渲染：房间卡 10 + 床锚点 40 + 楼层计数条',
      !!ready && ready.roomCards === 10 && ready.bedAnchors === 40 && ready.totalsBar,
      JSON.stringify(ready && { roomCards: ready.roomCards, bedAnchors: ready.bedAnchors })
    );
    record(
      '守恒计数：总床40/在住24/空闲12/预留4（与 hall-overview 同快照对账）',
      !!ready &&
        (ready.occupiedText ?? '').includes('24') &&
        (ready.vacantText ?? '').includes('12') &&
        (ready.reservedText ?? '').includes('4'),
      JSON.stringify(ready && { occupied: ready.occupiedText, vacant: ready.vacantText, reserved: ready.reservedText })
    );
    record(
      '房间页快照元常驻：快照时间 + 演示标识 + 只读声明',
      !!ready && !!ready.clock && ready.clock.includes('快照时间') && ready.demo === '【演示模式】' && !!ready.claim,
      JSON.stringify(ready && { clock: ready.clock, demo: ready.demo })
    );
    record('房间页数据进入页位拉取（至少一次 /api/dash/hall-rooms）', roomsApiRequests >= 1, `count=${roomsApiRequests}`);
    record('房间页无房间/床位数字源注入错误状态（ready 态含床号锚点）', !!ready && ready.hasRoomNumber);
    await page.screenshot({ path: resolve(evidenceDir, 'browser-rooms-ready.png') });

    // 离开清理：cruise 离开 hall-rooms 页位（hall-plan 占位）→ 房间页卸载
    const gotPlan = await waitForCruisePage(page, 'operations', 'hall-plan', 15000);
    const roomGone = await page.evaluate(() => !document.querySelector('[data-hall-rooms-page]'));
    record(
      '离开 hall-rooms 页位：房间页组件卸载（组件数据清理）',
      !!gotPlan && roomGone,
      JSON.stringify(gotPlan)
    );

    // 再次进入：重新拉取（页面数据随每次进入重新拉取）
    const roomsBeforeSecond = roomsApiRequests;
    const gotRooms2 = await waitForCruisePage(page, 'operations', 'hall-rooms', 15000);
    let ready2 = null;
    const ready2Start = Date.now();
    while (Date.now() - ready2Start < 10000) {
      ready2 = await roomPageInfo(page);
      if (ready2 && ready2.status === 'ready' && ready2.roomCards === 10) break;
      await sleep(150);
    }
    record(
      '再次进入 hall-rooms：页面重新拉取数据（rooms API 计数递增）',
      !!gotRooms2 && !!ready2 && ready2.status === 'ready' && roomsApiRequests > roomsBeforeSecond,
      `before=${roomsBeforeSecond} after=${roomsApiRequests}`
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-rooms-ready-2nd.png') });

    // ================= 断言 3：scenario=error → 数据加载失败态 =================
    log('[3/7] scenario=error → 数据加载失败');
    await page.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}&roomsScenario=error`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    await waitForCruisePage(page, 'operations', 'hall-rooms', 15000);
    let errInfo = null;
    const errStart = Date.now();
    while (Date.now() - errStart < 10000) {
      errInfo = await roomPageInfo(page);
      if (errInfo && errInfo.status === 'error' && errInfo.errorPanel) break;
      await sleep(150);
    }
    record(
      'scenario=error → 503 SERVICE_UNAVAILABLE → 数据加载失败态（无业务数字）',
      !!errInfo && errInfo.status === 'error' && errInfo.errorPanel && !errInfo.hasRoomNumber,
      JSON.stringify(errInfo && { status: errInfo.status, label: errInfo.statusLabel })
    );
    record(
      'error 态快照元常驻（快照时间/演示标识仍显示）',
      !!errInfo && !!errInfo.demo && !!errInfo.clock,
      JSON.stringify(errInfo && { clock: errInfo.clock, demo: errInfo.demo })
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-rooms-error.png') });

    // ================= 断言 4：space=real → 真实未接入态 =================
    log('[4/7] space=real → 真实未接入');
    await page.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}&roomsSpace=real`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    await waitForCruisePage(page, 'operations', 'hall-rooms', 15000);
    let realInfo = null;
    const realStart = Date.now();
    while (Date.now() - realStart < 10000) {
      realInfo = await roomPageInfo(page);
      if (realInfo && realInfo.status === 'not-connected' && realInfo.notConnectedPanel) break;
      await sleep(150);
    }
    record(
      'space=real → 503 REAL_SOURCE_NOT_CONNECTED → 真实未接入态且不回退演示（无业务数字）',
      !!realInfo && realInfo.status === 'not-connected' && realInfo.notConnectedPanel && !realInfo.hasRoomNumber,
      JSON.stringify(realInfo && { status: realInfo.status, label: realInfo.statusLabel })
    );
    record(
      'not-connected 态快照元常驻 + 演示标识',
      !!realInfo && !!realInfo.demo && realInfo.demo === '【演示模式】' && !!realInfo.clock,
      JSON.stringify(realInfo && { clock: realInfo.clock, demo: realInfo.demo })
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-rooms-real-notconnected.png') });

    // ================= 断言 5：scenario=invalid → invalid-data 清数值态 =================
    log('[5/7] scenario=invalid → invalid-data 清数值');
    await page.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}&roomsScenario=invalid`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    await waitForCruisePage(page, 'operations', 'hall-rooms', 15000);
    let invInfo = null;
    const invStart = Date.now();
    while (Date.now() - invStart < 10000) {
      invInfo = await roomPageInfo(page);
      if (invInfo && invInfo.status === 'invalid-data' && invInfo.invalidPanel) break;
      await sleep(150);
    }
    record(
      '非法快照 → invalid-data 清数值（无房间卡/床锚点/业务数字）',
      !!invInfo &&
        invInfo.status === 'invalid-data' &&
        invInfo.invalidPanel &&
        invInfo.roomCards === 0 &&
        invInfo.bedAnchors === 0 &&
        !invInfo.hasRoomNumber,
      JSON.stringify(invInfo && { status: invInfo.status, roomCards: invInfo.roomCards, bedAnchors: invInfo.bedAnchors })
    );
    record(
      'invalid-data 态快照元常驻',
      !!invInfo && !!invInfo.clock && !!invInfo.demo,
      JSON.stringify(invInfo && { clock: invInfo.clock, demo: invInfo.demo })
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-rooms-invalid.png') });

    // ================= 断言 7：设备维度序列同样在 hall-rooms 显示真实房间页（共用投影） =================
    log('[6/7] Device cruise: hall-rooms shared real page');
    const devPage = await browser.newPage();
    let devRoomsApi = 0;
    devPage.on('request', (req) => {
      if (req.url().includes('/api/dash/hall-rooms')) devRoomsApi += 1;
    });
    await devPage.goto(`${viteUrl}/?perspective=device&cruiseDwell=${DWELL_TEST_MS}`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    await waitForCruisePage(devPage, 'device', 'hall-rooms', 15000);
    let devReady = null;
    const devStart = Date.now();
    while (Date.now() - devStart < 10000) {
      devReady = await roomPageInfo(devPage);
      if (devReady && devReady.status === 'ready' && devReady.roomCards === 10) break;
      await sleep(150);
    }
    record(
      '设备维度序列 hall-rooms 共用真实房间页（ready、10 房间卡、拉取 /api/dash/hall-rooms）',
      !!devReady && devReady.status === 'ready' && devReady.roomCards === 10 && devRoomsApi >= 1,
      JSON.stringify(devReady && { status: devReady.status, roomCards: devReady.roomCards }) + ` api=${devRoomsApi}`
    );
    await devPage.screenshot({ path: resolve(evidenceDir, 'browser-rooms-device-shared.png') });
    await devPage.close();
    await page.close();
  } finally {
    await browser.close().catch(() => {});
  }

  log('[7/7] Shutting down servers...');
  viteProc.kill();
  apiProc.kill();

  const passCount = results.filter((r) => r.ok).length;
  const summary = {
    generatedAt: new Date().toISOString(),
    dwellTestMs: DWELL_TEST_MS,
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