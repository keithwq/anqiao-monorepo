// DASH-NURSE-PHASE2-001 独立审计 HTTP 探针（独立编写，不执行实施者验证脚本）
// 覆盖 DASH-NURSE-HIST-001~006 复现 + 反例与边界（超出实施者测试面）。
const BASE = process.env.AUDIT_BASE_URL || 'http://127.0.0.1:3100';
const RANGE_MS = { '6h': 21600000, '24h': 86400000, '72h': 259200000 };

const observedIds = [
  'DEMO-P001','DEMO-P004','DEMO-P005','DEMO-P006','DEMO-P007','DEMO-P008','DEMO-P009',
  'DEMO-P011','DEMO-P012','DEMO-P013','DEMO-P014','DEMO-P015','DEMO-P016','DEMO-P017','DEMO-P018',
];

const results = [];
let pass = 0;
let fail = 0;

async function call(path, method = 'GET') {
  const res = await fetch(`${BASE}${path}`, { method });
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 200) }; }
  return { status: res.status, headers: Object.fromEntries(res.headers.entries()), body };
}

function record(id, ok, detail) {
  results.push({ id, ok, detail });
  if (ok) pass += 1; else fail += 1;
}

function slim(body) {
  if (!body || typeof body !== 'object') return body;
  const c = { ...body };
  if (Array.isArray(c.points)) c.points = `<${c.points.length} points>`;
  return c;
}

// ---------- DASH-NURSE-HIST-001 ----------
{
  const r = await call('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h');
  const b = r.body;
  let ok = r.status === 200 && b.schemaVersion === 'nurse-history/1' && b.space === 'demo'
    && b.patientId === 'DEMO-P001' && b.range === '24h' && b.bound === true && b.isDemo === true
    && Array.isArray(b.points) && b.points.length === 48
    && r.headers['cache-control'] === 'no-store';
  const gen = new Date(b.generatedAt).getTime();
  const descOk = b.points.every((p, i) => {
    const t = new Date(p.observationTime).getTime();
    if (t > gen) return false;
    if (i > 0 && new Date(b.points[i - 1].observationTime).getTime() <= t) return false;
    return typeof p.heartRate === 'number' && typeof p.bloodOxygen === 'number'
      && typeof p.temperature === 'number' && /^\d{2,3}\/\d{2,3}$/.test(p.bloodPressure)
      && p.dataQuality === 'normal';
  });
  ok = ok && descOk;
  record('HIST-001:normal-24h-48-desc', ok, { status: r.status, count: b.points?.length, sample: slim(b) });
}
{
  const r = await call('/api/nurse/patient/DEMO-P001/observation-history?space=demo');
  record('HIST-001:default-range-24h', r.status === 200 && r.body.range === '24h' && r.body.points.length === 48, { status: r.status, range: r.body.range, count: r.body.points?.length });
}
{
  const r = await call('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h');
  const diff = new Date(r.body.validUntil).getTime() - new Date(r.body.generatedAt).getTime();
  record('HIST-001:snapshot-ttl-300s', r.status === 200 && diff === 300000, { diff });
}
{
  const r4 = await call('/api/nurse/patient/DEMO-P004/observation-history?space=demo&range=24h');
  const r5 = await call('/api/nurse/patient/DEMO-P005/observation-history?space=demo&range=24h');
  record('HIST-001:abnormal-continuation',
    r4.status === 200 && r4.body.points.length === 48 && r4.body.points.every((p) => p.heartRate > 100)
    && r5.status === 200 && r5.body.points.length === 48 && r5.body.points.every((p) => p.bloodOxygen < 95),
    { p004HrAllAbove100: r4.body.points?.every((p) => p.heartRate > 100), p005BoAllBelow95: r5.body.points?.every((p) => p.bloodOxygen < 95) });
}

// ---------- DASH-NURSE-HIST-002 ----------
{
  let ok = true;
  const det = {};
  for (const [range, expect] of [['6h', 12], ['24h', 48], ['72h', 144]]) {
    const r = await call(`/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=${range}`);
    const gen = new Date(r.body.generatedAt).getTime();
    const inWindow = r.body.points.every((p) => {
      const t = new Date(p.observationTime).getTime();
      return t >= gen - RANGE_MS[range] && t <= gen;
    });
    det[range] = { status: r.status, count: r.body.points?.length, inWindow };
    if (r.status !== 200 || r.body.points?.length !== expect || !inWindow) ok = false;
  }
  record('HIST-002:range-filter-counts', ok, det);
}
{
  const badRanges = ['range=12h', 'range=abc', 'range=6h&range=24h', 'range=6H', 'range=', 'range=6h%20', 'range=48h', 'range=-6h'];
  const det = [];
  let ok = true;
  for (const q of badRanges) {
    const r = await call(`/api/nurse/patient/DEMO-P001/observation-history?space=demo&${q}`);
    const b = r.body;
    const is400 = r.status === 400 && b.kind === 'error' && b.code === 'INVALID_REQUEST'
      && r.headers['cache-control'] === 'no-store' && !!b.requestId
      && b.points === undefined && b.patientId === undefined;
    det.push({ query: q, status: r.status, code: b.code, clean: is400 });
    if (!is400) ok = false;
  }
  record('HIST-002:invalid-range-400', ok, det);
}

