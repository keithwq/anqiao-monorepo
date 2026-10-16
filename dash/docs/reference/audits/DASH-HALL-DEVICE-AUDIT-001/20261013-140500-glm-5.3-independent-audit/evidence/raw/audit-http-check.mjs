// 独立审计 HTTP 验证脚本（DASH-HALL-DEVICE-AUDIT-001）
// 审计会话：glm-5.3（与实施会话 gemini-3.8-flash-20261013-132100 无共享上下文）
// 本脚本仅依赖 node 内置 fetch，独立于实施者脚本与测试套件执行。
// 运行：node evidence/raw/audit-http-check.mjs

const BASE = 'http://127.0.0.1:3100';
const results = [];
let failures = 0;

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)}`);
}

async function req(method, path, body, headers = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-JSON */ }
  return { status: res.status, headers: Object.fromEntries(res.headers.entries()), json, text };
}

const OUT = {
  auditSession: '20261013-140500-glm-5.3-independent-audit',
  base: BASE,
  ranAt: new Date().toISOString(),
  requests: [],
  summary: { total: 0, passed: 0, failed: 0 },
};

async function main() {
  // ============ DASH-HALL-DEVICE-001：设备维度聚合 ============
  {
    const r = await req('GET', '/api/device-perspective?space=demo');
    const j = r.json;
    OUT.requests.push({ id: 'HTTP-001', method: 'GET', path: '/api/device-perspective?space=demo', status: r.status, headers: r.headers, response: j ?? r.text });
    record('001-status-200', r.status === 200, r.status);
    record('001-kind-snapshot', j?.kind === 'snapshot', j?.kind);
    record('001-schemaVersion', j?.schemaVersion === 'hall-device/1', j?.schemaVersion);
    record('001-space-demo', j?.space === 'demo', j?.space);
    record('001-isDemo', j?.isDemo === true, j?.isDemo);
    record('001-validUntil>=generatedAt', new Date(j?.validUntil) >= new Date(j?.generatedAt), { generatedAt: j?.generatedAt, validUntil: j?.validUntil });
    record('001-coverage-right', j?.coverage?.registered === 12 && j?.coverage?.bound === 10 && j?.coverage?.sampling === 9, j?.coverage);
    record('001-coverageRate-formatted', j?.coverage?.coverageRateFormatted === '90.0%', j?.coverage?.coverageRateFormatted);
    record('001-runtime-right', j?.runtime?.online === 10 && j?.runtime?.offline === 2, j?.runtime);
    record('001-onlineRate-formatted', j?.runtime?.onlineRateFormatted === '83.3%', j?.runtime?.onlineRateFormatted);
    record('001-quality-fields', j?.quality?.todaySamplingCount === 324 && j?.quality?.averageSamplingIntervalMinutes === 8.5 && j?.quality?.dataMissingCount === 1, j?.quality);
    record('001-alerts-right', j?.alerts?.total === 5 && j?.alerts?.resolved === 3 && j?.alerts?.pending === 2, j?.alerts);
    record('001-statusBreakdown', JSON.stringify(j?.statusBreakdown) === JSON.stringify({ planned: 1, registered: 2, bound: 1, sampling: 9, paused: 0, unbound: 0, retired: 0 }), j?.statusBreakdown);
    record('001-cache-no-store', r.headers['cache-control'] === 'no-store', r.headers['cache-control']);
  }

  // ============ DASH-HALL-DEVICE-006：真实空间 ============
  {
    const r = await req('GET', '/api/device-perspective?space=real');
    OUT.requests.push({ id: 'HTTP-006-real', method: 'GET', path: '/api/device-perspective?space=real', status: r.status, headers: r.headers, response: r.json ?? r.text });
    record('006-real-503', r.status === 503, r.status);
    record('006-real-kind-code', r.json?.kind === 'not-connected' && r.json?.code === 'REAL_SOURCE_NOT_CONNECTED', r.json);
    record('006-real-no-snapshot', r.json?.kind !== 'snapshot' && r.json?.coverage === undefined, r.json);
  }

  // ============ DASH-HALL-DEVICE-002/003：密码切换成功 ============
  {
    const r = await req('POST', '/api/switch-perspective', { password: 'demo123', targetPerspective: 'device' });
    OUT.requests.push({ id: 'HTTP-002', method: 'POST', path: '/api/switch-perspective', body: { password: 'demo123', targetPerspective: 'device' }, status: r.status, response: r.json ?? r.text });
    record('002-switch-device-200', r.status === 200, r.status);
    record('002-kind-success', r.json?.kind === 'success' && r.json?.targetPerspective === 'device', r.json);
    record('002-token-issued', typeof r.json?.token === 'string' && r.json?.token.startsWith('SWITCH-CTX-'), r.json?.token);
    record('002-expiresIn', r.json?.expiresInSeconds === 7200, r.json?.expiresInSeconds);
  }
  {
    const r = await req('POST', '/api/switch-perspective', { password: 'demo123', targetPerspective: 'operations' });
    OUT.requests.push({ id: 'HTTP-003', method: 'POST', path: '/api/switch-perspective', body: { password: 'demo123', targetPerspective: 'operations' }, status: r.status, response: r.json ?? r.text });
    record('003-switch-ops-200', r.status === 200 && r.json?.targetPerspective === 'operations', { status: r.status, j: r.json });
  }

  // ============ DASH-HALL-DEVICE-004：错误密码与限流 ============
  {
    // 前 4 次错误 -> 403
    for (let i = 1; i <= 4; i++) {
      const r = await req('POST', '/api/switch-perspective', { password: 'wrong-pass', targetPerspective: 'device' }, { 'x-forwarded-for': '10.9.8.7' });
      OUT.requests.push({ id: `HTTP-004-wrong-${i}`, method: 'POST', path: '/api/switch-perspective', body: { password: 'wrong-pass', targetPerspective: 'device' }, status: r.status, response: r.json ?? r.text });
      record(`004-wrong-${i}-403`, r.status === 403, { status: r.status, code: r.json?.code });
      record(`004-wrong-${i}-no-password-leak`, !JSON.stringify(r.json ?? r.text).includes('wrong-pass') && !JSON.stringify(r.json ?? r.text).includes('demo123'), r.json ?? r.text);
    }
    // 第 5 次错误 -> 403（达到阈值）
    {
      const r = await req('POST', '/api/switch-perspective', { password: 'wrong-pass', targetPerspective: 'device' }, { 'x-forwarded-for': '10.9.8.7' });
      OUT.requests.push({ id: 'HTTP-004-wrong-5', method: 'POST', path: '/api/switch-perspective', body: { password: 'wrong-pass', targetPerspective: 'device' }, status: r.status, response: r.json ?? r.text });
      record('004-wrong-5-403', r.status === 403 && r.json?.code === 'SWITCH_PASSWORD_INVALID', { status: r.status, code: r.json?.code });
    }
    // 第 6 次 -> 429 限流（即使密码正确）
    {
      const r = await req('POST', '/api/switch-perspective', { password: 'demo123', targetPerspective: 'device' }, { 'x-forwarded-for': '10.9.8.7' });
      OUT.requests.push({ id: 'HTTP-004-locked', method: 'POST', path: '/api/switch-perspective', body: { password: 'demo123', targetPerspective: 'device' }, status: r.status, response: r.json ?? r.text });
      record('004-locked-429', r.status === 429, r.status);
      record('004-429-code', r.json?.code === 'RATE_LIMITED', r.json?.code);
      record('004-429-retryAfter', r.json?.retryAfterSeconds === 300, r.json?.retryAfterSeconds);
    }
    // 取消不调接口：浏览器层验证
  }

  // ============ DASH-HALL-DEVICE-005：供数故障 ============
  {
    const r = await req('GET', '/api/device-perspective?space=demo&scenario=error');
    OUT.requests.push({ id: 'HTTP-005', method: 'GET', path: '/api/device-perspective?space=demo&scenario=error', status: r.status, response: r.json ?? r.text });
    record('005-scenario-error-503', r.status === 503, r.status);
    record('005-scenario-code', r.json?.code === 'SERVICE_UNAVAILABLE', r.json?.code);
    record('005-scenario-not-snapshot', r.json?.kind !== 'snapshot', r.json?.kind);
  }
  // 真实停服（kill API 后在浏览器层验证，这里先验证普通网络错误路径由前端处理）
  // 空演示数据（服务器无 --demo-scenarios 时不允许 scenario；空数据在单元层验证）

  // ============ 边界：非法参数 / 未知参数 / 非法目标维度 ============
  {
    const r = await req('GET', '/api/device-perspective?space=other');
    OUT.requests.push({ id: 'HTTP-B1', method: 'GET', path: '/api/device-perspective?space=other', status: r.status, response: r.json ?? r.text });
    record('B1-unknown-space-400', r.status === 400, r.status);
  }
  {
    const r = await req('GET', '/api/device-perspective?space=demo&foo=bar');
    OUT.requests.push({ id: 'HTTP-B2', method: 'GET', path: '/api/device-perspective?space=demo&foo=bar', status: r.status, response: r.json ?? r.text });
    // 注意：device-perspective 路由不拒绝未知参数；记录实际行为（此路由只取 space/scenario）
    record('B2-unknown-param-observed', r.status === 200, r.status);
  }
  {
    const r = await req('POST', '/api/switch-perspective', { password: 'demo123', targetPerspective: 'xxx' });
    OUT.requests.push({ id: 'HTTP-B3', method: 'POST', path: '/api/switch-perspective', body: { password: 'demo123', targetPerspective: 'xxx' }, status: r.status, response: r.json ?? r.text });
    record('B3-invalid-target-400', r.status === 400 && r.json?.code === 'INVALID_REQUEST', { status: r.status, code: r.json?.code });
  }
  {
    const r = await req('POST', '/api/switch-perspective', { password: 'demo123' });
    OUT.requests.push({ id: 'HTTP-B4', method: 'POST', path: '/api/switch-perspective', body: { password: 'demo123' }, status: r.status, response: r.json ?? r.text });
    record('B4-missing-target-400', r.status === 400, r.status);
  }
  {
    const r = await req('POST', '/api/switch-perspective', { targetPerspective: 'device' });
    OUT.requests.push({ id: 'HTTP-B5', method: 'POST', path: '/api/switch-perspective', body: { targetPerspective: 'device' }, status: r.status, response: r.json ?? r.text });
    record('B5-missing-password-400', r.status === 400, r.status);
  }
  {
    const r = await req('GET', '/api/device-perspective?space=demo');
    const r2 = await req('POST', '/api/device-perspective?space=demo');
    OUT.requests.push({ id: 'HTTP-B6', method: 'POST', path: '/api/device-perspective?space=demo', status: r2.status, headers: r2.headers, response: r2.json ?? r2.text });
    record('B6-method-405', r2.status === 405 && r2.headers.allow === 'GET', { status: r2.status, allow: r2.headers.allow });
    void r;
  }

  OUT.summary = { total: results.length, passed: results.length - failures, failed: failures };
  const fs = await import('node:fs');
  fs.writeFileSync(new URL('./audit-http-check.out.json', import.meta.url), JSON.stringify(OUT, null, 2));
  console.log(`\nSUMMARY: ${OUT.summary.passed}/${OUT.summary.total} passed, ${OUT.summary.failed} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => { console.error(err); process.exit(2); });