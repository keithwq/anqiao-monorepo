// DASH-NURSE-PHASE1-AUDIT-001 截图像素统计核验
// 独立审计会话 (20261013-160101-glm-5.3-high-independent-audit) 编写。
// 执行模型无图像输入能力，改以无头 Chrome 逐像素采样核验截图内容（非空白、尺寸、亮度分布、色彩多样性）。
// PNG 以 base64 data URL 注入，避免 file:// 跨源污染 canvas。
import puppeteer from 'puppeteer-core';
import { writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const shotDir = resolve(__dirname, '../screenshots');
const rawDir = resolve(__dirname, '../raw');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
  defaultViewport: { width: 800, height: 600 },
});
const page = await browser.newPage();
await page.setContent('<!doctype html><html><body></body></html>', { waitUntil: 'domcontentloaded' });

const stats = [];
for (const file of readdirSync(shotDir).filter((f) => f.endsWith('.png')).sort()) {
  const filePath = resolve(shotDir, file);
  const buf = readFileSync(filePath);
  const dataUrl = `data:image/png;base64,${buf.toString('base64')}`;
  const stat = await page.evaluate(async (url) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h).data;
    let sum = 0;
    const colorSet = new Set();
    const stride = 4 * 97;
    let samples = 0;
    for (let i = 0; i + 3 < data.length; i += stride) {
      sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
      colorSet.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`);
      samples++;
    }
    return {
      width: w,
      height: h,
      meanBrightness: Number((sum / samples).toFixed(1)),
      distinctColorBuckets: colorSet.size,
      pixels: w * h,
    };
  }, dataUrl);
  stats.push({ file, sha256: createHash('sha256').update(buf).digest('hex'), ...stat });
}
await browser.close();

const allOk = stats.every((s) => s.width === 1920 && s.height === 1080 && s.distinctColorBuckets > 20);
const uniqueHashes = new Set(stats.map((s) => s.sha256)).size;

writeFileSync(
  resolve(rawDir, 'screenshot-pixel-stats.json'),
  JSON.stringify({
    probe: 'screenshot-pixel-verification',
    auditSession: '20261013-160101-glm-5.3-high-independent-audit',
    executedAt: new Date().toISOString(),
    note: '执行模型无图像输入能力，以无头 Chrome canvas 采样替代目视：验证尺寸、非空白（色彩桶>20）、唯一哈希计数',
    allScreenshots1920x1080: stats.every((s) => s.width === 1920 && s.height === 1080),
    uniqueHashCount: uniqueHashes,
    totalScreenshots: stats.length,
    allOk,
    stats,
  }, null, 2)
);
console.log(`Screenshots: ${stats.length} files, unique=${uniqueHashes}, all1920x1080=${stats.every((s) => s.width === 1920 && s.height === 1080)}`);
for (const s of stats) {
  console.log(`${s.file}: ${s.width}x${s.height} brightness=${s.meanBrightness} colorBuckets=${s.distinctColorBuckets} sha256=${s.sha256.slice(0, 12)}`);
}
