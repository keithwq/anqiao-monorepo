// DASH-UI-DEBT-001 浏览器断言与截图采集（执行者验证工具）。
// 产出：evidence/browser-assertions.json + evidence/screenshots/*.png
// 依据：任务包 DASH-UI-DEBT-001 执行要求 4（1920×1080/1280×720 版式不回归 + 390×844/360×640 滚走
//       + loading 态 reduced-motion 实测；程序化断言 + 截图落盘）。
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = process.argv[2] ?? resolve(__dirname, 'out');
const SHOT_DIR = resolve(OUT_DIR, 'screenshots');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.DEBT_URL ?? 'http://localhost:5174';
mkdirSync(SHOT_DIR, { recursive: true });

const DESKTOP = [
  { name: '1920x1080', w: 1920, h: 1080 },
  { name: '1280x720', w: 1280, h: 720 },
  { name: '1536x864', w: 1536, h: 864 },
  { name: '1366x768', w: 1366, h: 768 },
];
const MOBILE = [
  { name: '390x844', w: 390, h: 844 },
  { name: '360x640', w: 360, h: 640 },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function measure(page) {
  return page.evaluate(() => {
    const stage = document.querySelector('.hall-stage');
    const vpEl = document.querySelector('.hall-stage-viewport');
    const inner = document.querySelector('.hall-stage-inner');
    const kids = inner ? [...inner.children] : [];
    const last = kids[kids.length - 1] ?? null;
    const r = stage?.getBoundingClientRect();
    const cs = stage ? getComputedStyle(stage) : null;
    const root = document.documentElement;
    const body = document.body;
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      stage: r
        ? {
            x: +r.x.toFixed(2), y: +r.y.toFixed(2), width: +r.width.toFixed(2), height: +r.height.toFixed(2),
            cx: +(r.x + r.width / 2).toFixed(2), cy: +(r.y + r.height / 2).toFixed(2),
            position: cs.position, transform: cs.transform, overflow: cs.overflow,
          }
        : null,
      viewportElStyle: vpEl
        ? {
            display: getComputedStyle(vpEl).display,
            height: getComputedStyle(vpEl).height,
            overflowY: getComputedStyle(vpEl).overflowY,
          }
        : null,
      content: {
        lastClass: last?.className ?? null,
        lastBottomDoc: last ? +(last.getBoundingClientRect().bottom + window.scrollY).toFixed(2) : null,
      },
      doc: {
        scrollHeight: root.scrollHeight,
        clientHeight: root.clientHeight,
        bodyScrollHeight: body.scrollHeight,
        bodyClientHeight: body.clientHeight,
        scrollRange: root.scrollHeight - root.clientHeight,
        scrollingElement:
          document.scrollingElement === root ? 'html' : document.scrollingElement === body ? 'body' : 'other',
        htmlOverflow: (() => {
          const c = getComputedStyle(root);
          return `${c.overflowX}/${c.overflowY}`;
        })(),
        appHeight: getComputedStyle(document.getElementById('app') ?? body).height,
        htmlHeight: getComputedStyle(root).height,
        bodyCssHeight: getComputedStyle(body).height,
      },
    };
  });
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

const desktopOut = [];
const mobileOut = [];
const shots = [];
try {
  for (const vp of [...DESKTOP, ...MOBILE]) {
    const isMobile = vp.w <= 700;
    const page = await browser.newPage();
    await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: 1 });
    await page.goto(`${BASE}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 40000 });
    await sleep(1600);

    const before = await measure(page);
    const hOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const scrollableBy = Math.max(
      before.doc.scrollHeight, before.doc.bodyScrollHeight,
    ) - Math.max(before.doc.clientHeight, before.doc.clientHeight);

    let maxScrollYReached = 0;
    let lastBottomViewport = null;
    if (isMobile) {
      // 说明：headless 下 puppeteer 的 mouse.wheel 不能驱动根视口滚动（实测恒 0），
      // 故以程序化置底为准（等价「滚到底」，且 window.scrollTo / scrollTop 实测可达真实范围）。
      const bottom = await page.evaluate(() => {
        window.scrollTo({ top: 999999, behavior: 'instant' });
        document.documentElement.scrollTop = 999999;
        return Math.round(
          Math.max(window.scrollY, document.documentElement.scrollTop, document.body.scrollTop),
        );
      });
      await sleep(400);
      const settled = await page.evaluate(() =>
        Math.round(Math.max(window.scrollY, document.documentElement.scrollTop, document.body.scrollTop)),
      );
      maxScrollYReached = Math.max(bottom, settled);
      lastBottomViewport = await page.evaluate(() => {
        const inner = document.querySelector('.hall-stage-inner');
        const kids = [...inner.children];
        const last = kids[kids.length - 1];
        return last ? +last.getBoundingClientRect().bottom.toFixed(2) : null;
      });
      await page.screenshot({ path: resolve(SHOT_DIR, `mobile-${vp.name}-scrolled-bottom.png`), fullPage: false });
      await page.evaluate(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        document.documentElement.scrollTop = 0;
      });
      await sleep(250);
    }
    const shotName = `${isMobile ? 'mobile' : 'desktop'}-${vp.name}.png`;
    await page.screenshot({ path: resolve(SHOT_DIR, shotName) });
    shots.push(shotName);

    const entry = {
      viewport: vp.name,
      vw: before.vw,
      vh: before.vh,
      stage: before.stage,
      viewportElStyle: before.viewportElStyle,
      content: before.content,
      doc: before.doc,
      hOverflow,
      scrollableBy,
      maxScrollYReached,
      footerBottomViewport: lastBottomViewport,
      centerOff: before.stage
        ? {
            dx: +(Math.abs(before.stage.cx - before.vw / 2)).toFixed(2),
            dy: +(Math.abs(before.stage.cy - before.vh / 2)).toFixed(2),
          }
        : null,
    };
    // 运行期断言（单条失败不影响其它视口采集）
    entry.checks = {
      centerWithin1px: entry.centerOff ? entry.centerOff.dx <= 1 && entry.centerOff.dy <= 1 : false,
      noHorizontalOverflow: hOverflow <= 0,
      naturalFlow: isMobile
        ? before.stage?.position === 'static' && before.stage?.transform === 'none' && before.stage.width <= vp.w + 1
        : true,
      scrollable: isMobile ? scrollableBy > 0 && maxScrollYReached > 0 : true,
    };
    (isMobile ? mobileOut : desktopOut).push(entry);
    await page.close();
  }

  // ---- loading 态 reduced-motion 实测（拦截 API 使组件停留 loading）----
  async function loadingProbe(reduce) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    if (reduce) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (req.url().includes('/api/dash/hall-overview')) {
        // 永不完成 → 组件保持 loading 态（骨架可见）
        return;
      }
      req.continue();
    });
    await page.goto(`${BASE}/?perspective=operations`, { waitUntil: 'domcontentloaded', timeout: 40000 });
    await sleep(2500);
    const result = await page.evaluate(() => {
      const skeleton = document.querySelector('.skeleton');
      const item = skeleton?.querySelector('i') ?? null;
      const cs = item ? getComputedStyle(item) : null;
      return {
        loadingStateMeasured: Boolean(skeleton && item),
        skeletonPresent: Boolean(skeleton),
        itemPresent: Boolean(item),
        animationName: cs?.animationName ?? null,
        animationDuration: cs?.animationDuration ?? null,
        animationIterationCount: cs?.animationIterationCount ?? null,
        animationTimingFunction: cs?.animationTimingFunction ?? null,
        backgroundSize: cs?.backgroundSize ?? null,
      };
    });
    await page.screenshot({ path: resolve(SHOT_DIR, `loading-${reduce ? 'reduced' : 'normal'}-motion.png`) });
    shots.push(`loading-${reduce ? 'reduced' : 'normal'}-motion.png`);
    await page.close();
    return result;
  }

  const reducedMotion = await loadingProbe(true);
  const normalMotion = await loadingProbe(false);

  // ---- 占位页文本零改动核验（DEBT-004 声明「不改渲染语义」）----
  const phPage = await browser.newPage();
  await phPage.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await phPage.goto(`${BASE}/?perspective=operations`, { waitUntil: 'networkidle0', timeout: 40000 });
  await sleep(1200);
  const placeholderText = await phPage.evaluate(() => {
    const el = document.querySelector('.cruise-placeholder-page');
    if (!el) return null;
    return {
      t1: el.querySelector('.ph-t1')?.textContent ?? null,
      t2: el.querySelector('.ph-t2')?.textContent ?? null,
      title: el.querySelector('.ph-title')?.textContent ?? null,
      hint: el.querySelector('.ph-hint')?.textContent ?? null,
    };
  });
  await phPage.close();

  const out = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    chrome: CHROME,
    desktop: desktopOut,
    mobile: mobileOut,
    reducedMotion,
    normalMotion,
    placeholderText,
    screenshots: shots,
  };
  writeFileSync(resolve(OUT_DIR, 'browser-assertions.json'), JSON.stringify(out, null, 2), 'utf8');
  console.log(JSON.stringify(out, null, 2));
} finally {
  await browser.close();
}
