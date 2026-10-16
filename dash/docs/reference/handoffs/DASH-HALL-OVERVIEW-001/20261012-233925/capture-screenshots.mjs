import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = process.cwd();
const outputDir = __dirname;

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function main() {
  console.log('Starting Vite preview server...');
  const server = await preview({
    root,
    preview: {
      port: 4173,
      strictPort: true,
    },
  });

  const url = 'http://localhost:4173';
  console.log(`Preview server running at ${url}`);

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();

    // 1. 1920x1080 Demo
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: 'networkidle0' });
    await page.screenshot({ path: resolve(outputDir, 'hall-overview-1920x1080-demo.png') });
    console.log('Captured: 1920x1080 Demo');

    // 2. 1280x720 Demo
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: 'networkidle0' });
    await page.screenshot({ path: resolve(outputDir, 'hall-overview-1280x720-demo.png') });
    console.log('Captured: 1280x720 Demo');

    // Reset to 1920x1080 for state tests
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });

    // 3. Switch to Real (not-connected)
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.toggle-btn'));
      const realBtn = btns.find((b) => b.textContent && b.textContent.includes('真实数据'));
      if (realBtn) realBtn.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: resolve(outputDir, 'hall-overview-1920x1080-real-not-connected.png') });
    console.log('Captured: Real Not-Connected');

    // Switch back to Demo
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.toggle-btn'));
      const demoBtn = btns.find((b) => b.textContent && b.textContent.includes('演示数据'));
      if (demoBtn) demoBtn.click();
    });
    await new Promise((r) => setTimeout(r, 400));

    // 4. Empty State (0 beds)
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.test-btn'));
      const btn = btns.find((b) => b.textContent && b.textContent.includes('零床位空态'));
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: resolve(outputDir, 'hall-overview-1920x1080-empty.png') });
    console.log('Captured: Empty State');

    // 5. Expired State
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.test-btn'));
      const btn = btns.find((b) => b.textContent && b.textContent.includes('过期快照'));
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: resolve(outputDir, 'hall-overview-1920x1080-expired.png') });
    console.log('Captured: Expired State');

    // 6. Invalid Data State
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.test-btn'));
      const btn = btns.find((b) => b.textContent && b.textContent.includes('校验失败'));
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: resolve(outputDir, 'hall-overview-1920x1080-invalid-data.png') });
    console.log('Captured: Invalid Data State');

    // 7. Error State
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.test-btn'));
      const btn = btns.find((b) => b.textContent && b.textContent.includes('网络错误'));
      if (btn) btn.click();
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: resolve(outputDir, 'hall-overview-1920x1080-error.png') });
    console.log('Captured: Error State');

  } finally {
    await browser.close();
    server.httpServer.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
