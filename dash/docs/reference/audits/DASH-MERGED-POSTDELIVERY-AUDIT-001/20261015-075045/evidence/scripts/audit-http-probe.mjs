// DASH-MERGED-POSTDELIVERY-AUDIT-001 / 20261015-075045
// Independent HTTP probe: device trend contract (DT1~DT5), real/error/expired/empty states,
// demo/real isolation, and hall-overview rollback protection (ADMISSION-003 old-path no-rollback).
// Author: independent audit session (kimi-k3 via DeepSeek Harness). Not derived from implementation reports.
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// workspace root = scripts/evidence/<run>/<pkg>/<audits>/<reference>/<docs>/<dash-root>
const WORKSPACE = path.resolve(__dirname, '../../../../../../../');
const { createHallApiServer } = await import(pathToFileURL(path.join(WORKSPACE, 'server/hall-api.mjs')).href);
const { aggregateDeviceMetrics, buildDeviceTrend, loadDemoDevices, loadDemoAlerts } = await import(
  pathToFileURL(path.join(WORKSPACE, 'server/routes/device-perspective.mjs')).href
);
const OUT = path.resolve(__dirname, '../raw/http-probe.json');

const results = [];
const startedAt = new Date().toISOString();

function record(name, pass, detail) {
  results.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${detail ?? ''}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(`assertion failed: ${msg}`);
}

// ---- deterministic unit-level recomputation (independent of impl report claims) ----
// Load demo devices at a fixed now to recompute DT2/DT3 by the contract formula ourselves.
const FIXED_NOW = Date.parse('2026-10-15T04:00:00.000Z');
const devices = loadDemoDevices(FIXED_NOW);
const expectedSet = devices.filter((d) =>
  ['pending_install', 'installed_unverified', 'verified', 'sampling', 'suspended'].includes(d.deviceStatus)
);
const samplingSet = devices.filter((d) => d.deviceStatus === 'sampling');
const expectedCount = expectedSet.length;
const liveOnline = expectedSet.filter((d) => {
  if (!d.lastHeartbeat) return false;
  return FIXED_NOW - new Date(d.lastHeartbeat).getTime() <= 5 * 60 * 1000;
}).length;
const t = buildDeviceTrend(devices, FIXED_NOW);

record('unit: 7 ascending Asia/Shanghai dates', t.points.length === 7 && t.window === '7d' &&
  t.points.every((p, i) => /^\d{4}-\d{2}-\d{2}$/.test(p.date)) &&
  t.points.every((p, i) => i === 0 || p.date > t.points[i - 1].date), JSON.stringify(t.points.map(p => p.date)));

const dayMs = 24 * 60 * 60 * 1000;
const shDay = (ms) => new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
record('unit: D-0 equals snapshot-day, D-6..D-0', t.points[6].date === shDay(FIXED_NOW) &&
  t.points.map(p => p.date).join(',') === [6,5,4,3,2,1,0].map(k => shDay(FIXED_NOW - k * dayMs)).join(','), t.points[6].date);

const ratios = [3/4, 11/12, 5/6, 2/3, 5/6, 11/12];
const counts = ratios.map(r => Math.min(expectedCount, Math.max(0, Math.round(expectedCount * r))));
counts.push(liveOnline);
const expRates = counts.map(c => expectedCount === 0 ? null : c / expectedCount);
const factors = [0.9, 0.85, 1.05, 0, 1.0, 0.95, 1.0];
const samplingBase = samplingSet.length * 36;
const expCounts = samplingSet.length === 0 ? [null,null,null,null,null,null,null] : factors.map(f => Math.round(samplingBase * f));

record('unit: DT2 onlineRate formula (D-6..D-0)', t.points.every((p, i) => p.onlineRate === expRates[i]),
  JSON.stringify(t.points.map(p => p.onlineRate)) + ' vs ' + JSON.stringify(expRates));
record('unit: DT3 samplingCount formula', t.points.every((p, i) => p.samplingCount === expCounts[i]),
  JSON.stringify(t.points.map(p => p.samplingCount)) + ' vs ' + JSON.stringify(expCounts));
record('unit: 300s validity', new Date(t.validUntil).getTime() - new Date(t.generatedAt).getTime() === 300000, `${t.generatedAt} -> ${t.validUntil}`);

// empty device set -> all null (DT4)
const emptyT = buildDeviceTrend([], FIXED_NOW);
record('unit: empty set -> all null points', emptyT.points.every(p => p.onlineRate === null && p.samplingCount === null), '');

// real-space aggregation has no trend
const realSnap = aggregateDeviceMetrics(devices, loadDemoAlerts(), { space: 'real', now: FIXED_NOW });
record('unit: real aggregation has no trend field', !('trend' in realSnap), Object.keys(realSnap).join(','));

// ---- HTTP-level probes ----
function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}
function close(server) {
  return new Promise((resolve) => server.close(() => resolve()));
}

const api = createHallApiServer({ enableDemoScenarios: true });
const port = await listen(api);
const base = `http://127.0.0.1:${port}`;

const normRes = await fetch(`${base}/api/device-perspective?demo=true`);
const norm = await normRes.json();
record('http: normal demo snapshot 200 + trend 7d + 7 points', normRes.status === 200 && norm.trend?.window === '7d' && norm.trend.points.length === 7,
  `status=${normRes.status} window=${norm.trend?.window} points=${norm.trend?.points?.length}`);
