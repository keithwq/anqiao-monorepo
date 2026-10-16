/**
 * F-03 browser counterexample: rewrite the observation response so temperature,
 * heart rate, blood oxygen are 0 and blood pressure is "0/0". Page must render
 * 0.0°C and must not collapse the zero temperature to "-".
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const base = process.env.AUDIT_WEB_BASE || 'http://127.0.0.1:5191';
const chrome = process.env.AUDIT_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const shot = resolve(process.argv[2]);
const out = resolve(process.argv[3]);

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
await page.setRequestInterception(true);
page.on('request', async (req) => {
  if (!req.url().includes('/observations')) {
    await req.continue();
    return;
  }
  const upstream = await fetch(req.url());
  const data = await upstream.json();
  data.temperature = 0;
  data.heartRate = 0;
  data.bloodOxygen = 0;
  data.bloodPressure = '0/0';
  await req.respond({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(data),
  });
});
await page.goto(`${base}/?board=nurse&bed=201`, { waitUntil: 'networkidle0', timeout: 30000 });
const text = await page.evaluate(() => document.body.innerText);
await page.screenshot({ path: shot });
await browser.close();

const result = {
  generatedAt: new Date().toISOString(),
  temperatureZeroShown: /0\.0\s*°C/.test(text),
  temperatureCollapsed: /体温[\s\S]{0,40}-\s*°C/.test(text),
  heartRateZero: /0\s*bpm|心率[\s\S]{0,20}\b0\b/.test(text),
  textHead: text.replace(/\s+/g, ' ').slice(0, 500),
};
result.pass = result.temperatureZeroShown && !result.temperatureCollapsed;
writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
console.log(JSON.stringify({
  pass: result.pass,
  temperatureZeroShown: result.temperatureZeroShown,
  temperatureCollapsed: result.temperatureCollapsed,
}));
if (!result.pass) process.exitCode = 1;
