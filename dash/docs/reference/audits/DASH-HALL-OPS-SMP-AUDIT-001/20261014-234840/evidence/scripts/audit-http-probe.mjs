/**
 * DASH-HALL-OPS-SMP-AUDIT-001 independent HTTP probe.
 * Written in this audit session. Does not import or execute implementation handoff scripts.
 * Requires the audit-started hall API with --demo-scenarios.
 */
import { writeFileSync } from 'node:fs';

const BASE = process.env.AUDIT_API_BASE || 'http://127.0.0.1:3188';
const OUT = process.env.AUDIT_HTTP_OUT;

const checks = [];
function rec(id, ok, detail) {
  checks.push({ id, ok, detail });
}

async function get(path) {
  const url = `${BASE}${path}`;
  const res = await fetch(url, { cache: 'no-store' });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { url, status: res.status, text, json };
}

function shanghaiDay(ms) {
  const d = new Date(ms + 8 * 60 * 60 * 1000);
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${m}-${day}`;
}

function walkKeys(value, path, hits) {
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) {
    value.forEach((item, i) => walkKeys(item, `${path}[${i}]`, hits));
    return;
  }
  for (const [key, child] of Object.entries(value)) {
    hits.push({ path: path ? `${path}.${key}` : key, key });
    walkKeys(child, path ? `${path}.${key}` : key, hits);
  }
}

const FORBIDDEN = [
  { category: 'personal-id', re: /^(name|patientName|elderName|residentName|idCard|idNumber|identityNo|bedNo|bedNumber|roomNo|roomNumber|姓名|身份证|床号|房间号)$/i },
  { category: 'vitals', re: /^(heartRate|spo2|bloodOxygen|temperature|bodyTemp|hr|rr|respiration|血压|心率|血氧|体温)$/i },
  { category: 'risk-rank', re: /^(riskScore|riskRank|abnormalList|topRisk|风险评分|异常列表)$/i },
  { category: 'staff', re: /^(staffName|nurseName|operator|onDuty|dutyRoster|当班|操作人)$/i },
  { category: 'finance', re: /^(fee|charge|arrears|revenue|amountDue|收费|欠款|营收)$/i },
  { category: 'internal', re: /^(mysql|sql|query|internalId|endpoint|apiUrl|connectionString)$/i },
];

function scanForbidden(body) {
  const hits = [];
  walkKeys(body, '', hits);
  const matched = [];
  for (const hit of hits) {
    for (const rule of FORBIDDEN) {
      if (rule.re.test(hit.key)) matched.push({ ...hit, category: rule.category });
    }
  }
  const text = JSON.stringify(body);
  const textHits = [];
  for (const needle of ['身份证', '床号', '房间号', 'SELECT ', 'mysql://', '1.94.51.126']) {
    if (text.includes(needle)) textHits.push(needle);
  }
  return { keyCount: hits.length, matched, textHits };
}

const scenarios = [
  ['standard', '/api/dash/hall-overview?space=demo'],
  ['small-sample', '/api/dash/hall-overview?space=demo&scenario=small-sample'],
  ['empty', '/api/dash/hall-overview?space=demo&scenario=empty'],
  ['expired', '/api/dash/hall-overview?space=demo&scenario=expired'],
  ['invalid', '/api/dash/hall-overview?space=demo&scenario=invalid'],
  ['error', '/api/dash/hall-overview?space=demo&scenario=error'],
  ['trend-protected', '/api/dash/hall-overview?space=demo&scenario=trend-protected'],
  ['real', '/api/dash/hall-overview?space=real'],
  ['real-with-scenario', '/api/dash/hall-overview?space=real&scenario=small-sample'],
];

const bodies = {};
for (const [name, path] of scenarios) {
  bodies[name] = await get(path);
}

const standard = bodies.standard;
const stdSnap = standard.json?.snapshot;
rec(
  'HTTP-STANDARD-SHAPE',
  standard.status === 200 &&
    standard.json?.kind === 'snapshot' &&
    stdSnap?.beds?.totalBeds === 40 &&
    stdSnap?.beds?.occupied === 24 &&
    stdSnap?.beds?.vacant === 12 &&
    stdSnap?.beds?.reserved === 4 &&
    stdSnap?.trend?.window === '7d' &&
    stdSnap?.trend?.points?.length === 7 &&
    Date.parse(stdSnap.trend.validUntil) - Date.parse(stdSnap.trend.generatedAt) === 300000 &&
    Date.parse(stdSnap.validUntil) - Date.parse(stdSnap.generatedAt) === 300000,
  {
    status: standard.status,
    beds: stdSnap?.beds,
    window: stdSnap?.trend?.window,
    points: stdSnap?.trend?.points?.length,
    trendDeltaMs: stdSnap?.trend
      ? Date.parse(stdSnap.trend.validUntil) - Date.parse(stdSnap.trend.generatedAt)
      : null,
  }
);

const stdRatesOk = Array.isArray(stdSnap?.trend?.points) && stdSnap.trend.points.every(
  (p) => p.occupancyRate === p.occupied / 40
);
const gen = Date.parse(stdSnap?.trend?.generatedAt);
const datesOk =
  Array.isArray(stdSnap?.trend?.points) &&
  stdSnap.trend.points.every((p, i) => p.date === shanghaiDay(gen - (6 - i) * 86400000));
rec('HTTP-STANDARD-TREND-FORMULA', stdRatesOk && datesOk && stdSnap.trend.points[6].occupied === 24, {
  points: stdSnap?.trend?.points,
  d0: stdSnap?.trend?.points?.[6]?.date,
  expectedD0: Number.isFinite(gen) ? shanghaiDay(gen) : null,
});

const sparklineKeys = ['sparkline', 'mom', 'kpiTrends', 'delta', 'weekOverWeek'];
const stdFlat = JSON.stringify(stdSnap ?? {});
rec(
  'HTTP-T4-NO-SPARKLINE-KEYS',
  sparklineKeys.every((k) => !(k in (stdSnap ?? {})) && !(k in (stdSnap?.trend ?? {}))),
  { present: sparklineKeys.filter((k) => stdFlat.includes(`"${k}"`)) }
);

const sm = bodies['small-sample'];
const smBeds = sm.json?.snapshot?.beds;
const smPoints = sm.json?.snapshot?.trend?.points ?? [];
rec(
  'HTTP-SMALL-SAMPLE-BEDS',
  sm.status === 200 &&
    smBeds?.totalBeds === 40 &&
    smBeds?.occupied === 3 &&
    smBeds?.vacant === 35 &&
    smBeds?.reserved === 2,
  { status: sm.status, beds: smBeds }
);
rec(
  'HTTP-SMALL-SAMPLE-TREND',
  smPoints.length === 7 &&
    smPoints.filter((p) => p.occupied === 3).every((p) => p.occupancyRate === null) &&
    smPoints.some((p) => p.occupied === 0 && p.occupancyRate === 0) &&
    smPoints.filter((p) => p.occupied >= 5).every((p) => p.occupancyRate === p.occupied / 40),
  { points: smPoints }
);

const tp = bodies['trend-protected'];
const tpPoints = tp.json?.snapshot?.trend?.points ?? [];
rec(
  'HTTP-TREND-PROTECTED',
  tp.status === 200 &&
    tp.json?.snapshot?.beds?.occupied === 3 &&
    tpPoints.length === 7 &&
    tpPoints.every((p) => p.occupied === 3 && p.occupancyRate === null) &&
    Date.parse(tp.json.snapshot.trend.validUntil) - Date.parse(tp.json.snapshot.trend.generatedAt) === 300000,
  { status: tp.status, beds: tp.json?.snapshot?.beds, rates: tpPoints.map((p) => p.occupancyRate) }
);

const empty = bodies.empty;
rec(
  'HTTP-EMPTY',
  empty.status === 200 &&
    empty.json?.snapshot?.beds?.totalBeds === 0 &&
    empty.json?.snapshot?.trend?.points?.every((p) => p.occupied === 0 && p.occupancyRate === null),
  { status: empty.status, beds: empty.json?.snapshot?.beds }
);

const expired = bodies.expired;
const now = Date.now();
rec(
  'HTTP-EXPIRED',
  expired.status === 200 &&
    expired.json?.snapshot?.beds?.occupied === 24 &&
    Date.parse(expired.json?.snapshot?.validUntil) < now &&
    expired.json?.snapshot?.trend?.points?.length === 7 &&
    Date.parse(expired.json.snapshot.trend.validUntil) - Date.parse(expired.json.snapshot.trend.generatedAt) === 300000,
  {
    status: expired.status,
    validUntil: expired.json?.snapshot?.validUntil,
    beds: expired.json?.snapshot?.beds,
    points: expired.json?.snapshot?.trend?.points?.length,
  }
);

const invalid = bodies.invalid;
rec(
  'HTTP-INVALID-SUM',
  invalid.status === 200 &&
    invalid.json?.snapshot?.beds?.occupied +
      invalid.json?.snapshot?.beds?.vacant +
      invalid.json?.snapshot?.beds?.reserved !==
      invalid.json?.snapshot?.beds?.totalBeds &&
    !('trend' in (invalid.json?.snapshot ?? {})),
  { status: invalid.status, beds: invalid.json?.snapshot?.beds, hasTrend: 'trend' in (invalid.json?.snapshot ?? {}) }
);

const err = bodies.error;
rec(
  'HTTP-DEMO-ERROR',
  err.status === 500 && err.json?.code === 'DEMO_UPSTREAM_ERROR' && !('points' in (err.json ?? {})),
  { status: err.status, body: err.json }
);

const real = bodies.real;
rec(
  'HTTP-REAL-503',
  real.status === 503 &&
    real.json?.kind === 'not-connected' &&
    real.json?.code === 'REAL_SOURCE_NOT_CONNECTED' &&
    !('snapshot' in real.json) &&
    !('trend' in real.json) &&
    !('points' in real.json),
  { status: real.status, body: real.json }
);

const realSc = bodies['real-with-scenario'];
rec(
  'HTTP-REAL-SCENARIO-REJECTED',
  realSc.status === 400 && realSc.json?.code === 'INVALID_REQUEST',
  { status: realSc.status, body: realSc.json }
);

const scans = {};
for (const name of ['standard', 'small-sample', 'empty', 'expired', 'invalid', 'trend-protected', 'error', 'real']) {
  scans[name] = scanForbidden(bodies[name].json);
}
const scanHits = Object.entries(scans).flatMap(([name, scan]) =>
  [...scan.matched.map((m) => ({ name, ...m })), ...scan.textHits.map((t) => ({ name, text: t }))]
);
rec('HTTP-A2-FORBIDDEN-SCAN', scanHits.length === 0, { scans, scanHits });

const out = {
  probe: 'audit-http-probe',
  writtenBy: 'DASH-HALL-OPS-SMP-AUDIT-001 session 20261014-234840',
  base: BASE,
  runAt: new Date().toISOString(),
  failures: checks.filter((c) => !c.ok).length,
  checks,
  raw: Object.fromEntries(
    Object.entries(bodies).map(([name, body]) => [
      name,
      { url: body.url, status: body.status, json: body.json, text: body.json ? undefined : body.text },
    ])
  ),
};

if (OUT) writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ failures: out.failures, checks: checks.map((c) => ({ id: c.id, ok: c.ok })) }, null, 2));
if (out.failures > 0) process.exitCode = 1;
