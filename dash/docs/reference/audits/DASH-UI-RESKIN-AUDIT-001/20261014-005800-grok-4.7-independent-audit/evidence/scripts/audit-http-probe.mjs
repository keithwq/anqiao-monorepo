/**
 * Independent HTTP probe for DASH-UI-RESKIN-AUDIT-001.
 * Covers naming (RESKIN-003), real-space isolation, switch 200/403/429,
 * nurse regression paths. Does not mutate files.
 */
const base = process.env.AUDIT_API_BASE || 'http://127.0.0.1:3191';
const OLD_ENUM = ['planned', 'registered', 'bound', 'paused', 'unbound', 'retired'];
const NEW_KEYS = [
  'gifted',
  'pending_install',
  'installed_unverified',
  'verified',
  'sampling',
  'suspended',
  'decommissioned',
];

const checks = [];

function record(id, ok, detail) {
  checks.push({ id, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id}`);
}

async function call(method, path, body) {
  const started = Date.now();
  const res = await fetch(`${base}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return {
    method,
    path,
    status: res.status,
    ms: Date.now() - started,
    body: json ?? text.slice(0, 2000),
  };
}

const log = [];

const demo = await call('GET', '/api/device-perspective?space=demo');
log.push(demo);
const demoBody = demo.body;
const text = JSON.stringify(demoBody);
const oldHits = OLD_ENUM.filter((name) => new RegExp(`"${name}"`).test(text));
record('RESKIN-003.demo-status', demo.status === 200, { status: demo.status });
record(
  'RESKIN-003.statusBreakdown-keys',
  demo.status === 200 &&
    JSON.stringify(Object.keys(demoBody?.statusBreakdown ?? {}).sort()) ===
      JSON.stringify([...NEW_KEYS].sort()),
  { keys: demoBody?.statusBreakdown ? Object.keys(demoBody.statusBreakdown) : null },
);
record('RESKIN-003.no-old-enum-keys', oldHits.length === 0, { oldHits });
const coverage = demoBody?.coverage ?? {};
const runtime = demoBody?.runtime ?? {};
const quality = demoBody?.quality ?? {};
const alerts = demoBody?.alerts ?? {};
record(
  'RESKIN-003.coverage-90',
  coverage.sampling === 9 &&
    coverage.activeBinding === 10 &&
    coverage.coverageRateFormatted === '90.0%' &&
    Math.abs(Number(coverage.coverageRate) - 0.9) < 1e-9,
  coverage,
);
record(
  'RESKIN-003.online-83.3',
  runtime.online === 10 &&
    runtime.offline === 2 &&
    runtime.online + runtime.offline === 12 &&
    runtime.onlineRateFormatted === '83.3%' &&
    Math.abs(Number(runtime.onlineRate) - 10 / 12) < 1e-12,
  runtime,
);
record(
  'RESKIN-003.quality-324',
  quality.todaySamplingCount === 324 && quality.dataMissingCount === 1,
  quality,
);
record(
  'RESKIN-003.breakdown-distribution',
  demoBody?.statusBreakdown?.gifted === 1 &&
    demoBody?.statusBreakdown?.pending_install === 1 &&
    demoBody?.statusBreakdown?.installed_unverified === 1 &&
    demoBody?.statusBreakdown?.verified === 1 &&
    demoBody?.statusBreakdown?.sampling === 9 &&
    demoBody?.statusBreakdown?.suspended === 0 &&
    demoBody?.statusBreakdown?.decommissioned === 0,
  demoBody?.statusBreakdown ?? null,
);
record(
  'RESKIN-003.alerts-5-3-2',
  alerts.total === 5 && alerts.resolved === 3 && alerts.pending === 2,
  alerts,
);

const real = await call('GET', '/api/device-perspective?space=real');
log.push(real);
record(
  'RESKIN-003.real-503',
  real.status === 503 && real.body?.code === 'REAL_SOURCE_NOT_CONNECTED',
  { status: real.status, code: real.body?.code ?? null },
);

const badSpace = await call('GET', '/api/device-perspective?space=other');
log.push(badSpace);
record(
  'REGRESSION.device-unknown-space-400',
  badSpace.status === 400,
  { status: badSpace.status, code: badSpace.body?.code ?? null },
);

const ops = await call('GET', '/api/dash/hall-overview?space=demo');
log.push({ ...ops, body: { statusKeys: ops.body && typeof ops.body === 'object' ? Object.keys(ops.body) : null, space: ops.body?.space, occupied: ops.body?.metrics?.occupied ?? ops.body?.occupied ?? null } });
record('REGRESSION.ops-demo-200', ops.status === 200, { status: ops.status });

const opsReal = await call('GET', '/api/dash/hall-overview?space=real');
log.push(opsReal);
record(
  'REGRESSION.ops-real-503',
  opsReal.status === 503 && opsReal.body?.code === 'REAL_SOURCE_NOT_CONNECTED',
  { status: opsReal.status, code: opsReal.body?.code ?? null },
);

const beds = await call('GET', '/api/nurse/bed-list?space=demo');
log.push({
  method: 'GET',
  path: '/api/nurse/bed-list?space=demo',
  status: beds.status,
  count: Array.isArray(beds.body?.beds) ? beds.body.beds.length : null,
  sample: Array.isArray(beds.body?.beds)
    ? beds.body.beds.slice(0, 6).map((b) => ({
        bedNumber: b.bedNumber,
        status: b.status,
        patientId: b.patientId,
      }))
    : null,
});
record(
  'REGRESSION.nurse-beds-200',
  beds.status === 200 && Array.isArray(beds.body?.beds) && beds.body.beds.length > 0,
  { status: beds.status, count: beds.body?.beds?.length ?? null },
);

const nurseReal = await call('GET', '/api/nurse/bed-list?space=real');
log.push(nurseReal);
record(
  'REGRESSION.nurse-real-503',
  nurseReal.status === 503 && nurseReal.body?.code === 'REAL_SOURCE_NOT_CONNECTED',
  { status: nurseReal.status, code: nurseReal.body?.code ?? null },
);

const nurseError = await call('GET', '/api/nurse/bed-list?space=demo&scenario=error');
log.push(nurseError);
record(
  'REGRESSION.nurse-scenario-error-503',
  nurseError.status === 503,
  { status: nurseError.status, code: nurseError.body?.code ?? null },
);

async function switchOnce(password, tag) {
  const row = await call('POST', '/api/switch-perspective', {
    password,
    targetPerspective: 'device',
  });
  log.push({ tag, ...row });
  return row;
}

const swOk = await switchOnce('demo123', 'switch-ok');
record(
  'REGRESSION.switch-200',
  swOk.status === 200,
  { status: swOk.status, body: swOk.body },
);
const swBad = await switchOnce('wrong-password', 'switch-bad');
record(
  'REGRESSION.switch-403',
  swBad.status === 403 && swBad.body?.code === 'SWITCH_PASSWORD_INVALID',
  { status: swBad.status, code: swBad.body?.code ?? null },
);

const limitStatuses = [];
for (let i = 0; i < 6; i += 1) {
  const row = await switchOnce(`bad-${i}`, `switch-limit-${i}`);
  limitStatuses.push(row.status);
}
record(
  'REGRESSION.switch-429',
  limitStatuses.includes(429),
  { statuses: limitStatuses },
);

const out = {
  base,
  generatedAt: new Date().toISOString(),
  summary: {
    total: checks.length,
    pass: checks.filter((c) => c.ok).length,
    fail: checks.filter((c) => !c.ok).length,
  },
  checks,
  log,
};

const outFile = process.argv[2];
if (!outFile) {
  console.error('missing output path');
  process.exit(2);
}
const { writeFileSync } = await import('node:fs');
writeFileSync(outFile, `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out.summary));
if (out.summary.fail > 0) process.exitCode = 1;
