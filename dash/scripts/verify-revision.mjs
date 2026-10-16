import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const evidenceDir = path.resolve(rootDir, 'docs/reference/handoffs/DASH-HALL-DEVICE-REVISION-001/20261013-151800/evidence');
const devicesFile = path.resolve(rootDir, 'server/data/demo-devices.json');
const originalDevices = fs.readFileSync(devicesFile, 'utf-8');

fs.mkdirSync(evidenceDir, { recursive: true });

async function run() {
  console.log('Launching Chrome from:', chromePath);
  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });

    // 1. F-02: space=real -> 真实数据未接入
    console.log('[F-02] Navigating to http://localhost:5173/?perspective=device&space=real ...');
    await page.goto('http://localhost:5173/?perspective=device&space=real', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 600));

    const realText = await page.evaluate(() => document.body.innerText);
    const hasRealNotConnected = realText.includes('真实数据未接入');
    const hasLockIcon = realText.includes('🔒');
    console.log('[F-02] has "真实数据未接入":', hasRealNotConnected, 'has lock icon:', hasLockIcon);
    if (!hasRealNotConnected) {
      throw new Error('F-02 assertion failed: "真实数据未接入" not found in page');
    }

    const f02Path = path.join(evidenceDir, 'f02-after-space-real.png');
    await page.screenshot({ path: f02Path });
    console.log('[F-02] Saved screenshot to:', f02Path);

    // 2. F-03: normal data -> 324 次, 8.5 分钟
    console.log('[F-03 Normal] Navigating to http://localhost:5173/?perspective=device ...');
    await page.goto('http://localhost:5173/?perspective=device', { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 600));

    const normalText = await page.evaluate(() => document.body.innerText);
    const has324 = normalText.includes('324');
    const has85 = normalText.includes('8.5');
    console.log('[F-03 Normal] has 324:', has324, 'has 8.5:', has85);
    if (!has324 || !has85) {
      throw new Error('F-03 normal assertion failed: expected 324 and 8.5 in page');
    }

    const f03NormalPath = path.join(evidenceDir, 'f03-after-normal.png');
    await page.screenshot({ path: f03NormalPath });
    console.log('[F-03 Normal] Saved screenshot to:', f03NormalPath);

    // 3. F-03: empty data -> 0 次, null/— 分钟
    console.log('[F-03 Empty] Temporarily writing [] to demo-devices.json ...');
    fs.writeFileSync(devicesFile, '[]', 'utf-8');

    try {
      console.log('[F-03 Empty] Navigating to http://localhost:5173/?perspective=device ...');
      await page.goto('http://localhost:5173/?perspective=device', { waitUntil: 'networkidle0' });
      await new Promise((r) => setTimeout(r, 600));

      const emptyText = await page.evaluate(() => document.body.innerText);
      const emptyNo324 = !emptyText.includes('324');
      const emptyNo85 = !emptyText.includes('8.5');
      const emptyHas0 = emptyText.includes('0 次') || emptyText.includes('0');
      console.log('[F-03 Empty] no 324:', emptyNo324, 'no 8.5:', emptyNo85, 'has 0/0次:', emptyHas0);

      if (!emptyNo324 || !emptyNo85) {
        throw new Error('F-03 empty assertion failed: stale 324 or 8.5 still found in page');
      }

      const f03EmptyPath = path.join(evidenceDir, 'f03-after-empty.png');
      await page.screenshot({ path: f03EmptyPath });
      console.log('[F-03 Empty] Saved screenshot to:', f03EmptyPath);
    } finally {
      fs.writeFileSync(devicesFile, originalDevices, 'utf-8');
      console.log('[F-03] Restored original demo-devices.json successfully');
    }

    console.log('\nAll browser verification tests completed successfully!');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  fs.writeFileSync(devicesFile, originalDevices, 'utf-8');
  console.error('Browser verification error:', err);
  process.exit(1);
});
