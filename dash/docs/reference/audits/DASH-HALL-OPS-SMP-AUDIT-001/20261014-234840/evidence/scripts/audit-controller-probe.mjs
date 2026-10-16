/**
 * DASH-HALL-OPS-SMP-AUDIT-001 independent controller probe.
 * Imports the public controller and drives it with this session's local API.
 * Does not execute implementation handoff scripts.
 */
import { writeFileSync } from 'node:fs';
import { createHallOverviewController, createHttpHallOverviewProvider } from '../../../../../../../src/features/hall-overview/index.ts';

const BASE = process.env.AUDIT_API_BASE || 'http://127.0.0.1:3188';
const OUT = process.env.AUDIT_CONTROLLER_OUT;

function boundFetch(baseUrl) {
  return async (input, init) => {
    const raw = typeof input === 'string' ? input : input.url;
    const url = raw.startsWith('/') ? `${baseUrl}${raw}` : raw;
    return fetch(url, init);
  };
}

async function loadScenario(scenario, space = 'demo') {
  const provider = createHttpHallOverviewProvider({
    fetchImpl: boundFetch(BASE),
    scenario: scenario === 'standard' ? undefined : scenario,
  });
  const controller = createHallOverviewController({ loadOverview: provider });
  await controller.load(space);
  const state = controller.getState();
  controller.dispose();
  return state;
}

const checks = [];
function rec(id, ok, detail) {
  checks.push({ id, ok, detail });
}

const standard = await loadScenario('standard');
rec(
  'CTL-STANDARD',
  standard.status === 'ready' &&
    standard.occupancyRate === 0.6 &&
    standard.isProtected !== true &&
    standard.snapshot?.beds?.occupied === 24 &&
    standard.trend?.window === '7d' &&
    standard.trend?.points?.length === 7 &&
    standard.trend.points.every((p) => p.occupancyRate === p.occupied / 40),
  {
    status: standard.status,
    occupancyRate: standard.occupancyRate,
    isProtected: standard.isProtected ?? null,
    beds: standard.snapshot?.beds ?? null,
    points: standard.trend?.points ?? null,
    validityMs: standard.trend
      ? Date.parse(standard.trend.validUntil) - Date.parse(standard.trend.generatedAt)
      : null,
  }
);

const small = await loadScenario('small-sample');
rec(
  'CTL-SMALL-SAMPLE',
  small.status === 'ready' &&
    small.occupancyRate === null &&
    small.isProtected === true &&
    small.protectionReason === 'small-sample' &&
    small.snapshot?.beds?.totalBeds === 40 &&
    small.snapshot?.beds?.occupied === 3 &&
    small.snapshot?.beds?.vacant === 35 &&
    small.snapshot?.beds?.reserved === 2 &&
    small.trend?.points?.some((p) => p.occupied === 3 && p.occupancyRate === null) &&
    small.trend?.points?.some((p) => p.occupied === 0 && p.occupancyRate === 0),
  {
    status: small.status,
    occupancyRate: small.occupancyRate,
    isProtected: small.isProtected ?? null,
    protectionReason: small.protectionReason ?? null,
    beds: small.snapshot?.beds ?? null,
    points: small.trend?.points ?? null,
  }
);

const empty = await loadScenario('empty');
rec(
  'CTL-EMPTY',
  empty.status === 'empty' &&
    empty.occupancyRate === null &&
    empty.isProtected !== true &&
    empty.snapshot?.beds?.totalBeds === 0 &&
    empty.trend?.points?.every((p) => p.occupancyRate === null),
  { status: empty.status, occupancyRate: empty.occupancyRate, beds: empty.snapshot?.beds ?? null }
);

const expired = await loadScenario('expired');
rec(
  'CTL-EXPIRED',
  expired.status === 'expired' &&
    expired.occupancyRate === 0.6 &&
    expired.isProtected !== true &&
    expired.trend?.points?.length === 7 &&
    expired.snapshot?.beds?.occupied === 24,
  {
    status: expired.status,
    occupancyRate: expired.occupancyRate,
    isProtected: expired.isProtected ?? null,
    points: expired.trend?.points?.length ?? null,
    beds: expired.snapshot?.beds ?? null,
  }
);

const invalid = await loadScenario('invalid');
rec(
  'CTL-INVALID',
  invalid.status === 'invalid-data' && invalid.snapshot === null && invalid.occupancyRate === null && !('trend' in invalid),
  invalid
);

const errorState = await loadScenario('error');
rec(
  'CTL-ERROR',
  errorState.status === 'error' && errorState.snapshot === null && !('trend' in errorState),
  errorState
);

const real = await loadScenario(undefined, 'real');
rec(
  'CTL-REAL',
  real.space === 'real' &&
    real.status === 'not-connected' &&
    real.snapshot === null &&
    real.occupancyRate === null &&
    !('trend' in real),
  real
);

const protectedTrend = await loadScenario('trend-protected');
rec(
  'CTL-TREND-PROTECTED',
  protectedTrend.status === 'ready' &&
    protectedTrend.occupancyRate === null &&
    protectedTrend.isProtected === true &&
    protectedTrend.trend?.points?.length === 7 &&
    protectedTrend.trend.points.every((p) => p.occupancyRate === null),
  {
    status: protectedTrend.status,
    occupancyRate: protectedTrend.occupancyRate,
    points: protectedTrend.trend?.points ?? null,
  }
);