// ---------- DASH-NURSE-HIST-003 ----------
{
  const r = await call('/api/nurse/patient/DEMO-P002/observation-history?space=demo&range=72h');
  record('HIST-003:unbound-empty',
    r.status === 200 && r.body.bound === false && Array.isArray(r.body.points) && r.body.points.length === 0
    && r.body.message === '该对象暂未绑定健康守护仪',
    { status: r.status, body: slim(r.body) });
}
{
  let ok = true;
  const det = {};
  for (const pid of ['DEMO-P003', 'DEMO-P019', 'DEMO-P020']) {
    det[pid] = {};
    for (const range of ['6h', '24h', '72h']) {
      const r = await call(`/api/nurse/patient/${pid}/observation-history?space=demo&range=${range}`);
      const good = r.status === 200 && r.body.bound === true && r.body.points.length === 0;
      det[pid][range] = { status: r.status, bound: r.body.bound, count: r.body.points?.length };
      if (!good) ok = false;
    }
  }
  record('HIST-003:bound-no-samples-empty', ok, det);
}

// ---------- DASH-NURSE-HIST-004 ----------
{
  const r = await call('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h&scenario=error');
  const b = r.body;
  record('HIST-004:scenario-error-503',
    r.status === 503 && b.kind === 'error' && b.code === 'SERVICE_UNAVAILABLE' && b.message === '数据加载失败'
    && !!b.requestId && b.points === undefined && r.headers['cache-control'] === 'no-store',
    { status: r.status, body: slim(b) });
}
{
  const r = await call('/api/nurse/patient/DEMO-P001/observation-history?space=real&range=24h');
  const b = r.body;
  record('HIST-004:space-real-503',
    r.status === 503 && b.kind === 'not-connected' && b.code === 'REAL_SOURCE_NOT_CONNECTED'
    && b.points === undefined && b.patientId === undefined,
    { status: r.status, body: slim(b) });
}

// ---------- DASH-NURSE-HIST-005 ----------
{
  let ok = true;
  let checked = 0;
  const bad = [];
  for (const range of ['6h', '24h', '72h']) {
    for (const pid of observedIds) {
      const r = await call(`/api/nurse/patient/${pid}/observation-history?space=real&range=${range}`);
      checked += 1;
      const b = r.body;
      if (r.status !== 503 || b.code !== 'REAL_SOURCE_NOT_CONNECTED' || b.points !== undefined || b.patientId !== undefined) {
        ok = false;
        bad.push(`${pid}/${range}:${r.status}`);
      }
    }
  }
  record('HIST-005:real-space-no-demo-leak', ok, { checked, bad: bad.slice(0, 5) });
}
{
  let ok = true;
  const det = {};
  for (const pid of observedIds) {
    const r = await call(`/api/nurse/patient/${pid}/observation-history?space=demo&range=72h`);
    const b = r.body;
    det[pid] = { status: r.status, count: b.points?.length, isDemo: b.isDemo, space: b.space };
    if (r.status !== 200 || b.space !== 'demo' || b.isDemo !== true || b.patientId !== pid || b.points?.length !== 144) ok = false;
  }
  record('HIST-005:15-observed-objects-covered', ok, det);
}
{
  const r = await call('/api/nurse/patient/DEMO-VACANT-210/observation-history?space=demo&range=24h');
  record('HIST-005:unknown-patient-404',
    r.status === 404 && r.body.kind === 'error' && r.body.code === 'PATIENT_NOT_FOUND' && r.body.points === undefined,
    { status: r.status, body: slim(r.body) });
}

