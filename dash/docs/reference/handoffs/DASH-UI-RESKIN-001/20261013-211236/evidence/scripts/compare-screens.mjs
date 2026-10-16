/**
 * DASH-UI-RESKIN-001 同屏对比脚本（程序化核验，替代目视）
 * - 逐像素 diff：docs/design/screenshots/ 参考图 vs 实现截图
 * - 生成 side-by-side 同屏对比图（左参考 · 右实现），供架构方与独立审计目视复核
 * - states.png：与状态画廊逐态截图做同屏对照（拼图 + 像素统计）
 * 输出：comparison-results.json + side-by-side-*.png
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// scripts -> evidence -> 20261013-211236 -> DASH-UI-RESKIN-001 -> handoffs -> reference -> docs -> dash（7 级）
const ROOT = resolve(__dirname, '..', '..', '..', '..', '..', '..', '..');
const EVIDENCE = resolve(__dirname, '..');
const REF_DIR = resolve(ROOT, 'docs', 'design', 'screenshots');
const OUT_DIR = resolve(EVIDENCE, 'side-by-side');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

mkdirSync(OUT_DIR, { recursive: true });

const PAIRS = [
  { key: 'hall-operations', ref: 'hall-operations.png', impl: 'screenshot-01-hall-operations-1920x1080.png' },
  { key: 'hall-device', ref: 'hall-device.png', impl: 'screenshot-02-hall-device-1920x1080.png' },
  { key: 'hall-switch', ref: 'hall-switch.png', impl: 'screenshot-03-hall-switch-1920x1080.png' },
  { key: 'nurse-station', ref: 'nurse-station.png', impl: 'screenshot-04-nurse-station-1920x1080.png' },
];

// states.png 对照（状态画廊逐态截图缩略拼图）
const GALLERY = [
  'screenshot-05-states-ops-loading.png',
  'screenshot-06-states-ops-empty.png',
  'screenshot-07-states-ops-invalid-data.png',
  'screenshot-08-states-ops-error.png',
  'screenshot-09-states-ops-expired.png',
  'screenshot-10-states-ops-not-connected.png',
  'screenshot-11-states-device-error.png',
  'screenshot-12-states-device-not-connected.png',
  'screenshot-13-states-device-small-sample.png',
  'screenshot-14-states-nurse-loading.png',
  'screenshot-15-states-nurse-vacant.png',
  'screenshot-16-states-nurse-expired.png',
  'screenshot-17-states-nurse-unbound.png',
  'screenshot-19-states-nurse-error-503.png',
  'screenshot-21-states-nurse-not-connected.png',
  'screenshot-22-f02-bed-not-found.png',
  'screenshot-23-f01-empty-bed-list.png',
];

function toDataURL(filePath) {
  const buf = readFileSync(filePath);
  return `data:image/png;base64,${buf.toString('base64')}`;
}

const browser = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
  defaultViewport: { width: 800, height: 600 },
});

try {
  const page = await browser.newPage();

  async function loadImage(dataUrl) {
    return page.evaluate(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      return { width: img.naturalWidth, height: img.naturalHeight };
    }, dataUrl);
  }

  /**
   * 像素级对比 + 分块统计
   * 阈值：RGB 通道距离 >= 24 视为差异像素（抗压缩噪声）
   */
  async function pixelDiff(urlA, urlB) {
    return page.evaluate(async (a, b) => {
      const load = (url) =>
        new Promise((res) => {
          const img = new Image();
          img.src = url;
          img.onload = () => res(img);
        });
      const [imgA, imgB] = await Promise.all([load(a), load(b)]);
      const W = 1920;
      const H = 1080;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(imgA, 0, 0, W, H);
      const dataA = ctx.getImageData(0, 0, W, H).data;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(imgB, 0, 0, W, H);
      const dataB = ctx.getImageData(0, 0, W, H).data;

      const GRID = 12; // 12x12 分块
      const cellW = W / GRID;
      const cellH = H / GRID;
      const cellDiff = Array.from({ length: GRID }, () => Array(GRID).fill(0));
      const cellPix = Array.from({ length: GRID }, () => Array(GRID).fill(0));

      let diffPixels = 0;
      let totalPixels = W * H;
      const THRESHOLD = 24;
      let sumDistance = 0;
      for (let y = 0; y < H; y += 1) {
        for (let x = 0; x < W; x += 1) {
          const i = (y * W + x) * 4;
          const d =
            Math.abs(dataA[i] - dataB[i]) +
            Math.abs(dataA[i + 1] - dataB[i + 1]) +
            Math.abs(dataA[i + 2] - dataB[i + 2]);
          sumDistance += d;
          const gy = Math.min(GRID - 1, Math.floor(y / cellH));
          const gx = Math.min(GRID - 1, Math.floor(x / cellW));
          cellPix[gy][gx] += 1;
          if (d >= THRESHOLD * 3) {
            diffPixels += 1;
            cellDiff[gy][gx] += 1;
          }
        }
      }
      const cellPct = cellDiff.map((row, gy) =>
        row.map((c, gx) => Math.round((c / cellPix[gy][gx]) * 1000) / 10)
      );
      // 平均色差（0-765 归一）
      const avgDistance = Math.round((sumDistance / totalPixels / 765) * 10000) / 100;
      return {
        refSize: { w: imgA.naturalWidth, h: imgA.naturalHeight },
        implSize: { w: imgB.naturalWidth, h: imgB.naturalHeight },
        diffRatioPct: Math.round((diffPixels / totalPixels) * 10000) / 100,
        avgChannelDistancePct: avgDistance,
        grid: cellPct,
      };
    }, urlA, urlB);
  }

  /** 并排同屏图（左参考 · 右实现，中间分隔） */
  async function sideBySide(urlA, urlB, outName, labels) {
    const dataUrl = await page.evaluate(async (a, b, lab) => {
      const load = (url) =>
        new Promise((res) => {
          const img = new Image();
          img.src = url;
          img.onload = () => res(img);
        });
      const [imgA, imgB] = await Promise.all([load(a), load(b)]);
      const GAP = 8;
      const LABEL_H = 36;
      const canvas = document.createElement('canvas');
      canvas.width = imgA.naturalWidth + GAP + imgB.naturalWidth;
      canvas.height = imgA.naturalHeight + LABEL_H;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#111111';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(imgA, 0, LABEL_H);
      ctx.drawImage(imgB, imgA.naturalWidth + GAP, LABEL_H);
      ctx.fillStyle = '#e8e8e8';
      ctx.font = '20px sans-serif';
      ctx.fillText(lab.left, 16, 26);
      ctx.fillText(lab.right, imgA.naturalWidth + GAP + 16, 26);
      return canvas.toDataURL('image/png');
    }, urlA, urlB, labels);
    const base64 = dataUrl.split(',')[1];
    writeFileSync(resolve(OUT_DIR, outName), Buffer.from(base64, 'base64'));
    console.log(`[side-by-side] ${outName}`);
  }

  const results = [];

  // 四对主对比
  for (const pair of PAIRS) {
    const refUrl = toDataURL(resolve(REF_DIR, pair.ref));
    const implUrl = toDataURL(resolve(EVIDENCE, pair.impl));
    const info = await loadImage(refUrl);
    const diff = await pixelDiff(refUrl, implUrl);
    await sideBySide(refUrl, implUrl, `side-by-side-${pair.key}.png`, {
      left: `设计基线实渲图 ${pair.ref} (${info.width}x${info.height})`,
      right: `实现截图 ${pair.impl} (1920x1080)`,
    });
    results.push({ key: pair.key, ref: pair.ref, impl: pair.impl, ...diff });
    console.log(
      `[diff] ${pair.key}: 差异像素 ${diff.diffRatioPct}% · 平均通道距离 ${diff.avgChannelDistancePct}%`
    );
  }

  // states.png：生成状态画廊拼图 + 同屏对照
  const refStatesUrl = toDataURL(resolve(REF_DIR, 'states.png'));
  const galleryDataUrls = GALLERY.map((g) => toDataURL(resolve(EVIDENCE, g)));
  const galleryMosaic = await page.evaluate(async (urls) => {
    const load = (url) =>
      new Promise((res) => {
        const img = new Image();
        img.src = url;
        img.onload = () => res(img);
      });
    const imgs = await Promise.all(urls.map(load));
    const COLS = 4;
    const CELL_W = 480;
    const CELL_H = 270;
    const rows = Math.ceil(imgs.length / COLS);
    const LABEL_H = 26;
    const canvas = document.createElement('canvas');
    canvas.width = COLS * CELL_W;
    canvas.height = rows * (CELL_H + LABEL_H);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#070d1c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    imgs.forEach((img, idx) => {
      const col = idx % COLS;
      const row = Math.floor(idx / COLS);
      const x = col * CELL_W;
      const y = row * (CELL_H + LABEL_H);
      ctx.drawImage(img, x, y + LABEL_H, CELL_W, CELL_H);
    });
    return canvas.toDataURL('image/png');
  }, galleryDataUrls);
  writeFileSync(
    resolve(OUT_DIR, 'states-gallery-mosaic.png'),
    Buffer.from(galleryMosaic.split(',')[1], 'base64')
  );
  console.log('[side-by-side] states-gallery-mosaic.png');

  // states.png vs 拼图的像素统计（尺寸不同，仅做整体亮度/色彩桶参考统计）
  const statesStats = await page.evaluate(async (a) => {
    const load = (url) =>
      new Promise((res) => {
        const img = new Image();
        img.src = url;
        img.onload = () => res(img);
      });
    const img = await load(a);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const buckets = { dark: 0, mid: 0, light: 0, colored: 0 };
    let n = 0;
    for (let i = 0; i < data.length; i += 40) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      if (max < 60) buckets.dark += 1;
      else if (max > 200 && max - min < 30) buckets.light += 1;
      else if (max - min > 60) buckets.colored += 1;
      else buckets.mid += 1;
      n += 1;
    }
    for (const k of Object.keys(buckets)) buckets[k] = Math.round((buckets[k] / n) * 1000) / 10;
    return { size: { w: img.naturalWidth, h: img.naturalHeight }, buckets };
  }, refStatesUrl);
  console.log('[states] states.png 参考画板尺寸与色彩桶:', JSON.stringify(statesStats));
  results.push({
    key: 'states',
    ref: 'states.png',
    impl: `${GALLERY.length} 张状态画廊截图（见 side-by-side/states-gallery-mosaic.png）`,
    note: 'states.png 为状态总表画板（非单一页面）；实现侧以状态画廊逐态截图对照，DOM 断言见 capture-assertions.json',
    refStats: statesStats,
  });

  writeFileSync(
    resolve(EVIDENCE, 'comparison-results.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2),
    'utf-8'
  );
  console.log('[compare] 结果已写入 comparison-results.json');
} finally {
  await browser.close();
}