record('http: normal demo trend D-0 onlineRate == runtime.onlineRate', norm.trend.points[6].onlineRate === norm.runtime.onlineRate,
  `${norm.trend.points[6].onlineRate} vs ${norm.runtime.onlineRate}`);

// leak check: response must not carry bed/ward/resident/name/finance tokens
const leakTokens = ['residentId','bedId','wardId','simId','profileId','displayName','姓名','床号','金额','费用','B-101','R-101','W-01'];
const bodyText = JSON.stringify(norm);
const leaked = leakTokens.filter(tok => bodyText.includes(tok));
record('http: demo snapshot+trend leak-free of individual/bed/finance fields', leaked.length === 0, leaked.join(',') || 'no-leak');

const realRes = await fetch(`${base}/api/device-perspective?space=real`);
const real = await realRes.json();
record('http: space=real -> 503 REAL_SOURCE_NOT_CONNECTED, no trend', realRes.status === 503 && real.code === 'REAL_SOURCE_NOT_CONNECTED' && !JSON.stringify(real).includes('trend') && !JSON.stringify(real).includes('points'),
  `status=${realRes.status} code=${real.code}`);

const errRes = await fetch(`${base}/api/device-perspective?demo=true&scenario=error`);
const err = await errRes.json();
record('http: supply failure -> 503 SERVICE_UNAVAILABLE, no trend fallback', errRes.status === 503 && err.code === 'SERVICE_UNAVAILABLE' && !JSON.stringify(err).includes('trend'),
  `status=${errRes.status} code=${err.code}`);

const expRes = await fetch(`${base}/api/device-perspective?demo=true&scenario=expired`);
const exp = await expRes.json();
record('http: expired snapshot 200, generatedAt past, validUntil past, trend retained 7pts',
  expRes.status === 200 && new Date(exp.generatedAt).getTime() < Date.now() - 9 * 60 * 1000 &&
  new Date(exp.validUntil).getTime() < Date.now() && exp.trend?.points?.length === 7,
  `gen=${exp.generatedAt} valid=${exp.validUntil} trendPts=${exp.trend?.points?.length}`);
record('http: expired validity still 300s',
  new Date(exp.validUntil).getTime() - new Date(exp.generatedAt).getTime() === 300000, '');

const emptyRes = await fetch(`${base}/api/device-perspective?demo=true&scenario=trend-empty`);
const emptySnap = await emptyRes.json();
record('http: trend-empty -> 200 with all-null 7 points (DT4 no-trend-data input)',
  emptyRes.status === 200 && emptySnap.trend?.points?.length === 7 && emptySnap.trend.points.every(p => p.onlineRate === null && p.samplingCount === null),
  `status=${emptyRes.status}`);

const badRes = await fetch(`${base}/api/device-perspective?space=other`);
record('http: illegal space -> 400 INVALID_REQUEST', badRes.status === 400 && (await badRes.json()).code === 'INVALID_REQUEST', `status=${badRes.status}`);

// ADMISSION-003 old-path no-rollback: hall-overview demo 40/24/12/4 and real 503 unchanged
const ovDemoRes = await fetch(`${base}/api/dash/hall-overview?space=demo`);
const ovDemo = await ovDemoRes.json();
record('http: hall-overview demo 40/24/12/4 unchanged', ovDemoRes.status === 200 &&
  ovDemo.snapshot.beds.totalBeds === 40 && ovDemo.snapshot.beds.occupied === 24 &&
  ovDemo.snapshot.beds.vacant === 12 && ovDemo.snapshot.beds.reserved === 4,
  JSON.stringify(ovDemo.snapshot?.beds));
const ovRealRes = await fetch(`${base}/api/dash/hall-overview?space=real`);
const ovReal = await ovRealRes.json();
record('http: hall-overview space=real still 503 REAL_SOURCE_NOT_CONNECTED', ovRealRes.status === 503 && ovReal.code === 'REAL_SOURCE_NOT_CONNECTED', `status=${ovRealRes.status}`);

await close(api);

// Without --demo-scenarios the scenario params must be rejected (existing route error semantics preserved)
const api2 = createHallApiServer({ enableDemoScenarios: false });
const port2 = await listen(api2);
const base2 = `http://127.0.0.1:${port2}`;
const noScenario = await fetch(`${base2}/api/device-perspective?demo=true&scenario=expired`);
record('http: scenario param rejected when demo scenarios disabled -> 400 INVALID_REQUEST',
  noScenario.status === 400 && (await noScenario.json()).code === 'INVALID_REQUEST', `status=${noScenario.status}`);
await close(api2);

fs.writeFileSync(OUT, JSON.stringify({ kind: 'independent-http-probe', audit: 'DASH-MERGED-POSTDELIVERY-AUDIT-001', runId: '20261015-075045', startedAt, endedAt: new Date().toISOString(), results }, null, 2));
const failed = results.filter(r => !r.pass);
console.log(`\nSUMMARY: ${results.length} checks, ${failed.length} failed`);
// Natural exit (avoid process.exit while server handles are closing on Windows/libuv)
await new Promise((r) => setTimeout(r, 250));
process.exitCode = failed.length === 0 ? 0 : 1;
