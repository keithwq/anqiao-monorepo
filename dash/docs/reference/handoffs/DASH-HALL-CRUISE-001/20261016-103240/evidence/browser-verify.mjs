/**
 * DASH-HALL-CRUISE-001 浏览器程序化验证（1920×1080，npm run dev ＋ npm run dev:api）。
 * 运行方式：在仓库根目录 `node docs/reference/handoffs/DASH-HALL-CRUISE-001/<run-id>/evidence/browser-verify.mjs`
 * （需要环境变量 CRUISE_RUN_ID=<run-id>，或直接放在对应 evidence 目录下运行）。
 * 断言面（DASH-HALL-CRUISE-006 浏览器部分 + 002/003/004 可观察项）：
 *  1) 两维度巡航依次展示总览页与三个占位页（页名/只读声明/演示标识/快照元常驻）；
 *  2) 占位页停留时隙内零 /api 数据请求；
 *  3) 巡航页切换不写 URL / localStorage / sessionStorage；
 *  4) 无上一页/下一页/跳页控件；
 *  5) 产品默认 dwell 仍 30 秒（无 ?cruiseDwell= 时不提前推进）；
 *  6) 维度切换密码流程回归：密码错误（403 保持原维度）+ 取消（保持）+ demo123 成功切到设备维度
 *     并在目标维度序列第 1 页重新开始巡航（?perspective= 语义与现状一致）。
 * 产物：browser-assertions.json（逐项 PASS/FAIL）＋ 截图 PNG ＋ browser-verify-run.log（进度）。
 * 脚本结束时显式 process.exit（避免子进程 stdio 保活挂起）。
 */
import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = process.cwd();
const runId = process.env.CRUISE_RUN_ID ?? '';
const evidenceDir = resolve(
  rootDir,
  'docs/reference/handoffs/DASH-HALL-CRUISE-001',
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

const DWELL_TEST_MS = 1200;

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

async function waitForCruiseContainer(page, perspective, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const st = await evaluateCruiseState(page);
    if (st && st.perspective === perspective) return st;
    await sleep(120);
  }
  return null;
}

/** 等待巡航到达指定维度的指定页位（用于回卷/首页/切换后第 1 页断言）。 */
async function waitForCruisePage(page, perspective, pageId, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const st = await evaluateCruiseState(page);
    if (st && st.perspective === perspective && st.page === pageId) return st;
    await sleep(120);
  }
  return null;
}

/** DOM 级点击：绕过占位层/变换坐标命中问题，适合程序化断言（不验证真实指针可点性）。 */
async function domClick(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return false;
    (el).click();
    return true;
  }, selector);
}

/** 原生 setter 注入 v-model 输入（对隐藏 password 输入可靠）。 */
async function setInputValue(page, selector, value) {
  return page.evaluate(
    (sel, v) => {
      const input = document.querySelector(sel);
      if (!input) return false;
      const proto =
        input instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (!setter) return false;
      setter.call(input, v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    },
    selector,
    value
  );
}

async function waitForPlaceholderSlot(page, slotId, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = await page.evaluate((s) => {
      const layer = document.querySelector('.cruise-page-layer');
      return !!layer && layer.getAttribute('data-cruise-slot') === s;
    }, slotId);
    if (found) return true;
    await sleep(120);
  }
  return false;
}

async function placeholderInfo(page) {
  return page.evaluate(() => {
    const layer = document.querySelector('.cruise-page-layer');
    if (!layer) return null;
    const q = (sel) => (layer.querySelector(sel)?.textContent ?? '').trim();
    return {
      slot: layer.getAttribute('data-cruise-slot'),
      title: q('.ph-title'),
      pageName: q('.ph-t1'),
      claim: q('.ph-claim'),
      demo: q('.chip-demo'),
      clock: q('.clock-a'),
      buttons: layer.querySelectorAll('button').length,
    };
  });
}

async function overviewInfo(page) {
  return page.evaluate(() => {
    const inner = document.querySelector('.hall-stage-inner');
    const rail = inner?.querySelector('.signal-rail');
    return {
      chromeVisible: !!inner?.querySelector('.chrome'),
      railLabel: rail?.querySelector('.signal-label')?.textContent?.trim() ?? null,
      layerPresent: !!document.querySelector('.cruise-page-layer'),
      claim: inner?.querySelector('.stage-footer .footer-claim')?.textContent?.trim() ?? null,
      demo: inner?.querySelector('.chip-demo')?.textContent?.trim() ?? null,
      clock: inner?.querySelector('.clock-a')?.textContent?.trim() ?? null,
    };
  });
}

