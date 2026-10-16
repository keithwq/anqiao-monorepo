/**
 * DASH-NURSE-TREND-AUDIT-001 独立 HTTP 探针。
 * 只读本地供数；覆盖趋势点数与 HIST-001~005 抽查。
 */
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = process.env.AUDIT_API_BASE || 'http://127.0.0.1:3114';
const outPath = resolve(dirname(fileURLToPath(import.meta.url)), '../raw/http-probe.out.json');

const checks = [];

async function get(path) {
  const res = await fetch(`${base}${path}`);
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = { raw: text.slice(0, 400) };
  }
  return { status: res.status, body };
}

function push(id, assertion, pass, detail) {
  checks.push({ id, assertion, pass, detail });
}

function descending(points) {
  for (let i = 1; i < points.length; i += 1) {
    if (Date.parse(points[i - 1].observationTime) <= Date.parse(points[i].observationTime)) return false;
  }
  return true;
}

const p001 = {};
for (const range of ['6h', '24h', '72h']) {
  const res = await get(`/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=${range}`);
  p001[range] = {
    status: res.status,
    count: res.body?.points?.length ?? null,
    bound: res.body?.bound ?? null,
    range: res.body?.range ?? null,
    schemaVersion: res.body?.schemaVersion ?? null,
    descending: Array.isArray(res.body?.points) ? descending(res.body.points) : null,
    first: res.body?.points?.[0]?.observationTime ?? null,
    last: res.body?.points?.at?.(-1)?.observationTime ?? null,
    nullCounts: Array.isArray(res.body?.points)
      ? {
          heartRate: res.body.points.filter((p) => p.heartRate === null).length,
          bloodOxygen: res.body.points.filter((p) => p.bloodOxygen === null).length,
          temperature: res.body.points.filter((p) => p.temperature === null).length,
        }
      : null,
  };
}

push('TREND-001', 'DEMO-P001 24h 返回 48 点、倒序、无 null 采样', p001['24h'].status === 200 && p001['24h'].count === 48 && p001['24h'].descending === true && p001['24h'].nullCounts.heartRate === 0 && p001['24h'].nullCounts.bloodOxygen === 0 && p001['24h'].nullCounts.temperature === 0, p001['24h']);
push('TREND-002', '6h/24h/72h 点数为 12/48/144', p001['6h'].count === 12 && p001['24h'].count === 48 && p001['72h'].count === 144, p001);
push('HIST-001', '默认缺省 range 亦为 24h/48 点倒序', false, {});
{
  const omitted = await get('/api/nurse/patient/DEMO-P001/observation-history?space=demo');
  const pass = omitted.status === 200 && omitted.body?.range === '24h' && omitted.body?.points?.length === 48 && descending(omitted.body.points);
  checks[checks.length - 1].pass = pass;
  checks[checks.length - 1].detail = {
    status: omitted.status,
    range: omitted.body?.range,
    count: omitted.body?.points?.length,
    first: omitted.body?.points?.[0],
    hasQuality: omitted.body?.points?.[0]?.dataQuality ?? null,
    fields: omitted.body?.points?.[0] ? Object.keys(omitted.body.points[0]) : [],
  };
}

const p002 = await get('/api/nurse/patient/DEMO-P002/observation-history?space=demo&range=72h');
push('HIST-003-unbound', 'P002 未绑定 bound=false 且 points 为空', p002.status === 200 && p002.body?.bound === false && Array.isArray(p002.body?.points) && p002.body.points.length === 0, {
  status: p002.status,
  bound: p002.body?.bound,
  count: p002.body?.points?.length,
  message: p002.body?.message,
});

const p003 = {};
for (const range of ['6h', '24h', '72h']) {
  const res = await get(`/api/nurse/patient/DEMO-P003/observation-history?space=demo&range=${range}`);
  p003[range] = { status: res.status, bound: res.body?.bound, count: res.body?.points?.length, message: res.body?.message ?? null };
}
push('HIST-003-no-samples', 'P003 已绑定但 6h/24h/72h 点数均为 0', p003['6h'].bound === true && p003['6h'].count === 0 && p003['24h'].count === 0 && p003['72h'].count === 0, p003);

const badRange = await get('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=1h');
push('HIST-002-invalid-range', '非法 range=1h 返回 400 INVALID_REQUEST', badRange.status === 400 && badRange.body?.code === 'INVALID_REQUEST', { status: badRange.status, body: badRange.body });

const err = await get('/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h&scenario=error');
push('HIST-004-scenario-error', 'scenario=error 返回 503 且不含 points', err.status === 503 && err.body?.code === 'SERVICE_UNAVAILABLE' && !('points' in (err.body || {})), { status: err.status, body: err.body });

const real = await get('/api/nurse/patient/DEMO-P001/observation-history?space=real&range=24h');
push('HIST-004-real', 'space=real 历史返回 503 REAL_SOURCE_NOT_CONNECTED', real.status === 503 && real.body?.code === 'REAL_SOURCE_NOT_CONNECTED' && !('points' in (real.body || {})), { status: real.status, body: real.body });

const realBeds = await get('/api/nurse/bed-list?space=real');
push('HIST-005-real-beds', 'space=real 床位列表 503 且不含演示对象', realBeds.status === 503 && realBeds.body?.code === 'REAL_SOURCE_NOT_CONNECTED' && !JSON.stringify(realBeds.body).includes('DEMO-P'), { status: realBeds.status, body: realBeds.body });

const demoBeds = await get('/api/nurse/bed-list?space=demo');
const beds = Array.isArray(demoBeds.body?.beds) ? demoBeds.body.beds : [];
const map = Object.fromEntries(beds.filter((b) => ['DEMO-P001', 'DEMO-P002', 'DEMO-P003', 'DEMO-P004'].includes(b.patientId)).map((b) => [b.patientId, b.bedNumber]));
push('HIST-005-demo-beds', '演示床位含 P001~P004 且不混入 real 成功载荷', demoBeds.status === 200 && map['DEMO-P001'] && map['DEMO-P002'] && map['DEMO-P003'] && map['DEMO-P004'] && beds.every((b) => b.isDemo === true), {
  status: demoBeds.status,
  bedCount: beds.length,
  map,
});

const p004 = await get('/api/nurse/patient/DEMO-P004/observation-history?space=demo&range=24h');
const hrAbnormal = Array.isArray(p004.body?.points) ? p004.body.points.filter((p) => typeof p.heartRate === 'number' && (p.heartRate < 60 || p.heartRate > 100)).length : -1;
push('TREND-001-p004', 'P004 24h 48 点且心率全部落在 NA-003 异常侧', p004.status === 200 && p004.body?.points?.length === 48 && hrAbnormal === 48, {
  status: p004.status,
  count: p004.body?.points?.length,
  hrAbnormal,
  sample: p004.body?.points?.[0] ?? null,
});

const summary = {
  ranAt: new Date().toISOString(),
  base,
  passed: checks.filter((c) => c.pass).length,
  failed: checks.filter((c) => !c.pass).map((c) => c.id),
  checks,
};
writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ outPath, passed: summary.passed, failed: summary.failed }, null, 2));
if (summary.failed.length) process.exitCode = 1;