// ---------- 反例与边界（独立新增，超出实施者测试面） ----------
{
  const det = {};
  let ok = true;
  for (const m of ['POST', 'PUT', 'DELETE', 'PATCH']) {
    const r = await call('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h', m);
    det[m] = { status: r.status, allow: r.headers.allow, code: r.body?.code };
    if (r.status !== 405 || r.headers.allow !== 'GET' || r.body?.code !== 'METHOD_NOT_ALLOWED') ok = false;
  }
  record('PROBE:405-method-guard', ok, det);
}
{
  // space 变体沿用 Phase 1 口径一致性：与既有 observations 端点行为对比
  const h1 = await call('/api/nurse/patient/DEMO-P001/observation-history?space=REAL&range=6h');
  const o1 = await call('/api/nurse/patient/DEMO-P001/observations?space=REAL');
  const h2 = await call('/api/nurse/patient/DEMO-P001/observation-history?space=xyz&range=6h');
  const o2 = await call('/api/nurse/patient/DEMO-P001/observations?space=xyz');
  const h3 = await call('/api/nurse/patient/DEMO-P001/observation-history?range=6h');
  const o3 = await call('/api/nurse/patient/DEMO-P001/observations');
  const consistent = (h, o) => (h.status === 200 && h.body.space === 'demo') === (o.status === 200 && o.body.space === 'demo');
  record('PROBE:space-variant-consistency-with-phase1',
    h1.status === 200 && h2.status === 200 && h3.status === 200 && consistent(h1, o1) && consistent(h2, o2) && consistent(h3, o3),
    {
      history_REAL: h1.status, obs_REAL: o1.status,
      history_xyz: h2.status, obs_xyz: o2.status,
      history_nospace: h3.status, obs_nospace: o3.status,
      note: '非 real 值按 demo 供数为 Phase 1 既有已验收口径；本包与既有端点行为一致',
    });
}
{
  // 确定性：两次请求除时间字段外完全一致
  const r1 = await call('/api/nurse/patient/DEMO-P007/observation-history?space=demo&range=72h');
  const r2 = await call('/api/nurse/patient/DEMO-P007/observation-history?space=demo&range=72h');
  const strip = (b) => JSON.stringify({ ...b, generatedAt: undefined, validUntil: undefined, points: b.points.map((p) => ({ ...p, observationTime: undefined })) });
  record('PROBE:determinism-two-calls', r1.status === 200 && strip(r1.body) === strip(r2.body), { identical: strip(r1.body) === strip(r2.body) });
}
{
  // 并发 10 请求
  const rs = await Promise.all(Array.from({ length: 10 }, () =>
    call('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=72h')));
  record('PROBE:concurrent-10-requests', rs.every((r) => r.status === 200 && r.body.points?.length === 144),
    { statuses: rs.map((r) => r.status) });
}
{
  const rLower = await call('/api/nurse/patient/demo-p001/observation-history?space=demo&range=24h');
  const rSpace = await call('/api/nurse/patient/DEMO-P001%20/observation-history?space=demo&range=24h');
  record('PROBE:patientid-case-and-encoding-strict',
    rLower.status === 404 && rLower.body.code === 'PATIENT_NOT_FOUND' && rSpace.status === 404,
    { lower: rLower.status, trailingSpace: rSpace.status });
}
{
  // patientId 注入串不产生穿越/异常
  const r = await call('/api/nurse/patient/..%2F..%2Fsecret/observation-history?space=demo&range=24h');
  record('PROBE:patientid-path-injection', r.status === 404 && r.body.points === undefined, { status: r.status, code: r.body?.code });
}
{
  // 合法 scenario=standard 不改变历史行为
  const r = await call('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=6h&scenario=standard');
  record('PROBE:scenario-standard-neutral', r.status === 200 && r.body.points?.length === 12, { status: r.status, count: r.body.points?.length });
}
{
  // 200 响应 cache-control no-store（快照契约配套）
  const r = await call('/api/nurse/patient/DEMO-P018/observation-history?space=demo&range=72h');
  record('PROBE:200-no-store-and-p018-coverage',
    r.status === 200 && r.headers['cache-control'] === 'no-store' && r.body.points?.length === 144,
    { status: r.status, cacheControl: r.headers['cache-control'], count: r.body.points?.length });
}
{
  // dataQuality 值域（接口层）：抽样 15 对象首点
  let ok = true;
  const vals = new Set();
  for (const pid of observedIds) {
    const r = await call(`/api/nurse/patient/${pid}/observation-history?space=demo&range=6h`);
    for (const p of r.body.points) {
      vals.add(p.dataQuality);
      if (!['normal', 'abnormal', 'missing'].includes(p.dataQuality)) ok = false;
    }
  }
  record('PROBE:dataquality-enum-domain', ok, { observedValues: [...vals] });
}

const dst = 'docs/reference/audits/DASH-NURSE-PHASE2-001/20261014-140525-claude-independent-audit/evidence/raw/http-probe.out.json';
const { writeFileSync } = await import('node:fs');
writeFileSync(dst, JSON.stringify({ ranAt: new Date().toISOString(), baseUrl: BASE, pass, fail, results }, null, 2), 'utf-8');
console.log(JSON.stringify({ pass, fail, failures: results.filter((r) => !r.ok).map((r) => r.id) }, null, 2));
