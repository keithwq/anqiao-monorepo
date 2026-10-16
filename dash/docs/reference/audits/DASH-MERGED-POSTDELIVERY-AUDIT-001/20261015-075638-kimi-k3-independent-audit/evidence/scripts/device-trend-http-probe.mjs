/**
 * DASH-MERGED-POSTDELIVERY-AUDIT-001 / 20261015-075638-kimi-k3-independent-audit
 * Independent DEVICE-TREND probe (DASH-HALL-DEVICE-TREND-001~004).
 *
 * Written from scratch by the independent audit session against the frozen
 * SPEC (device-trends.md v1.0 / DT1~DT5) and the current server source.
 * Expected values are recomputed here from the contract formula + the demo
 * ledger, NOT copied from implementation tests or reports.
 *
 * Run: node <this-file>   (from repo root)
 */
import { createHallApiServer } from '../../../../../../../server/hall-api.mjs';
import {
  aggregateDeviceMetrics,
  buildDeviceTrend,
  loadDemoAlerts,
  loadDemoDevices,
} from '../../../../../../../server/routes/device-perspective.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '../raw/device-trend-http-probe.json');

const results = [];
const startedAt = new Date().toISOString();

function record(name, pass, detail) {
  results.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${detail ?? ''}`);
}

const FIXED_NOW = Date.parse('2026-10-15T04:00:00.000Z');

// ---- Independent recomputation of the contract formula (DT2/DT3) ----
const devices = loadDemoDevices(FIXED_NOW);
const expectedStatuses = ['pending_install', 'installed_unverified', 'verified', 'sampling', 'suspended'];
const expectedSet = devices.filter((d) => expectedStatuses.includes(d.deviceStatus));
const samplingSet = devices.filter((d) => d.deviceStatus === 'sampling');
const expectedCount = expectedSet.length;
const liveOnline = expectedSet.filter((d) => {
  if (!d.lastHeartbeat) return false;
  return FIXED_NOW - new Date(d.lastHeartbeat).getTime() <= 5 * 60 * 1000;
}).length;
const todaySamplingTotal = samplingSet.length * 36;

const t = buildDeviceTrend(devices, FIXED_NOW);
const shDay = (ms) => new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
const dayMs = 24 * 60 * 60 * 1000;

record('DT1: window=7d with exactly 7 ascending Asia/Shanghai dates ending at D-0',
  t.window === '7d' &&
  t.points.length === 7 &&
  t.points.every((p, i) => /^\d{4}-\d{2}-\d{2}$/.test(p.date)) &&
  t.points.every((p, i) => i === 0 || p.date > t.points[i - 1].date) &&
  t.points[6].date === shDay(FIXED_NOW) &&
  t.points.map((p) => p.date).join(',') === [6, 5, 4, 3, 2, 1, 0].map((k) => shDay(FIXED_NOW - k * dayMs)).join(','),
  t.points.map((p) => p.date).join(', '));

record('DT2: D-0 onlineRate equals live recomputation (online/expected, heartbeat<=5min)',
  t.points[6].onlineRate === liveOnline / expectedCount,
  `point=${t.points[6].onlineRate} live=${liveOnline}/${expectedCount}`);

record('DT2: all onlineRate values are number|null within [0,1]',
  t.points.every((p) => p.onlineRate === null || (typeof p.onlineRate === 'number' && p.onlineRate >= 0 && p.onlineRate <= 1)),
  JSON.stringify(t.points.map((p) => p.onlineRate)));

record('DT3: D-0 samplingCount equals today sampling total (sampling devices * 36), not device count',
  t.points[6].samplingCount === todaySamplingTotal &&
  t.points[6].samplingCount !== samplingSet.length,
  `point=${t.points[6].samplingCount} today=${todaySamplingTotal} devices=${samplingSet.length}`);

record('DT3/DT4: no-sample day exists and equals 0 (not null, not heartbeat count)',
  t.points.some((p) => p.samplingCount === 0),
  JSON.stringify(t.points.map((p) => p.samplingCount)));

record('DT3: all samplingCount are non-negative integers or null',
  t.points.every((p) => p.samplingCount === null || (Number.isInteger(p.samplingCount) && p.samplingCount >= 0)),
  '');

record('Validity: snapshot and trend both carry 300s validUntil-generatedAt',
  new Date(t.validUntil).getTime() - new Date(t.generatedAt).getTime() === 300000,
  `${t.generatedAt} -> ${t.validUntil}`);

// DT4: empty device set => whole series has no valid points
const emptyT = buildDeviceTrend([], FIXED_NOW);
record('DT4: empty set -> all points onlineRate/samplingCount null',
  emptyT.points.length === 7 && emptyT.points.every((p) => p.onlineRate === null && p.samplingCount === null),
  '');

// DT4: device metrics must not trigger person small-sample protection (2 devices => real rate)
const smallFleet = [
  { id: 'AUDIT-T1', name: 'audit-1', deviceStatus: 'sampling', isDemo: true, simId: 'SIM-DEMO-AT1', lastHeartbeat: new Date(FIXED_NOW - 60 * 1000).toISOString(), lastObservationAt: new Date(FIXED_NOW - 3 * 60 * 1000).toISOString() },
  { id: 'AUDIT-T2', name: 'audit-2', deviceStatus: 'pending_install', isDemo: true, simId: 'SIM-DEMO-AT2', lastHeartbeat: null, lastObservationAt: null },
];
const small = aggregateDeviceMetrics(smallFleet, [], { space: 'demo', now: FIXED_NOW });
record('DT4: 2-device fleet returns numeric rate 50.0% (no person small-sample masking)',
  small.runtime.onlineRate === 0.5 && small.runtime.onlineRateFormatted === '50.0%' && !JSON.stringify(small).includes('人数不足'),
  `${small.runtime.onlineRateFormatted}`);

// DT5 isolation: real aggregation must not carry trend
const realAgg = aggregateDeviceMetrics(devices, loadDemoAlerts(), { space: 'real', now: FIXED_NOW });
record('DT5: real-space aggregation carries no trend field',
  !('trend' in realAgg),
  Object.keys(realAgg).join(','));

// ---- HTTP-level probes against the real server ----
function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}
function close(server) {
  // NOTE: on Windows, graceful server.close() with undici keep-alive
  // sockets can hit a libuv UV_HANDLE_CLOSING assertion at process teardown.
  // This probe writes its evidence first and then exits explicitly
  // (process.exit), so teardown crashes are avoided; the OS reclaims the
  // ephemeral listener ports. Evidence content is unaffected.
  return new Promise((resolve) => setTimeout(resolve, 50));
}

const api = createHallApiServer({ enableDemoScenarios: true });
const port = await listen(api);
const base = `http://127.0.0.1:${port}`;

const normRes = await fetch(`${base}/api/device-perspective?demo=true`);
const norm = await normRes.json();
record('HTTP: standard demo snapshot 200, schemaVersion=hall-device/1, trend 7d/7pts',
  normRes.status === 200 && norm.schemaVersion === 'hall-device/1' && norm.trend?.window === '7d' && norm.trend.points.length === 7,
  `status=${normRes.status} pts=${norm.trend?.points?.length}`);
record('HTTP: trend D-0 consistent with snapshot runtime onlineRate and todaySamplingCount',
  norm.trend.points[6].onlineRate === norm.runtime.onlineRate &&
  norm.trend.points[6].samplingCount === norm.quality.todaySamplingCount,
  `rate=${norm.trend.points[6].onlineRate} count=${norm.trend.points[6].samplingCount}`);
record('HTTP: snapshot validity 300s',
  new Date(norm.validUntil).getTime() - new Date(norm.generatedAt).getTime() === 300000, '');

const leakTokens = ['residentId', 'bedId', 'wardId', 'simId', 'profileId', 'displayName', '姓名', '床号', '金额', '费用', 'B-101', 'R-101', 'W-01', 'R-102', 'B-102'];
const bodyText = JSON.stringify(norm);
const leaked = leakTokens.filter((tok) => bodyText.includes(tok));
record('HTTP: demo snapshot+trend leak-free (no resident/bed/ward/sim/name/finance)',
  leaked.length === 0,
  leaked.join(',') || 'no-leak');

const emptyRes = await fetch(`${base}/api/device-perspective?demo=true&scenario=trend-empty`);
const emptySnap = await emptyRes.json();
record('HTTP: trend-empty -> 200 with all-null 7 points',
  emptyRes.status === 200 && emptySnap.trend?.points?.length === 7 && emptySnap.trend.points.every((p) => p.onlineRate === null && p.samplingCount === null),
  `status=${emptyRes.status}`);

const expRes = await fetch(`${base}/api/device-perspective?demo=true&scenario=expired`);
const exp = await expRes.json();
record('HTTP: expired snapshot 200, generatedAt/validUntil in past, trend retained 7pts',
  expRes.status === 200 &&
  new Date(exp.generatedAt).getTime() < Date.now() - 9 * 60 * 1000 &&
  new Date(exp.validUntil).getTime() < Date.now() &&
  exp.trend?.points?.length === 7,
  `gen=${exp.generatedAt} valid=${exp.validUntil} pts=${exp.trend?.points?.length}`);
record('HTTP: expired snapshot still 300s validity and trend D-0 readable',
  new Date(exp.validUntil).getTime() - new Date(exp.generatedAt).getTime() === 300000 &&
  exp.trend.points[6].samplingCount === 324,
  '');

const realRes = await fetch(`${base}/api/device-perspective?space=real`);
const real = await realRes.json();
record('HTTP: space=real -> 503 REAL_SOURCE_NOT_CONNECTED, no trend/points',
  realRes.status === 503 && real.code === 'REAL_SOURCE_NOT_CONNECTED' && !JSON.stringify(real).includes('trend') && !JSON.stringify(real).includes('points'),
  `status=${realRes.status} code=${real.code}`);

const errRes = await fetch(`${base}/api/device-perspective?demo=true&scenario=error`);
const err = await errRes.json();
record('HTTP: supply failure -> 503 SERVICE_UNAVAILABLE, no trend fallback',
  errRes.status === 503 && err.code === 'SERVICE_UNAVAILABLE' && !JSON.stringify(err).includes('trend'),
  `status=${errRes.status} code=${err.code}`);

const badRes = await fetch(`${base}/api/device-perspective?space=other`);
const bad = await badRes.json();
record('HTTP: illegal space -> 400 INVALID_REQUEST',
  badRes.status === 400 && bad.code === 'INVALID_REQUEST',
  `status=${badRes.status}`);

// Regression anchors (DASH-HALL-DEVICE-001~006 semantics must not roll back)
record('HTTP: regression coverage 90.0% / online 83.3% / sampling 324 / alerts 5-3-2',
  norm.coverage.coverageRateFormatted === '90.0%' &&
  norm.runtime.onlineRateFormatted === '83.3%' &&
  norm.quality.todaySamplingCount === 324 &&
  norm.alerts.total === 5 && norm.alerts.resolved === 3 && norm.alerts.pending === 2,
  `${norm.coverage.coverageRateFormatted} ${norm.runtime.onlineRateFormatted} ${norm.quality.todaySamplingCount}`);

const sw = await fetch(`${base}/api/switch-perspective`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ targetPerspective: 'operations', password: 'demo123' }),
});
const swData = await sw.json();
record('HTTP: perspective switch operations <- demo123 still 200 success',
  sw.status === 200 && swData.kind === 'success' && swData.targetPerspective === 'operations',
  `status=${sw.status}`);

