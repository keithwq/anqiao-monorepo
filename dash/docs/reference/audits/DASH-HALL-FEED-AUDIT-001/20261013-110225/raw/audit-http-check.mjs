// Independent audit HTTP check for DASH-HALL-FEED-001..004 (audit run 20261013-110225)
// Runs against locally started servers only (127.0.0.1). No external access.
const BASE = process.env.AUDIT_API_BASE || 'http://127.0.0.1:3100';
const PROXY = process.env.AUDIT_PROXY_BASE || 'http://localhost:5173';

const results = [];
let failures = 0;

function rec(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failures++;
}

async function checkDemo(url, label) {
  let res;
  try {
    res = await fetch(url);
  } catch (e) {
    rec(`${label}: request failed`, false, String(e));
    return;
  }
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* not json */ }
  const snap = body?.snapshot;
  const checks = {
    status200: res.status === 200,
    kindSnapshot: body?.kind === 'snapshot',
    schemaVersion: snap?.schemaVersion === 'hall-ops/1',
    spaceDemo: snap?.space === 'demo',
    institutionLabel: snap?.institutionLabel === '示例养老机构',
    beds: snap?.beds && snap.beds.totalBeds === 40 && snap.beds.occupied === 24 && snap.beds.vacant === 12 && snap.beds.reserved === 4,
    sumInvariant: snap?.beds && (snap.beds.occupied + snap.beds.vacant + snap.beds.reserved === snap.beds.totalBeds),
    snapshotIdPrefix: typeof snap?.snapshotId === 'string' && snap.snapshotId.startsWith('SIM-SNAPSHOT-'),
    uuidFormat: typeof snap?.snapshotId === 'string' && /^SIM-SNAPSHOT-[0-9a-fA-F-]{36}$/.test(snap.snapshotId),
    cacheNoStore: (res.headers.get('cache-control') || '').toLowerCase() === 'no-store',
    utf8Json: (res.headers.get('content-type') || '').includes('application/json') && (res.headers.get('content-type') || '').toLowerCase().includes('utf-8'),
  };
  // Time validity
  if (snap?.generatedAt && snap?.validUntil) {
    const g = Date.parse(snap.generatedAt);
    const v = Date.parse(snap.validUntil);
    checks.tzIso = /Z|[+-]\d{2}:?\d{2}$/.test(snap.generatedAt) && /Z|[+-]\d{2}:?\d{2}$/.test(snap.validUntil);
    checks.validUntilGE = v >= g;
    checks.fiveMinWindow = v - g === 5 * 60 * 1000;
  } else {
    checks.tzIso = false; checks.validUntilGE = false; checks.fiveMinWindow = false;
  }
  const allOk = Object.values(checks).every(Boolean);
  rec(`${label} demo 200 snapshot`, allOk, { status: res.status, body, checks });
}

async function checkReal(url, label) {
  let res;
  try { res = await fetch(url); } catch (e) { rec(`${label} request failed`, false, String(e)); return; }
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* not json */ }
  const checks = {
    status503: res.status === 503,
    kindNotConnected: body?.kind === 'not-connected',
    codeRealSource: body?.code === 'REAL_SOURCE_NOT_CONNECTED',
    noSnapshot: !('snapshot' in (body || {})),
    noBedsNumbers: !(body?.beds || body?.totalBeds),
    cacheNoStore: (res.headers.get('cache-control') || '').toLowerCase() === 'no-store',
  };
  const allOk = Object.values(checks).every(Boolean);
  rec(`${label} real 503 not-connected`, allOk, { status: res.status, body, checks });
}

async function checkReject(url, method, expectStatus, expectCode, label) {
  let res;
  try { res = await fetch(url, { method }); } catch (e) { rec(`${label}: request failed`, false, String(e)); return; }
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* not json */ }
  const checks = {
    status: res.status === expectStatus,
    code: body?.code === expectCode,
    noSnapshot: !('snapshot' in (body || {})),
  };
  if (expectStatus === 405) checks.allowGET = (res.headers.get('allow') || '') === 'GET';
  const allOk = Object.values(checks).every(Boolean);
  rec(`${label} -> ${expectStatus} ${expectCode}`, allOk, { status: res.status, allow: res.headers.get('allow'), body, checks });
}

