// DASH-MERGED-POSTDELIVERY-AUDIT-001 / 20261015-075045 — supplementary adversarial checks
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(__dirname, '../../../../../../../');
const OUT = path.resolve(__dirname, '../raw/supplementary-probe.json');
const results = [];
function record(name, pass, detail) {
  results.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${detail ?? ''}`);
}
const startedAt = new Date().toISOString();

// 1) No KPI sparkline / delta / forecast in device page KPI row (device-trends §一: 不启用 KPI 卡迷你趋势线/环比)
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080 });
await page.goto('http://127.0.0.1:5188/?perspective=device&space=demo', { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 600));
const kpi = await page.evaluate(() => {
  const kpiRow = document.querySelector('.kpi-row');
  if (!kpiRow) return null;
  const svgCount = kpiRow.querySelectorAll('svg').length;
  const text = kpiRow.innerText;
  const hasSpark = svgCount;
  return { svgCount, hasSpark, text };
});
record('SUP-1: KPI cards have no sparkline/trend SVGs (device-trends: no KPI mini-trend)',
  kpi !== null && kpi.svgCount === 0, `svgInKpi=${kpi?.svgCount}`);
record('SUP-2: KPI cards carry no 环比/预测 tokens', kpi !== null && !/环比|预测/.test(kpi.text), kpi?.text.slice(0, 120));
await browser.close();

// 2) Small-fleet (2 devices) still returns numeric onlineRate — device metrics exempt from 5-person small-sample
const { aggregateDeviceMetrics } = await import(pathToFileURL(path.join(WORKSPACE, 'server/routes/device-perspective.mjs')).href);
const now = Date.now();
const twoDevices = [
  { id: 'A1', name: 'a1', deviceStatus: 'sampling', isDemo: true, simId: 'SIM-DEMO-X1', lastHeartbeat: new Date(now - 60000).toISOString(), lastObservationAt: new Date(now - 120000).toISOString() },
  { id: 'A2', name: 'a2', deviceStatus: 'sampling', isDemo: true, simId: 'SIM-DEMO-X2', lastHeartbeat: new Date(now - 60000).toISOString(), lastObservationAt: new Date(now - 120000).toISOString() },
];
const small = aggregateDeviceMetrics(twoDevices, [], { space: 'demo', now });
record('SUP-3: 2-device fleet onlineRate numeric (no small-sample), trend D-0 matches runtime',
  small.runtime.onlineRate === 1 && small.runtime.onlineRateFormatted === '100.0%' &&
  small.trend.points[6].onlineRate === 1 && !JSON.stringify(small).includes('人数不足'),
  `rate=${small.runtime.onlineRateFormatted}`);

// 3) No chart library dependency in package.json
const pkg = JSON.parse(fs.readFileSync(path.join(WORKSPACE, 'package.json'), 'utf8'));
const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
const chartLibs = ['chart.js', 'echarts', 'd3', 'recharts', 'highcharts', 'apexcharts', 'plotly', '@antv'];
const found = chartLibs.filter((l) => allDeps[l]);
record('SUP-4: no chart library dependency (SVG hand-drawn)', found.length === 0, found.join(',') || 'none');

// 4) forbidden contract fields absent from whole demo device-perspective payload (fresh fetch)
const res = await fetch('http://127.0.0.1:3188/api/device-perspective?demo=true');
const body = await res.text();
const forbidden = ['B-101', 'R-101', 'W-01', 'residentId', 'bedId', 'wardId', 'profileId', 'displayName', 'simId'];
const leaked = forbidden.filter((t) => body.includes(t));
record('SUP-5: demo payload has no individual identifiers/bed-ids (fresh fetch)', leaked.length === 0, leaked.join(',') || 'no-leak');

fs.writeFileSync(OUT, JSON.stringify({ kind: 'independent-supplementary-probe', audit: 'DASH-MERGED-POSTDELIVERY-AUDIT-001', runId: '20261015-075045', startedAt, endedAt: new Date().toISOString(), results }, null, 2));
const failed = results.filter((r) => !r.pass);
console.log(`\nSUMMARY: ${results.length} checks, ${failed.length} failed`);
process.exitCode = failed.length === 0 ? 0 : 1;
