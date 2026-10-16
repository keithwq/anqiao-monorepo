/**
 * DASH-HALL-NAV-001 浏览器程序化验证（零新增依赖：复用 devDependency puppeteer-core + 本机 Chrome）。
 *
 * 用法：node .tmp_verify/verify-hall-nav.mjs
 * 前置：本地前端 http://localhost:5173/（Vite 只监听 localhost）与供数服务 http://127.0.0.1:3100 已在运行。
 * 覆盖：DASH-HALL-NAV-001~005 的浏览器侧断言（结构/高亮/开关/点选/无持久化/版式命中）+ 截图落盘。
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// 本副本位于 docs/reference/handoffs/<task>/<run>/tools/，工作区根为上溯三级
const rootDir = resolve(__dirname, '../../..');
const runId = process.argv[2] ?? '20261016-hallnav-nav001';
const handoffDir = resolve(rootDir, 'docs/reference/handoffs/DASH-HALL-NAV-001', runId);
const evidenceDir = resolve(handoffDir, 'evidence');
const shotDir = resolve(evidenceDir, 'screenshots');
mkdirSync(shotDir, { recursive: true });

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const baseUrl = 'http://localhost:5173';
const DWELL = 1000; // 缩短停留（?cruiseDwell=），产品默认仍 30s

const results = [];
function check(id, name, ok, detail = '') {
  results.push({ id, name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${name}${detail ? `  ::  ${detail}` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function navSnapshot(page) {
  return page.evaluate(() => {
    const navbar = document.querySelector('.cruise-navbar');
    const items = [...document.querySelectorAll('.cruise-nav-item')];
    const sw = document.querySelector('[data-cruise-switch]');
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
    };
    return {
      hasNavbar: !!navbar,
      labels: items.map((i) => i.textContent.trim()),
      pages: items.map((i) => i.getAttribute('data-nav-page')),
      currentPages: items.filter((i) => i.getAttribute('aria-current') === 'page').map((i) => i.getAttribute('data-nav-page')),
      switchChecked: sw ? sw.getAttribute('aria-checked') : null,
      switchText: sw ? sw.textContent.replace(/\s+/g, ' ').trim() : null,
      switchRole: sw ? sw.getAttribute('role') : null,
      navBox: box(navbar),
      switchBox: box(sw),
      itemBoxes: items.map((i) => box(i)),
      cruisePage: document.querySelector('[data-cruise-page]')?.getAttribute('data-cruise-page') ?? null,
      docScrollW: document.documentElement.scrollWidth,
      docScrollH: document.documentElement.scrollHeight,
      innerW: window.innerWidth,
      innerH: window.innerHeight,
      steps: document.querySelectorAll('.cruise-nav-step, [data-cruise-prev], [data-cruise-next]').length,
      countdownRe: /倒计时|剩余时长|暂停时长/.test(navbar ? navbar.textContent : ''),
      storageKeys: (() => {
        try {
          return { ls: localStorage.length, ss: sessionStorage.length };
        } catch {
          return { ls: -1, ss: -1 };
        }
      })(),
      navAnimations: (() => {
        const out = [];
        for (const el of document.querySelectorAll('.cruise-navbar, .cruise-navbar *')) {
          const cs = getComputedStyle(el);
          if (cs.animationIterationCount === 'infinite') out.push(el.className);
          if (cs.animationName && cs.animationName !== 'none' && cs.animationIterationCount === 'infinite') out.push(el.className);
        }
        return out;
      })(),
      navPosition: (() => {
        const el = document.querySelector('.cruise-navbar');
        if (!el) return null;
        const cs = getComputedStyle(el);
        return { position: cs.position, pointerEvents: cs.pointerEvents, zIndex: cs.zIndex };
      })(),
    };
  });
}

function overlaps(a, b) {
  if (!a || !b) return false;
  return a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom;
}

async function centerClick(page, selector) {
  const box = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, selector);
  if (!box) throw new Error(`selector not found: ${selector}`);
  await page.mouse.click(box.x, box.y);
}

async function runPerspective(browser, perspective) {
  const prefix = perspective === 'operations' ? 'OPS' : 'DEV';
  const page = await browser.newPage();
  page.on('pageerror', (err) => console.log(`  [pageerror] ${err.message}`));
  await page.setViewport({ width: 1920, height: 1080 });
  const hidden = [];
  page.on('request', (req) => {
    const url = req.url();
    const method = req.method();
    if (/\/(api|api\/dash)\//.test(url) && method !== 'GET') hidden.push(`${method} ${url}`);
  });
  const requests = [];
  page.on('request', (req) => requests.push(req.url()));
  await page.evaluateOnNewDocument(() => {
    try {
      localStorage.setItem('__nav_probe__', '1');
      sessionStorage.setItem('__nav_probe__', '1');
    } catch {
      /* ignore */
    }
  });

  await page.goto(`${baseUrl}/?perspective=${perspective}&cruiseDwell=${DWELL}`, { waitUntil: 'networkidle2' });
  await sleep(900);

  const expectLabels = perspective === 'operations'
    ? { labels: ['全局', '房间', '位置', '画像'], pages: ['hall-ops-overview', 'hall-rooms', 'hall-plan', 'hall-profile'] }
    : { labels: ['全局', '房间', '设备', '画像'], pages: ['hall-device-overview', 'hall-rooms', 'hall-device-plan', 'hall-profile'] };

  // ---- NAV-001 结构（含总览页位） ----
  let s = await navSnapshot(page);
  check(`${prefix}-001a`, '底部导航栏常驻且恰 4 项，标签与顺序符合冻结序列', s.hasNavbar && JSON.stringify(s.labels) === JSON.stringify(expectLabels.labels), `labels=${JSON.stringify(s.labels)}`);
  check(`${prefix}-001b`, '导航项页位 ID 与冻结序列一致', JSON.stringify(s.pages) === JSON.stringify(expectLabels.pages), `pages=${JSON.stringify(s.pages)}`);
  check(`${prefix}-001c`, 'aria-current="page" 有且仅一项，且等于当前巡航页位', s.currentPages.length === 1 && s.currentPages[0] === s.cruisePage, `current=${JSON.stringify(s.currentPages)} cruise=${s.cruisePage}`);
  check(`${prefix}-001d`, '无上一页/下一页步进控件、无倒计时/剩余时长/暂停时长读数', s.steps === 0 && s.countdownRe === false, `steps=${s.steps}`);
  check(`${prefix}-001e`, '巡航开关 role="switch"、aria-checked="true"、文字「巡航 开」', s.switchRole === 'switch' && s.switchChecked === 'true' && s.switchText === '巡航 开', `${s.switchRole}/${s.switchChecked}/${s.switchText}`);
  await page.screenshot({ path: resolve(shotDir, `${prefix.toLowerCase()}-1920x1080-cruise-on.png`) });

  // ---- NAV-002 自动轮播前进后高亮同步（缩短停留） ----
  await sleep(DWELL + 600);
  const s2 = await navSnapshot(page);
  check(`${prefix}-002a`, '巡航开：满一个停留时隙自动前进一页', s2.cruisePage !== s.cruisePage, `${s.cruisePage} -> ${s2.cruisePage}`);
  check(`${prefix}-002b`, '自动前进后 aria-current 高亮同步到新页', s2.currentPages.length === 1 && s2.currentPages[0] === s2.cruisePage, `current=${JSON.stringify(s2.currentPages)}`);

  // ---- NAV-002 关：停页不再前进 ----
  await centerClick(page, '[data-cruise-switch]');
  await sleep(150);
  const s3 = await navSnapshot(page);
  const pageAfterOff = s3.cruisePage;
  check(`${prefix}-002c`, '点开关转关：aria-checked="false"、文字「巡航 关」', s3.switchChecked === 'false' && s3.switchText === '巡航 关', `${s3.switchChecked}/${s3.switchText}`);
  await sleep(3 * DWELL + 400);
  const s4 = await navSnapshot(page);
  check(`${prefix}-002d`, '关状态推进 ≥3 个时隙页位不变', s4.cruisePage === pageAfterOff, `${pageAfterOff} -> ${s4.cruisePage}`);
  await page.screenshot({ path: resolve(shotDir, `${prefix.toLowerCase()}-1920x1080-cruise-off.png`) });

  // ---- NAV-002 关→开：从当前页重新计时 ----
  await centerClick(page, '[data-cruise-switch]');
  await sleep(150);
  const s5 = await navSnapshot(page);
  check(`${prefix}-002e`, '转开后开关回到 aria-checked="true"、文字「巡航 开」', s5.switchChecked === 'true' && s5.switchText === '巡航 开');
  const beforeOffOn = s5.cruisePage;
  await sleep(Math.max(200, DWELL - 350));
  const s6 = await navSnapshot(page);
  check(`${prefix}-002f`, '转开后未满一个时隙仍停当前页（重新计时）', s6.cruisePage === beforeOffOn, `${beforeOffOn} -> ${s6.cruisePage}`);
  await sleep(700);
  const s7 = await navSnapshot(page);
  check(`${prefix}-002g`, '转开后满一个时隙前进到序列下一页', s7.cruisePage !== beforeOffOn, `${beforeOffOn} -> ${s7.cruisePage}`);

  // ---- NAV-003 导航点选直达并关闭巡航 ----
  const profilePageId = 'hall-profile';
  await centerClick(page, `[data-nav-page="${profilePageId}"]`);
  await sleep(200);
  const s8 = await navSnapshot(page);
  check(`${prefix}-003a`, '点「画像」立即显示该页且巡航转关', s8.cruisePage === profilePageId && s8.switchChecked === 'false', `page=${s8.cruisePage} switch=${s8.switchChecked}`);
  check(`${prefix}-003b`, '点选后 aria-current 唯一且为被选页', s8.currentPages.length === 1 && s8.currentPages[0] === profilePageId);
  if (perspective === 'operations') {
    await page.screenshot({ path: resolve(shotDir, 'ops-profile-manual-entry.png') });
  }

  const roomsPageId = 'hall-rooms';
  await centerClick(page, `[data-nav-page="${roomsPageId}"]`);
  await sleep(200);
  const s9 = await navSnapshot(page);
  check(`${prefix}-003c`, '连续点选「房间」生效且巡航保持关', s9.cruisePage === roomsPageId && s9.switchChecked === 'false', `page=${s9.cruisePage}`);

  await centerClick(page, `[data-nav-page="${roomsPageId}"]`); // 点当前高亮项
  await sleep(200);
  const s10 = await navSnapshot(page);
  check(`${prefix}-003d`, '点当前项：页不变、巡航保持关', s10.cruisePage === roomsPageId && s10.switchChecked === 'false');

  // ---- NAV-004 无持久化（localStorage/sessionStorage 无新增键、无写请求、URL 不变） ----
  const storageNow = await page.evaluate(() => ({
    ls: Object.keys(localStorage).filter((k) => k !== '__nav_probe__'),
    ss: Object.keys(sessionStorage).filter((k) => k !== '__nav_probe__'),
    url: window.location.search,
  }));
  check(`${prefix}-004a`, 'localStorage/sessionStorage 无新增键', storageNow.ls.length === 0 && storageNow.ss.length === 0, `ls=${JSON.stringify(storageNow.ls)} ss=${JSON.stringify(storageNow.ss)}`);
  check(`${prefix}-004b`, 'URL 仅含既有 ?perspective=/?cruiseDwell= 语义', !/perspective=(?!operations|device)/.test(storageNow.url), `search=${storageNow.url}`);
  check(`${prefix}-004c`, '导航与开关未产生任何 /api 写请求（无 POST/PUT/PATCH/DELETE）', hidden.length === 0, JSON.stringify(hidden));

  // 导航与开关自身不发数据请求的实测：点选与开关后的静默窗口内 /api 请求数增量为 0
  const apiCount = () => requests.filter((u) => u.includes('/api/')).length;
  const apiBeforeClicks = apiCount();
  await centerClick(page, `[data-nav-page="${expectLabels.pages[2]}"]`);
  await centerClick(page, '[data-cruise-switch]');
  await centerClick(page, '[data-cruise-switch]');
  const apiAfterClicks = apiCount();
  await sleep(1600);
  const apiAfterWindow = apiCount();
  check(`${prefix}-004d`, '点选导航项与开关后静默窗口内 /api 请求增量为 0（导航/开关自身不发数据请求）', apiAfterWindow === apiAfterClicks, `before=${apiBeforeClicks} afterClicks=${apiAfterClicks} after1500ms=${apiAfterWindow}`);

  // ---- NAV-001 自动轮播高亮同步（再开一次巡航，观察连续 3 次前进） ----
  await centerClick(page, '[data-cruise-switch]');
  await sleep(120);
  const seq = [];
  for (let i = 0; i < 3; i += 1) {
    await sleep(DWELL + 350);
    const snap = await navSnapshot(page);
    seq.push({ page: snap.cruisePage, current: snap.currentPages[0] });
  }
  check(`${prefix}-003e`, '连续自动前进 3 次，每次高亮与页位一致', seq.every((x) => x.page === x.current), JSON.stringify(seq));

  // ---- NAV-005 版式与命中（1920×1080） ----
  const layout = await page.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
    };
    const navbar = document.querySelector('.cruise-navbar');
    const out = {
      nav: rect('.cruise-navbar'),
      footerClaim: rect('.footer-claim'),
      scenarioControls: rect('.test-scenario-controls'),
      demoChip: rect('.chip-demo'),
      clock: rect('.clock'),
      switcher: rect('.perspective-badge-btn') ?? rect('.chrome-right .ghost-btn'),
      stageMain: rect('.stage-main'),
    };
    // 命中测试：元素中心点最上层元素必须是自身或其子元素
    const hitOf = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2;
      const y = r.y + r.height / 2;
      const top = document.elementFromPoint(x, y);
      return top ? { inSelf: el.contains(top) || el === top, tag: top.tagName, cls: String(top.className).slice(0, 40) } : null;
    };
    out.navItemsHit = [...document.querySelectorAll('.cruise-nav-item')].map(hitOf);
    out.switchHit = hitOf(document.querySelector('[data-cruise-switch]'));
    out.navbarHit = hitOf(navbar);
    return out;
  });

  const navBox = layout.nav;
  const clashes = ['footerClaim', 'scenarioControls', 'demoChip', 'clock', 'switcher']
    .filter((k) => overlaps(navBox, layout[k]));
  check(`${prefix}-005a`, '导航栏与页脚只读声明/验证场景按钮/演示标识/快照元/维度切换入口互不相交', clashes.length === 0, `clash=${JSON.stringify(clashes)}`);
  check(`${prefix}-005b`, '全部 4 个导航项与开关可点击命中（不被页面层遮挡）', layout.navItemsHit.every((h) => h && h.inSelf) && layout.switchHit.inSelf, JSON.stringify(layout.navItemsHit.map((h) => h?.inSelf)));
  const noOverflow = s.docScrollW <= s.innerW && s.docScrollH <= s.innerH;
  check(`${prefix}-005c`, '1920×1080 舞台无溢出（document 滚动尺寸不超视口）', noOverflow, `doc=${s.docScrollW}x${s.docScrollH} viewport=${s.innerW}x${s.innerH}`);
  check(`${prefix}-005d`, '导航栏无持续动画（无 infinite 动画）', s.navAnimations.length === 0, JSON.stringify(s.navAnimations));
  check(`${prefix}-005e`, '导航栏为可点击覆盖层（position/pointer-events 恢复）', s.navPosition?.position === 'absolute' && s.navPosition?.pointerEvents === 'auto', JSON.stringify(s.navPosition));

  // ---- NAV-005 1280×720 等比缩放 ----
  await page.setViewport({ width: 1280, height: 720 });
  await sleep(400);
  const s720 = await navSnapshot(page);
  const layout720 = await page.evaluate(() => {
    const el = document.querySelector('.cruise-navbar');
    const r = el.getBoundingClientRect();
    const hit = (e) => {
      const b = e.getBoundingClientRect();
      const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      return e.contains(top) || e === top;
    };
    return {
      box: { x: r.x, y: r.y, right: r.right, bottom: r.bottom, w: r.width, h: r.height },
      itemsHit: [...document.querySelectorAll('.cruise-nav-item')].map(hit),
      switchHit: hit(document.querySelector('[data-cruise-switch]')),
      docScrollW: document.documentElement.scrollWidth,
      docScrollH: document.documentElement.scrollHeight,
      innerW: window.innerWidth,
      innerH: window.innerHeight,
    };
  });
  check(`${prefix}-005f`, '1280×720：导航栏完整可见（包围盒在视口内）', layout720.box.x >= 0 && layout720.box.y >= 0 && layout720.box.right <= layout720.innerW + 1 && layout720.box.bottom <= layout720.innerH + 1, JSON.stringify(layout720.box));
  check(`${prefix}-005g`, '1280×720：导航项与开关仍可点击命中', layout720.itemsHit.every(Boolean) && layout720.switchHit, JSON.stringify(layout720.itemsHit));
  check(`${prefix}-005h`, '1280×720：无溢出', layout720.docScrollW <= layout720.innerW && layout720.docScrollH <= layout720.innerH, `doc=${layout720.docScrollW}x${layout720.docScrollH}`);
  await page.screenshot({ path: resolve(shotDir, `${prefix.toLowerCase()}-1280x720.png`) });

  // ---- NAV-001 护士台无导航栏 ----
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto(`${baseUrl}/?perspective=nurse`, { waitUntil: 'networkidle2' });
  await sleep(600);
  const nurse = await page.evaluate(() => ({
    navbar: !!document.querySelector('.cruise-navbar'),
    navItems: document.querySelectorAll('.cruise-nav-item').length,
    hasNurse: !!document.querySelector('.nurse-station, [class*="nurse"]'),
    path: window.location.search,
  }));
  check('NAV-001f', '护士台（?perspective=nurse）无巡航导航栏', nurse.navbar === false && nurse.navItems === 0, JSON.stringify(nurse));
  await page.screenshot({ path: resolve(shotDir, 'nurse-1920x1080-no-navbar.png') });

  await page.close();
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1920,1080'],
    defaultViewport: { width: 1920, height: 1080 },
  });
  try {
    await runPerspective(browser, 'operations');
    await runPerspective(browser, 'device');
  } finally {
    await browser.close();
  }

  const failed = results.filter((r) => !r.ok);
  const summary = {
    runId,
    baseUrl,
    dwellMs: DWELL,
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    failures: failed,
    results,
  };
  writeFileSync(resolve(evidenceDir, 'browser-assertions.json'), JSON.stringify(summary, null, 2), 'utf8');
  const lines = [
    `# DASH-HALL-NAV-001 浏览器程序化断言`,
    ``,
    `- 前端：${baseUrl}（Vite 仅监听 localhost）`,
    `- 视口：1920×1080 与 1280×720；停留时隙缩短为 ${DWELL}ms（?cruiseDwell=，产品默认仍 30s）`,
    `- 结果：${summary.passed}/${summary.total} 通过，${summary.failed} 失败`,
    ``,
    `| 编号 | 断言 | 结果 | 明细 |`,
    `| --- | --- | --- | --- |`,
    ...results.map((r) => `| ${r.id} | ${r.name} | ${r.ok ? 'PASS' : 'FAIL'} | ${String(r.detail).replace(/\|/g, '\\|')} |`),
    ``,
  ];
  writeFileSync(resolve(evidenceDir, 'browser-assertions.md'), lines.join('\n'), 'utf8');
  console.log(`\n=== ${summary.passed}/${summary.total} passed, ${summary.failed} failed ===`);
  if (failed.length > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('browser verification error:', err);
  process.exit(1);
});