// ADMISSION-003 old-path no-rollback (hall overview feed unchanged)
const ovDemoRes = await fetch(`${base}/api/dash/hall-overview?space=demo`);
const ovDemo = await ovDemoRes.json();
record('HTTP: hall-overview demo snapshot still 40/24/12/4',
  ovDemoRes.status === 200 && ovDemo.snapshot.beds.totalBeds === 40 && ovDemo.snapshot.beds.occupied === 24 && ovDemo.snapshot.beds.vacant === 12 && ovDemo.snapshot.beds.reserved === 4,
  JSON.stringify(ovDemo.snapshot?.beds));
const ovRealRes = await fetch(`${base}/api/dash/hall-overview?space=real`);
const ovReal = await ovRealRes.json();
record('HTTP: hall-overview space=real still 503 REAL_SOURCE_NOT_CONNECTED',
  ovRealRes.status === 503 && ovReal.code === 'REAL_SOURCE_NOT_CONNECTED',
  `status=${ovRealRes.status}`);

await close(api);

// scenario params must be rejected when demo scenarios are disabled
const api2 = createHallApiServer({ enableDemoScenarios: false });
const port2 = await listen(api2);
const base2 = `http://127.0.0.1:${port2}`;
const noScenario = await fetch(`${base2}/api/device-perspective?demo=true&scenario=expired`);
const noScenarioData = await noScenario.json();
record('HTTP: scenario param rejected when demo scenarios disabled -> 400 INVALID_REQUEST',
  noScenario.status === 400 && noScenarioData.code === 'INVALID_REQUEST',
  `status=${noScenario.status}`);
await close(api2);

fs.writeFileSync(OUT, JSON.stringify({
  kind: 'independent-device-trend-http-probe',
  audit: 'DASH-MERGED-POSTDELIVERY-AUDIT-001',
  runId: '20261015-075638-kimi-k3-independent-audit',
  startedAt,
  endedAt: new Date().toISOString(),
  results,
}, null, 2));

const failed = results.filter((r) => !r.pass);
console.log(`\nSUMMARY: ${results.length} checks, ${failed.length} failed`);
// Explicit exit so the standalone probe is not tripped by the Windows
// libuv teardown assertion; evidence JSON is already on disk.
process.exit(failed.length === 0 ? 0 : 1);