// --- FEED-001: demo snapshot direct + proxied ---
await checkDemo(`${BASE}/api/dash/hall-overview?space=demo`, 'direct');
await checkDemo(`${PROXY}/api/dash/hall-overview?space=demo`, 'proxied');

// --- FEED-002: real not-connected direct + proxied ---
await checkReal(`${BASE}/api/dash/hall-overview?space=real`, 'direct');
await checkReal(`${PROXY}/api/dash/hall-overview?space=real`, 'proxied');

// --- FEED-002: rejections (missing/invalid/duplicate space, unknown params) ---
await checkReject(`${BASE}/api/dash/hall-overview`, 'GET', 400, 'INVALID_REQUEST', 'missing space');
await checkReject(`${BASE}/api/dash/hall-overview?space=`, 'GET', 400, 'INVALID_REQUEST', 'empty space');
await checkReject(`${BASE}/api/dash/hall-overview?space=prod`, 'GET', 400, 'INVALID_REQUEST', 'illegal space=prod');
await checkReject(`${BASE}/api/dash/hall-overview?space=demo&space=demo`, 'GET', 400, 'INVALID_REQUEST', 'duplicate space=demo&demo');
await checkReject(`${BASE}/api/dash/hall-overview?space=demo&space=real`, 'GET', 400, 'INVALID_REQUEST', 'duplicate space=demo&real');
await checkReject(`${BASE}/api/dash/hall-overview?space=demo&tenantId=t1`, 'GET', 400, 'INVALID_REQUEST', 'unknown tenantId');
await checkReject(`${BASE}/api/dash/hall-overview?space=demo&institutionId=i1`, 'GET', 400, 'INVALID_REQUEST', 'unknown institutionId');
await checkReject(`${BASE}/api/dash/hall-overview?space=demo&deviceId=d1`, 'GET', 400, 'INVALID_REQUEST', 'unknown deviceId');
await checkReject(`${BASE}/api/dash/hall-overview?space=real&tenantId=t1`, 'GET', 400, 'INVALID_REQUEST', 'real + tenantId');

// --- FEED-002: non-GET 405 + Allow: GET ---
for (const m of ['POST', 'PUT', 'DELETE', 'PATCH']) {
  await checkReject(`${BASE}/api/dash/hall-overview?space=demo`, m, 405, 'METHOD_NOT_ALLOWED', `method ${m}`);
}

// --- FEED-002: unknown paths 404 ---
await checkReject(`${BASE}/api/dash/unknown`, 'GET', 404, 'NOT_FOUND', 'unknown path');
await checkReject(`${BASE}/api/dash/hall-overview/extra`, 'GET', 404, 'NOT_FOUND', 'unknown sub-path');
await checkReject(`${BASE}/health`, 'GET', 404, 'NOT_FOUND', 'unknown /health');

// --- FEED-003: scenario rejected when --demo-scenarios not enabled ---
for (const sc of ['standard', 'empty', 'expired', 'invalid', 'error']) {
  await checkReject(`${BASE}/api/dash/hall-overview?space=demo&scenario=${sc}`, 'GET', 400, 'INVALID_REQUEST', `scenario=${sc} disabled`);
}
await checkReject(`${BASE}/api/dash/hall-overview?space=real&scenario=empty`, 'GET', 400, 'INVALID_REQUEST', 'real + scenario disabled');

// --- FEED-003: client-side param cannot enable server mode (enableDemoScenarios query) ---
await checkReject(`${BASE}/api/dash/hall-overview?space=demo&enableDemoScenarios=true`, 'GET', 400, 'INVALID_REQUEST', 'enableDemoScenarios=true query');

// --- FEED-004: unknown CLI option rejected --- not HTTP; handled separately.

console.log(JSON.stringify({ base: BASE, proxy: PROXY, runAt: new Date().toISOString(), total: results.length, failures, results }, null, 2));
process.exitCode = failures ? 1 : 0;