async function main() {
  log('[1/6] Starting dev:api and dev servers...');
  const apiProc = startProcess('npm', ['run', 'dev:api'], 'api');
  await sleep(1200);
  const viteProc = startProcess('npm', ['run', 'dev'], 'vite');

  let viteUrl = null;
  try {
    if (!(await waitForHttpAny(['http://127.0.0.1:3100/api/dash/hall-overview?space=demo'], 25000))) {
      record('api server (dev:api) up on 3100', false, apiProc.child.exitCode !== null ? `exited=${apiProc.child.exitCode}` : 'timeout');
      throw new Error('API server did not start');
    }
    record('api server (dev:api) up on 3100', true);
  } catch (err) {
    log(`api error: ${err.message}`);
    apiProc.kill();
    viteProc.kill();
    process.exit(1);
  }

  // vite 可能绑定 localhost(::1) 或 127.0.0.1，且端口可能因占用上移：探测常见组合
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
    const page = await browser.newPage();
    let apiRequests = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api')) apiRequests += 1;
    });

    // ================= 断言 1+3+4+6：机构运营维度完整巡航 =================
    log('[2/6] Operations cruise (hall-ops-overview → rooms → plan → profile → wrap)');
    await page.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    const opsInitial = await waitForCruisePage(page, 'operations', 'hall-ops-overview', 12000);
    record(
      'operations cruise container mounted (perspective=operations, 首页=hall-ops-overview)',
      !!opsInitial && opsInitial.index === 0,
      JSON.stringify(opsInitial)
    );

    const overview0 = await overviewInfo(page);
    record(
      'slot0 overview: host chrome visible + SignalRail label',
      !!overview0 && overview0.chromeVisible && overview0.railLabel === 'CARE OS / LIVE SNAPSHOT',
      JSON.stringify(overview0)
    );
    record(
      'slot0 overview: 演示标识 + 只读声明 + 快照元常驻',
      !!overview0 && !!overview0.demo && !!overview0.claim && !!overview0.clock && !overview0.layerPresent,
      `demo=${overview0?.demo}`
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-ops-overview-slot0.png') });

    const gotRooms = await waitForPlaceholderSlot(page, 'hall-rooms', 10000);
    record('slot1 placeholder hall-rooms appears', gotRooms);
    const rooms = await placeholderInfo(page);
    record(
      'slot1 hall-rooms: 页面建设中 + 页名/只读/演示/快照元',
      !!rooms &&
        rooms.title === '页面建设中' &&
        rooms.pageName === '房间情况' &&
        rooms.claim.includes('只读') &&
        rooms.demo === '【演示模式】' &&
        rooms.clock.includes('快照时间'),
      JSON.stringify(rooms)
    );
    record('slot1 hall-rooms: 无上一页/下一页/跳页控件（占位层无 button）', !!rooms && rooms.buttons === 0);
    await page.screenshot({ path: resolve(evidenceDir, 'browser-ops-placeholder-rooms.png') });
    apiRequests = 0; // 从占位时隙起计零 /api 请求

    const gotPlan = await waitForPlaceholderSlot(page, 'hall-plan', 10000);
    const plan = await placeholderInfo(page);
    record(
      'slot2 placeholder hall-plan (地理位置) appears with 页面建设中',
      gotPlan && !!plan && plan.title === '页面建设中' && plan.pageName === '地理位置',
      JSON.stringify(plan)
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-ops-placeholder-plan.png') });

    const gotProfile = await waitForPlaceholderSlot(page, 'hall-profile', 10000);
    const profile = await placeholderInfo(page);
    record(
      'slot3 placeholder hall-profile (人体详情) appears with 页面建设中',
      gotProfile && !!profile && profile.title === '页面建设中' && profile.pageName === '人体详情',
      JSON.stringify(profile)
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-ops-placeholder-profile.png') });

    const wrapBack = await waitForCruisePage(page, 'operations', 'hall-ops-overview', 12000);
    const overviewWrap = await overviewInfo(page);
    record(
      'wrap: 末页后回卷运营总览（index 0, 无占位层）',
      !!wrapBack && wrapBack.index === 0 && !!overviewWrap && !overviewWrap.layerPresent,
      JSON.stringify(wrapBack)
    );
    record('占位整体（rooms→plan→profile）期间零 /api 请求', apiRequests === 0, `count=${apiRequests}`);
    await page.screenshot({ path: resolve(evidenceDir, 'browser-ops-overview-wrap.png') });

    const storageCheck = await page.evaluate(() => ({
      localStorageKeys: Object.keys(localStorage).length,
      sessionStorageKeys: Object.keys(sessionStorage).length,
      href: location.href,
    }));
    record(
      '巡航切页不写 localStorage/sessionStorage',
      storageCheck.localStorageKeys === 0 && storageCheck.sessionStorageKeys === 0,
      JSON.stringify(storageCheck)
    );
    record(
      '巡航切页不写 URL（href 保持入口地址）',
      storageCheck.href.startsWith(`${viteUrl}/?perspective=operations&cruiseDwell=`),
      storageCheck.href
    );

    // ================= 断言 1：核心设备维度完整巡航 =================
    log('[3/6] Device cruise (hall-device-overview → rooms → device-plan → profile)');
    await page.goto(`${viteUrl}/?perspective=device&cruiseDwell=${DWELL_TEST_MS}`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    const devInitial = await waitForCruisePage(page, 'device', 'hall-device-overview', 12000);
    record(
      'device cruise container mounted (perspective=device, 首页=hall-device-overview)',
      !!devInitial && devInitial.index === 0,
      JSON.stringify(devInitial)
    );
    const devOverview = await overviewInfo(page);
    record(
      'device slot0: 设备概览宿主透出 + 快照元',
      !!devOverview && devOverview.chromeVisible && !!devOverview.clock,
      JSON.stringify(devOverview)
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-device-overview-slot0.png') });

    apiRequests = 0;
    const devRooms = await waitForPlaceholderSlot(page, 'hall-rooms', 10000);
    const devRoomsInfo = await placeholderInfo(page);
    record(
      'device slot1 hall-rooms 共用占位（房间情况）',
      devRooms && !!devRoomsInfo && devRoomsInfo.pageName === '房间情况' && devRoomsInfo.title === '页面建设中',
      JSON.stringify(devRoomsInfo)
    );
    const devPlan = await waitForPlaceholderSlot(page, 'hall-device-plan', 10000);
    const devPlanInfo = await placeholderInfo(page);
    record(
      'device slot2 hall-device-plan（设备分布）占位',
      devPlan && !!devPlanInfo && devPlanInfo.pageName === '设备分布' && devPlanInfo.title === '页面建设中',
      JSON.stringify(devPlanInfo)
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-device-placeholder-device-plan.png') });
    const devProfile = await waitForPlaceholderSlot(page, 'hall-profile', 10000);
    const devProfileInfo = await placeholderInfo(page);
    record(
      'device slot3 hall-profile（人体详情）占位',
      devProfile && !!devProfileInfo && devProfileInfo.pageName === '人体详情',
      JSON.stringify(devProfileInfo)
    );
    const devWrap = await waitForCruisePage(page, 'device', 'hall-device-overview', 12000);
    record(
      'device wrap: 回卷设备概览首页',
      !!devWrap && devWrap.index === 0,
      JSON.stringify(devWrap)
    );
    record('device 占位整体期间零 /api 请求', apiRequests === 0, `count=${apiRequests}`);
    await page.screenshot({ path: resolve(evidenceDir, 'browser-device-wrap.png') });

    // ================= 断言 5：产品默认 dwell 仍 30 秒 =================
    log('[4/6] Product default dwell (no ?cruiseDwell=)');
    await page.goto(`${viteUrl}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 30000 });
    const noParam = await waitForCruiseContainer(page, 'operations', 10000);
    record('default (no cruiseDwell): 巡航容器挂载', !!noParam);
    await sleep(3200);
    const still = await evaluateCruiseState(page);
    record(
      'default dwell = 30s: 3.2 秒后仍停在总览第 0 页（未提前推进）',
      !!still && still.page === 'hall-ops-overview' && still.index === 0,
      JSON.stringify(still)
    );

    // ================= 断言：护士台不受巡航（005 浏览器证据） =================
    log('[4b/6] Nurse station cruise-free (DASH-HALL-CRUISE-005 / DASH-SWITCH-011)');
    await page.goto(`${viteUrl}/nurse`, { waitUntil: 'networkidle0', timeout: 30000 });
    await sleep(1200);
    const nurseBefore = await page.evaluate(() => ({
      hasCruiseContainer: !!document.querySelector('.hall-cruise-container'),
      hasPlaceholderLayer: !!document.querySelector('.cruise-page-layer'),
      hasDimensionSwitch: !!document.querySelector('.perspective-switcher'),
      title: document.title,
    }));
    record(
      '护士台无巡航容器/无占位层/无维度切换入口',
      !nurseBefore.hasCruiseContainer && !nurseBefore.hasPlaceholderLayer && !nurseBefore.hasDimensionSwitch,
      JSON.stringify(nurseBefore)
    );
    await sleep(2 * DWELL_TEST_MS); // 模拟两个完整巡航周期（测试入口缩短 dwell）
    const nurseAfter = await page.evaluate(() => ({
      hasCruiseContainer: !!document.querySelector('.hall-cruise-container'),
      hasPlaceholderLayer: !!document.querySelector('.cruise-page-layer'),
    }));
    record(
      '两个完整巡航周期后护士台仍无巡航容器（自动切换不变性）',
      !nurseAfter.hasCruiseContainer && !nurseAfter.hasPlaceholderLayer,
      JSON.stringify(nurseAfter)
    );
    await page.screenshot({ path: resolve(evidenceDir, 'browser-nurse-cruise-free.png') });

    // ================= 断言：切换流程回归（003 语义不变） =================
    log('[5/6] Perspective-switch regression (password flow)');
    await page.goto(`${viteUrl}/?perspective=operations&cruiseDwell=${DWELL_TEST_MS}`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });
    await waitForCruisePage(page, 'operations', 'hall-ops-overview', 12000);

    // 密码错误 → 403 SWITCH_PASSWORD_INVALID，保持原维度
    await domClick(page, '.switch-btn');
    await sleep(400);
    record('切换弹层打开', await page.evaluate(() => !!document.querySelector('.modal-card')));
    await setInputValue(page, '#switch-pwd-input', 'wrong000');
    await domClick(page, '.btn.ok');
    const wrongStart = Date.now();
    while (Date.now() - wrongStart < 5000) {
      if (await page.evaluate(() => !!document.querySelector('.error-alert'))) break;
      await sleep(150);
    }
    const wrongPwd = await page.evaluate(() => {
      const err = document.querySelector('.error-alert');
      return {
        errText: err?.textContent?.trim() ?? null,
        stillOpen: !!document.querySelector('.modal-card'),
        href: location.href,
      };
    });
    record(
      '错误密码：403 提示且保持原维度（弹层仍开、URL 不变）',
      wrongPwd.errText !== null && wrongPwd.stillOpen && wrongPwd.href.includes('perspective=operations'),
      JSON.stringify(wrongPwd)
    );
    await domClick(page, '.btn.cancel');
    await sleep(300);
    const modalGone = await page.evaluate(() => !document.querySelector('.modal-card'));
    const afterCancel = await evaluateCruiseState(page);
    record(
      '取消：关闭弹层、保持运营维度巡航',
      modalGone && !!afterCancel && afterCancel.perspective === 'operations',
      JSON.stringify(afterCancel)
    );

    // 成功切换（demo123）→ 设备维度，巡航从设备序列第 1 页重新开始
    await domClick(page, '.switch-btn');
    await sleep(400);
    await setInputValue(page, '#switch-pwd-input', 'demo123');
    await domClick(page, '.btn.ok');
    const switched = await waitForCruisePage(page, 'device', 'hall-device-overview', 12000);
    record(
      'demo123 成功切换至设备维度：巡航在设备序列第 1 页重新计时',
      !!switched && switched.index === 0,
      JSON.stringify(switched)
    );
    record('切换后 ?perspective=device（路由语义与现状一致）', (await page.url()).includes('perspective=device'), await page.url());
    await page.screenshot({ path: resolve(evidenceDir, 'browser-switch-success-device.png') });
  } finally {
    await browser.close().catch(() => {});
  }

  log('[6/6] Shutting down servers...');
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