// Boundary counterexamples are not in the frozen demo feed.
// Drive the public controller with hand-built snapshots so occupied=0 and occupied=5 are actually observed.
function snapshotResult(beds, occupiedSeries, times) {
  const now = Date.parse('2026-10-14T12:00:00+08:00');
  const generatedAt = times?.generatedAt ?? now;
  const validUntil = times?.validUntil ?? generatedAt + 300000;
  const points = occupiedSeries.map((occupied, index) => {
    const ms = generatedAt - (occupiedSeries.length - 1 - index) * 86400000;
    const d = new Date(ms + 8 * 3600000);
    const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    let occupancyRate = occupied / beds.totalBeds;
    if (beds.totalBeds === 0 || (occupied > 0 && occupied < 5)) occupancyRate = null;
    return { date, occupied, occupancyRate };
  });
  return {
    kind: 'snapshot',
    snapshot: {
      schemaVersion: 'hall-ops/1',
      space: 'demo',
      institutionLabel: 'audit-boundary',
      snapshotId: 'AUDIT-BOUNDARY',
      generatedAt: new Date(generatedAt).toISOString(),
      validUntil: new Date(validUntil).toISOString(),
      beds,
      trend: {
        window: '7d',
        points,
        generatedAt: new Date(generatedAt).toISOString(),
        validUntil: new Date(generatedAt + 300000).toISOString(),
      },
    },
  };
}

async function loadSynthetic(result, nowMs) {
  const controller = createHallOverviewController({
    loadOverview: async () => result,
    now: () => nowMs,
  });
  await controller.load('demo');
  const state = controller.getState();
  controller.dispose();
  return state;
}

const boundaryNow = Date.parse('2026-10-14T12:00:00+08:00');
const zero = await loadSynthetic(
  snapshotResult({ totalBeds: 40, occupied: 0, vacant: 40, reserved: 0 }, [0, 0, 0, 0, 0, 0, 0]),
  boundaryNow
);
rec(
  'CTL-OCCUPIED-0',
  zero.status === 'ready' && zero.occupancyRate === 0 && zero.isProtected !== true,
  { status: zero.status, occupancyRate: zero.occupancyRate, isProtected: zero.isProtected ?? null }
);

const five = await loadSynthetic(
  snapshotResult({ totalBeds: 40, occupied: 5, vacant: 35, reserved: 0 }, [5, 5, 5, 5, 5, 5, 5]),
  boundaryNow
);
rec(
  'CTL-OCCUPIED-5',
  five.status === 'ready' && five.occupancyRate === 0.125 && five.isProtected !== true,
  { status: five.status, occupancyRate: five.occupancyRate, isProtected: five.isProtected ?? null }
);

const tc02 = await loadSynthetic(
  snapshotResult({ totalBeds: 100, occupied: 85, vacant: 10, reserved: 5 }, [85, 85, 85, 85, 85, 85, 85]),
  boundaryNow
);
rec(
  'CTL-TC-OCC-02',
  tc02.status === 'ready' && tc02.occupancyRate === 0.85 && tc02.isProtected !== true,
  { status: tc02.status, occupancyRate: tc02.occupancyRate }
);

const expiredProtected = await loadSynthetic(
  snapshotResult(
    { totalBeds: 40, occupied: 3, vacant: 35, reserved: 2 },
    [3, 3, 3, 3, 3, 3, 3],
    { generatedAt: boundaryNow - 600000, validUntil: boundaryNow - 60000 }
  ),
  boundaryNow
);
rec(
  'CTL-EXPIRED-SMALL-SAMPLE',
  expiredProtected.status === 'expired' &&
    expiredProtected.occupancyRate === null &&
    expiredProtected.isProtected === true &&
    expiredProtected.protectionReason === 'small-sample' &&
    expiredProtected.trend?.points?.length === 7,
  {
    status: expiredProtected.status,
    occupancyRate: expiredProtected.occupancyRate,
    isProtected: expiredProtected.isProtected ?? null,
    protectionReason: expiredProtected.protectionReason ?? null,
  }
);

const faultController = createHallOverviewController({
  loadOverview: async () => {
    throw new Error('audit injected feed failure');
  },
  now: () => boundaryNow,
});
await faultController.load('demo');
const faultState = faultController.getState();
faultController.dispose();
rec(
  'CTL-FEED-THROW',
  faultState.status === 'error' && faultState.snapshot === null && !('trend' in faultState),
  faultState
);

const out = {
  probe: 'audit-controller-probe',
  writtenBy: 'DASH-HALL-OPS-SMP-AUDIT-001 session 20261014-234840',
  base: BASE,
  runAt: new Date().toISOString(),
  failures: checks.filter((c) => !c.ok).length,
  checks,
};
if (OUT) writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ failures: out.failures, checks: checks.map((c) => ({ id: c.id, ok: c.ok })) }, null, 2));
if (out.failures > 0) process.exitCode = 1;
