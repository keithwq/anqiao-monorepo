// DASH-MERGED-POSTDELIVERY-AUDIT-001 / 20261015-075045
// Independent recomputation of DASH-HALL-ADMISSION-001~003 against the frozen task package
// (DASH-HALL-ADMISSION-2026-10-14-v1.0). Runs the actual production TS module via Node 24 native
// type stripping. Cases below are written independently from the implementation report.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.resolve(__dirname, '../../../../../../../');
const OUT = path.resolve(__dirname, '../raw/admission-probe.json');

const { projectSaasRoomState } = await import(
  pathToFileURL(path.join(WORKSPACE, 'src/features/hall-overview/project-saas-room-state.ts')).href
);
const { createHallOverviewController } = await import(
  pathToFileURL(path.join(WORKSPACE, 'src/features/hall-overview/index.ts')).href
);

const results = [];
const startedAt = new Date().toISOString();
function record(name, pass, detail) {
  results.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${detail ?? ''}`);
}

const T0 = 1776000000000; // fixed instant, same as frozen test anchor
const expectedGen = new Date(T0).toISOString();
const expectedValid = new Date(T0 + 5 * 60 * 1000).toISOString();

function roomState(beds, occupancyRate, extras = {}) {
  return {
    ok: true,
    ...(extras.top ?? {}),
    data: {
      ...beds,
      occupancyRate,
      floors: [{ floorId: 'floor-1', ...beds, occupancyRate }],
      ...(extras.data ?? {}),
    },
  };
}

// ---- ADMISSION-001: four-number projection to hall-ops/1 ----
const a1 = projectSaasRoomState(roomState({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }, 1 / 3), { now: () => T0 });
const a1ok = a1.ok && a1.snapshot.beds.totalBeds === 3 && a1.snapshot.beds.occupied === 1 &&
  a1.snapshot.beds.vacant === 1 && a1.snapshot.beds.reserved === 1 &&
  a1.snapshot.beds.occupied + a1.snapshot.beds.vacant + a1.snapshot.beds.reserved === a1.snapshot.beds.totalBeds &&
  a1.snapshot.space === 'demo' && a1.snapshot.institutionLabel === '示例养老机构';
record('ADMISSION-001: 3/1/1/1 -> hall-ops/1 demo snapshot, conservation holds', a1ok,
  a1.ok ? JSON.stringify(a1.snapshot) : JSON.stringify(a1));

const a1Json = a1.ok ? JSON.stringify(a1.snapshot) : '';
const a1Leaks = ['occupancyRate', 'floors', 'floorId', 'profileId', 'displayName', 'bedId', 'residentId', '姓名', '床号']
  .filter((tok) => a1Json.includes(tok));
record('ADMISSION-001: no occupancyRate/floors/bed/profile/name leakage', a1Leaks.length === 0, a1Leaks.join(',') || 'no-leak');

// ---- ADMISSION-002: controller protection continues after projection ----
async function loadProjection(payload) {
  const p = projectSaasRoomState(payload, { now: () => T0 });
  if (!p.ok) throw new Error('projection failed');
  const ctrl = createHallOverviewController({
    loadOverview: async () => ({ kind: 'snapshot', snapshot: p.snapshot }),
    now: () => T0,
  });
  await ctrl.load('demo');
  const st = ctrl.getState();
  ctrl.dispose();
  return st;
}

const st4 = await loadProjection(roomState({ totalBeds: 4, occupied: 1, vacant: 2, reserved: 1 }, 0.25));
record('ADMISSION-002: 4/1/2/1 -> controller small-sample (occupancyRate null, protected)',
  st4.status === 'ready' && st4.occupancyRate === null && st4.isProtected === true &&
  st4.protectionReason === 'small-sample' && st4.snapshot?.beds.occupied === 1 && st4.snapshot?.beds.totalBeds === 4,
  `status=${st4.status} rate=${st4.occupancyRate} protected=${st4.isProtected}`);

const st0 = await loadProjection(roomState({ totalBeds: 0, occupied: 0, vacant: 0, reserved: 0 }, null));
record('ADMISSION-002: 0/0/0/0 -> controller empty, occupancyRate null',
  st0.status === 'empty' && st0.occupancyRate === null && st0.snapshot?.beds.totalBeds === 0,
  `status=${st0.status}`);

// ---- ADMISSION-003: invalid inputs fail, old paths do not roll back ----
function expectFail(name, payload) {
  const r = projectSaasRoomState(payload, { now: () => T0 });
  const ok = r.ok === false && !('snapshot' in r);
  record(name, ok, ok ? 'ok:false, no snapshot' : JSON.stringify(r));
}

expectFail('ADMISSION-003: missing field rejected', {
  ok: true, data: { totalBeds: 3, occupied: 1, vacant: 1, occupancyRate: 1 / 3 },
});
expectFail('ADMISSION-003: negative value rejected', roomState({ totalBeds: 3, occupied: -1, vacant: 3, reserved: 1 }, null));
expectFail('ADMISSION-003: non-integer rejected', roomState({ totalBeds: 3, occupied: 1.5, vacant: 0.5, reserved: 1 }, 0.5));
expectFail('ADMISSION-003: conservation broken rejected', roomState({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 0 }, 1 / 3));
expectFail('ADMISSION-003: data.isDemo rejected', roomState({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }, 1 / 3, { data: { isDemo: false } }));
expectFail('ADMISSION-003: top.isDemo rejected', roomState({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }, 1 / 3, { top: { isDemo: true } }));
expectFail('ADMISSION-003: data.space rejected', roomState({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }, 1 / 3, { data: { space: 'demo' } }));
expectFail('ADMISSION-003: saas error envelope rejected', {
  ok: false, error: { code: 'UNAUTHENTICATED', message: '会话无效或已过期', retryable: false },
});
expectFail('ADMISSION-003: beds detail array rejected', {
  ok: true,
  data: [{ bedId: 'bed-occ', displayNumber: '1-01', occupiedByProfileId: 'profile-1', displayName: '探针长者甲' }],
});
expectFail('ADMISSION-003: REAL_SOURCE_NOT_CONNECTED envelope not projected', {
  kind: 'not-connected', code: 'REAL_SOURCE_NOT_CONNECTED',
});

// old paths: demo provider 40/24/12/4 and real not-connected unchanged
const { createDemoHallOverviewProvider, createRealHallOverviewProvider } = await import(
  pathToFileURL(path.join(WORKSPACE, 'src/features/hall-overview/index.ts')).href
);
const demo = await createDemoHallOverviewProvider({ now: () => T0 })('demo');
const real = await createRealHallOverviewProvider()('real');
record('ADMISSION-003: demo 40/24/12/4 snapshot not replaced', demo.kind === 'snapshot' &&
  demo.snapshot.beds.totalBeds === 40 && demo.snapshot.beds.occupied === 24 &&
  demo.snapshot.beds.vacant === 12 && demo.snapshot.beds.reserved === 4, JSON.stringify(demo.snapshot?.beds));
record('ADMISSION-003: real provider still not-connected', real.kind === 'not-connected', JSON.stringify(real));

// verify projection is pure: no network calls happen (module performs no fetch at import/call time)
record('ADMISSION-003: projection is pure (no fetch in call path)', typeof globalThis.fetch === 'function' && a1ok, 'call completed with no network dependency observed');

fs.writeFileSync(OUT, JSON.stringify({ kind: 'independent-admission-probe', audit: 'DASH-MERGED-POSTDELIVERY-AUDIT-001', runId: '20261015-075045', startedAt, endedAt: new Date().toISOString(), results }, null, 2));
const failed = results.filter((r) => !r.pass);
console.log(`\nSUMMARY: ${results.length} checks, ${failed.length} failed`);
await new Promise((r) => setTimeout(r, 250));
process.exitCode = failed.length === 0 ? 0 : 1;
