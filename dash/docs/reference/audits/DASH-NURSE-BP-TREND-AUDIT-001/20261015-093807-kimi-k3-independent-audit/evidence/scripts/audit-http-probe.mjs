// DASH-NURSE-BP-TREND-AUDIT-001 / 20261015-093807-kimi-k3-independent-audit
// Independent HTTP contract probe against an IN-PROCESS instance of
// server/hall-api.mjs (enableDemoScenarios). Written by the audit session from
// the frozen spec docs/spec/nurse-bp-trend.md v1.0 — not derived from the
// implementation's verification script.
// Run from repo root: node <this-file>
import { writeFileSync } from 'node:fs';
import { createHallApiServer } from '../../../../../../../../server/hall-api.mjs';

const OUT = new URL('../raw/http-probe.json', import.meta.url);
const checks = [];
const add = (id, pass, detail) => checks.push({ id, pass: Boolean(pass), detail });

const server = createHallApiServer({ enableDemoScenarios: true });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

async function get(path) {
  const res = await fetch(base + path);
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  return { status: res.status, body };
}
const parseBp = (raw) => {
  if (typeof raw !== 'string') return null;
  const parts = raw.trim().split('/');
  if (parts.length !== 2) return null;
  const s = parts[0].trim(); const d = parts[1].trim();
  if (!/^\d+$/.test(s) || !/^\d+$/.test(d)) return null;
  return { systolic: Number.parseInt(s, 10), diastolic: Number.parseInt(d, 10) };
};

// H1: 6h/24h/72h → 12/48/144 points, server-descending order, BP全部可解析
const rangeResults = {};
for (const [range, expected] of [['6h', 12], ['24h', 48], ['72h', 144]]) {
  const r = await get(`/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=${range}`);
  const pts = r.body?.points ?? [];
  const desc = pts.every((p, i) => i === 0 || Date.parse(p[i - 1].observationTime) > Date.parse(p.observationTime));
  const parsed = pts.map((p) => parseBp(p.bloodPressure));
  const allParsed = parsed.every((x) => x !== null);
  const sysVals = parsed.filter(Boolean).map((x) => x.systolic);
  rangeResults[range] = {
    status: r.status, count: pts.length, desc, allParsed,
    sysMin: Math.min(...sysVals), sysMax: Math.max(...sysVals),
    ttlMs: Date.parse(r.body.validUntil) - Date.parse(r.body.generatedAt),
    isDemo: r.body.isDemo, bound: r.body.bound,
  };
  add(`HTTP-BP2-${range}-count`, r.status === 200 && pts.length === expected && desc, rangeResults[range]);
  add(`HTTP-BP1-${range}-all-parse`, allParsed && rangeResults[range].sysMin < rangeResults[range].sysMax,
    `${rangeResults[range].sysMin}~${rangeResults[range].sysMax}`);
  add(`HTTP-HIST-${range}-ttl`, rangeResults[range].ttlMs === 300000 && r.body.isDemo === true && r.body.bound === true,
    `ttlMs=${rangeResults[range].ttlMs}`);
}

// H2: 缺省 range = 24h
const def = await get('/api/nurse/patient/DEMO-P001/observation-history?space=demo');
add('HTTP-HIST-default-range', def.status === 200 && def.body.range === '24h' && def.body.points.length === 48,
  { status: def.status, range: def.body.range, count: def.body.points?.length });

// H3: 未绑定（DEMO-P002）
const unbound = await get('/api/nurse/patient/DEMO-P002/observation-history?space=demo&range=24h');
add('HTTP-BP5-unbound', unbound.status === 200 && unbound.body.bound === false && unbound.body.points.length === 0 &&
  typeof unbound.body.message === 'string' && unbound.body.message.includes('暂未绑定'),
  { status: unbound.status, bound: unbound.body.bound, count: unbound.body.points?.length, message: unbound.body.message });

// H4: 有绑定但 72h 内无采样（DEMO-P003）
const nosample = await get('/api/nurse/patient/DEMO-P003/observation-history?space=demo&range=72h');
add('HTTP-BP5-no-samples', nosample.status === 200 && nosample.body.bound === true && nosample.body.points.length === 0,
  { status: nosample.status, bound: nosample.body.bound, count: nosample.body.points?.length });

// H5: 非法 range → 400 INVALID_REQUEST；未知对象 → 404
const badRange = await get('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=1h');
add('HTTP-HIST-invalid-range-400', badRange.status === 400 && badRange.body.code === 'INVALID_REQUEST',
  { status: badRange.status, code: badRange.body.code });
const noPatient = await get('/api/nurse/patient/DEMO-P999/observation-history?space=demo&range=24h');
add('HTTP-HIST-unknown-patient-404', noPatient.status === 404 && noPatient.body.code === 'PATIENT_NOT_FOUND',
  { status: noPatient.status, code: noPatient.body.code });

// H6: scenario=error → 503 SERVICE_UNAVAILABLE 且无 points
const err = await get('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h&scenario=error');
add('HTTP-BP5-error-503', err.status === 503 && err.body.code === 'SERVICE_UNAVAILABLE' && !('points' in err.body),
  { status: err.status, code: err.body.code, hasPoints: 'points' in err.body });

// H7: space=real → 503 REAL_SOURCE_NOT_CONNECTED 且不泄演示值
const real = await get('/api/nurse/patient/DEMO-P001/observation-history?space=real&range=24h');
const realLeak = JSON.stringify(real.body).includes('bloodPressure') && Array.isArray(real.body.points);
add('HTTP-BP5-real-503-isolation', real.status === 503 && real.body.code === 'REAL_SOURCE_NOT_CONNECTED' && !('points' in real.body) && !realLeak,
  { status: real.status, code: real.body.code });

// H8: P004 回归锚点（24h 48 点、心率全部异常模型、血压全部可解析）
const p4 = await get('/api/nurse/patient/DEMO-P004/observation-history?space=demo&range=24h');
const p4pts = p4.body.points ?? [];
const p4hrAbn = p4pts.filter((p) => typeof p.heartRate === 'number' && (p.heartRate < 60 || p.heartRate > 100)).length;
const p4bpParsed = p4pts.filter((p) => parseBp(p.bloodPressure) !== null).length;
add('HTTP-REG-P004', p4.status === 200 && p4pts.length === 48 && p4hrAbn === 48 && p4bpParsed === 48,
  { status: p4.status, count: p4pts.length, hrAbnormal: p4hrAbn, bpParsed: p4bpParsed });

// H9: 大厅回归抽查——接口仍在（HIST/TREND 回归上下文之外的防护性确认）
const hallOps = await get('/api/dash/hall-overview?space=demo');
const hallReal = await get('/api/dash/hall-overview?space=real');
add('HTTP-REG-HALL-ops-demo', hallOps.status === 200 && hallOps.body?.space === 'demo', { status: hallOps.status });
add('HTTP-REG-HALL-real-503', hallReal.status === 503, { status: hallReal.status, code: hallReal.body?.code });

const result = {
  kind: 'independent-http-probe',
  audit: 'DASH-NURSE-BP-TREND-AUDIT-001',
  runId: '20261015-093807-kimi-k3-independent-audit',
  baseUrl: base,
  ranAt: new Date().toISOString(),
  total: checks.length,
  passed: checks.filter((c) => c.pass).length,
  failed: checks.filter((c) => !c.pass).map((c) => c.id),
  checks,
};
writeFileSync(OUT, JSON.stringify(result, null, 2), 'utf8');
await new Promise((r) => server.close(r));
console.log(JSON.stringify(result, null, 2));
if (result.failed.length > 0) process.exitCode = 1;
