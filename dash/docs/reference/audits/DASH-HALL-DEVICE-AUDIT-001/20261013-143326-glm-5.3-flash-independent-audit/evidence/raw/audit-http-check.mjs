// DASH-HALL-DEVICE-AUDIT-001 独立 HTTP 验证脚本（审计会话 20261013-143326-glm-5.3-flash-independent-audit）
// 独立于实施会话编写；不调用实施者的 verify 脚本；直接向本审计会话启动的 API(3100) 与 Vite 代理(5173) 发起请求。
// 覆盖 DASH-HALL-DEVICE-001/002/003/004/005/006 及部分边界。

import { writeFileSync } from 'node:fs';

const API = 'http://127.0.0.1:3100';
const VITE = 'http://localhost:5173';
const OUT = { auditSession: '20261013-143326-glm-5.3-flash-independent-audit', ranAt: new Date().toISOString(), requests: [], assertions: [] };
let failures = 0;

function record(name, ok, detail) {
  OUT.assertions.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)}`);
}

async function getJson(url, label) {
  const res = await fetch(url);
  let body = null;
  const text = await res.text();
  try { body = JSON.parse(text); } catch { body = text; }
  OUT.requests.push({ id: label, method: 'GET', url, status: res.status, headers: Object.fromEntries(res.headers.entries()), response: body });
  return { status: res.status, body, headers: Object.fromEntries(res.headers.entries()) };
}

async function postJson(url, payload, label, extraHeaders = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    body: JSON.stringify(payload),
  });
  let body = null;
  const text = await res.text();
  try { body = JSON.parse(text); } catch { body = text; }
  OUT.requests.push({ id: label, method: 'POST', url, status: res.status, headers: Object.fromEntries(res.headers.entries()), response: body });
  return { status: res.status, body, headers: Object.fromEntries(res.headers.entries()) };
}

async function main() {
  // ===== DASH-HALL-DEVICE-001：设备维度聚合 =====
  let r = await getJson(`${API}/api/device-perspective?space=demo`, 'HTTP-001-api-direct');
  record('001-status-200', r.status === 200, r.status);
  record('001-kind-snapshot', r.body?.kind === 'snapshot', r.body?.kind);
  record('001-schemaVersion', r.body?.schemaVersion === 'hall-device/1', r.body?.schemaVersion);
  record('001-space-demo', r.body?.space === 'demo', r.body?.space);
  record('001-isDemo', r.body?.isDemo === true, r.body?.isDemo);
  record('001-coverage-registered-12', r.body?.coverage?.registered === 12, r.body?.coverage?.registered);
  record('001-coverage-bound-10', r.body?.coverage?.bound === 10, r.body?.coverage?.bound);
  record('001-coverage-sampling-9', r.body?.coverage?.sampling === 9, r.body?.coverage?.sampling);
  record('001-coverage-rate-90', r.body?.coverage?.coverageRateFormatted === '90.0%', r.body?.coverage?.coverageRateFormatted);
  record('001-runtime-online-10', r.body?.runtime?.online === 10, r.body?.runtime?.online);
  record('001-runtime-offline-2', r.body?.runtime?.offline === 2, r.body?.runtime?.offline);
  record('001-runtime-rate-83.3', r.body?.runtime?.onlineRateFormatted === '83.3%', r.body?.runtime?.onlineRateFormatted);
  record('001-quality-samples-324', r.body?.quality?.todaySamplingCount === 324, r.body?.quality?.todaySamplingCount);
  record('001-quality-interval-8.5', r.body?.quality?.averageSamplingIntervalMinutes === 8.5, r.body?.quality?.averageSamplingIntervalMinutes);
  record('001-quality-missing-1', r.body?.quality?.dataMissingCount === 1, r.body?.quality?.dataMissingCount);
  record('001-alerts-total-5', r.body?.alerts?.total === 5, r.body?.alerts?.total);
  record('001-alerts-resolved-3', r.body?.alerts?.resolved === 3, r.body?.alerts?.resolved);
  record('001-alerts-pending-2', r.body?.alerts?.pending === 2, r.body?.alerts?.pending);
  record('001-breakdown', JSON.stringify(r.body?.statusBreakdown) === JSON.stringify({ planned: 1, registered: 2, bound: 1, sampling: 9, paused: 0, unbound: 0, retired: 0 }), r.body?.statusBreakdown);
  record('001-snapshotId-prefix', String(r.body?.snapshotId).startsWith('SIM-SNAPSHOT-'), r.body?.snapshotId);
  record('001-generatedAt-validUntil', !!(r.body?.generatedAt && r.body?.validUntil && new Date(r.body.validUntil) >= new Date(r.body.generatedAt)), [r.body?.generatedAt, r.body?.validUntil]);
  record('001-cache-no-store', r.headers?.['cache-control'] === 'no-store', r.headers?.['cache-control']);
  record('001-institution-label', r.body?.institutionLabel === '凯健（苏州）养老院（演示）', r.body?.institutionLabel);

  // ===== DASH-HALL-DEVICE-006：真实空间未接入 =====
  r = await getJson(`${API}/api/device-perspective?space=real`, 'HTTP-006-real');
  record('006-real-status-503', r.status === 503, r.status);
  record('006-real-kind-not-connected', r.body?.kind === 'not-connected', r.body?.kind);
  record('006-real-code', r.body?.code === 'REAL_SOURCE_NOT_CONNECTED', r.body?.code);
  record('006-real-no-snapshot', !r.body?.snapshot && !r.body?.coverage, 'no snapshot leaked');

  // ===== DASH-HALL-DEVICE-002：运营→设备（密码正确） =====
  r = await postJson(`${API}/api/switch-perspective`, { password: 'demo123', targetPerspective: 'device' }, 'HTTP-002-switch-device');
  record('002-status-200', r.status === 200, r.status);
  record('002-kind-success', r.body?.kind === 'success', r.body?.kind);
  record('002-target-device', r.body?.targetPerspective === 'device', r.body?.targetPerspective);
  record('002-token-present', typeof r.body?.token === 'string' && r.body.token.startsWith('SWITCH-CTX-'), r.body?.token);
  record('002-expires-7200', r.body?.expiresInSeconds === 7200, r.body?.expiresInSeconds);

  // ===== DASH-HALL-DEVICE-003：设备→运营（密码正确） =====
  r = await postJson(`${API}/api/switch-perspective`, { password: 'demo123', targetPerspective: 'operations' }, 'HTTP-003-switch-operations');
  record('003-status-200', r.status === 200, r.status);
  record('003-target-operations', r.body?.targetPerspective === 'operations', r.body?.targetPerspective);

  // ===== DASH-HALL-DEVICE-004：密码错误 403 =====
  r = await postJson(`${API}/api/switch-perspective`, { password: 'wrong-pass', targetPerspective: 'device' }, 'HTTP-004-wrong-1', { 'x-forwarded-for': '203.0.113.99' });
  record('004-status-403', r.status === 403, r.status);
  record('004-code-invalid', r.body?.code === 'SWITCH_PASSWORD_INVALID', r.body?.code);
  record('004-password-not-echoed', !JSON.stringify(r.body).includes('wrong-pass') && !JSON.stringify(r.body).includes('demo123'), 'password not echoed');

  // ===== DASH-HALL-DEVICE-004：限流（5 次错误各返回 403 → 第 6 次请求 429，冷却 300 秒） =====
  // 使用独立 client key（203.0.113.66），避免影响浏览器验证；
  // 5 次错误密码（每次 403，第 5 次命中锁定阈值），第 6 次请求无论密码对错均 429。
  for (let i = 1; i <= 5; i++) {
    const rr = await postJson(`${API}/api/switch-perspective`, { password: 'wrong-pass', targetPerspective: 'device' }, `HTTP-004-rate-err-${i}`, { 'x-forwarded-for': '203.0.113.66' });
    record(`004-rate-err-${i}-403`, rr.status === 403, `error ${i} -> ${rr.status}`);
  }
  const rr6 = await postJson(`${API}/api/switch-perspective`, { password: 'demo123', targetPerspective: 'device' }, 'HTTP-004-rate-locked', { 'x-forwarded-for': '203.0.113.66' });
  record('004-rate-6th-429', rr6.status === 429, `6th request -> ${rr6.status}`);
  record('004-lock-code', rr6.body?.code === 'RATE_LIMITED', rr6.body?.code);
  record('004-lock-retry-300', rr6.body?.retryAfterSeconds === 300, rr6.body?.retryAfterSeconds);

  // ===== DASH-HALL-DEVICE-005：供数故障 503 =====
  r = await getJson(`${API}/api/device-perspective?space=demo&scenario=error`, 'HTTP-005-error');
  record('005-status-503', r.status === 503, r.status);
  record('005-code-unavailable', r.body?.code === 'SERVICE_UNAVAILABLE', r.body?.code);
  record('005-message', r.body?.message === '数据加载失败', r.body?.message);
  record('005-no-snapshot', !r.body?.snapshot && !r.body?.coverage, 'no snapshot on failure');

  // ===== 通过 Vite 代理再验证一次（浏览器同路径） =====
  r = await getJson(`${VITE}/api/device-perspective?demo=true`, 'HTTP-PROXY-device');
  record('PROXY-status-200', r.status === 200, r.status);
  record('PROXY-coverage-90', r.body?.coverage?.coverageRateFormatted === '90.0%', r.body?.coverage?.coverageRateFormatted);
  r = await getJson(`${VITE}/api/device-perspective?space=real`, 'HTTP-PROXY-real');
  record('PROXY-real-503', r.status === 503 && r.body?.code === 'REAL_SOURCE_NOT_CONNECTED', [r.status, r.body?.code]);

  // ===== 边界：未知参数忽略 / 非法 targetPerspective =====
  r = await getJson(`${API}/api/device-perspective?space=demo&foo=bar`, 'HTTP-B-unknown-param');
  record('B-unknown-param-200', r.status === 200, r.status);
  r = await postJson(`${API}/api/switch-perspective`, { password: 'demo123', targetPerspective: 'xxx' }, 'HTTP-B-invalid-target');
  record('B-invalid-target-400', r.status === 400 && r.body?.code === 'INVALID_REQUEST', [r.status, r.body?.code]);

  writeFileSync(new URL('./audit-http-check.out.json', import.meta.url), JSON.stringify(OUT, null, 2));
  console.log(`\nSUMMARY: ${OUT.assertions.length - failures}/${OUT.assertions.length} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => { console.error('HTTP AUDIT ERROR:', err); process.exit(2); });
