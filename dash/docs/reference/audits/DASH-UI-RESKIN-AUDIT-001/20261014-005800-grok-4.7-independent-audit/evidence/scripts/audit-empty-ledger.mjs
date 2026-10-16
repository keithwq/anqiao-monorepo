/**
 * F-01 empty-ledger counterexample.
 * Replaces demo-beds.json with [] for one browser observation, then restores
 * the original bytes and verifies SHA-256. Aborts without leaving the mutation
 * if the pre-hash cannot be read.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const bedsPath = resolve('server/data/demo-beds.json');
const shotPath = resolve(process.argv[2]);
const outPath = resolve(process.argv[3]);
const base = process.env.AUDIT_WEB_BASE || 'http://127.0.0.1:5191';
const chrome = process.env.AUDIT_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function sha(buf) {
  return createHash('sha256').update(buf).digest('hex').toUpperCase();
}

const original = readFileSync(bedsPath);
const before = sha(original);
let restored = false;
let after = null;
let pageText = '';
let selected = null;
let error = null;

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

try {
  writeFileSync(bedsPath, '[]\n');
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080 });
  await page.goto(`${base}/?board=nurse`, { waitUntil: 'networkidle0', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 400));
  pageText = await page.evaluate(() => document.body.innerText);
  selected = await page.evaluate(() => document.querySelectorAll('.bed-row.is-selected').length);
  await page.screenshot({ path: shotPath });
} catch (err) {
  error = err instanceof Error ? err.message : String(err);
} finally {
  await browser.close().catch(() => {});
  writeFileSync(bedsPath, original);
  restored = true;
  after = sha(readFileSync(bedsPath));
}

const result = {
  generatedAt: new Date().toISOString(),
  bedsPath: 'server/data/demo-beds.json',
  sha256Before: before,
  sha256After: after,
  byteRestored: before === after,
  restored,
  emptyCopyShown: pageText.includes('暂无床位数据'),
  searchCopyAbsent: !pageText.includes('无匹配的床位记录'),
  selectedRows: selected,
  error,
  textHead: pageText.replace(/\s+/g, ' ').slice(0, 300),
};
writeFileSync(outPath, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify({
  byteRestored: result.byteRestored,
  emptyCopyShown: result.emptyCopyShown,
  selectedRows: result.selectedRows,
  error: result.error,
}));
if (!result.byteRestored || !result.emptyCopyShown || result.selectedRows !== 0) process.exitCode = 1;
