/**
 * DASH-MERGED-POSTDELIVERY-AUDIT-001 / 20261015-075638-kimi-k3-independent-audit
 * Independent ADMISSION probe (DASH-HALL-ADMISSION-001~003).
 *
 * Written from scratch by the independent audit session against the frozen
 * task package (DASH-HALL-ADMISSION-2026-10-14-v1.0) and the current source.
 * Runs against the REAL source modules under audit (not implementation logs).
 *
 * Execution:
 *   npx vitest run docs/reference/audits/DASH-MERGED-POSTDELIVERY-AUDIT-001/20261015-075638-kimi-k3-independent-audit/evidence/scripts/admission-independent-audit.test.ts
 */
import { describe, expect, it } from 'vitest';
import {
  createDemoHallOverviewProvider,
  createHallOverviewController,
  createRealHallOverviewProvider,
  projectSaasRoomState,
} from '../../../../../../../src/features/hall-overview/index.ts';

const baseTime = 1776000000000;

/** saas GET /api/v1/admission/room-state success-body shape used by the contract. */
function roomStateBody(
  beds: { totalBeds: number; occupied: number; vacant: number; reserved: number },
  extra: Record<string, unknown> = {}
) {
  return {
    ok: true,
    data: {
      totalBeds: beds.totalBeds,
      occupied: beds.occupied,
      vacant: beds.vacant,
      reserved: beds.reserved,
      occupancyRate: beds.totalBeds === 0 ? null : beds.occupied / beds.totalBeds,
      floors: [
        {
          floorId: 'floor-1',
          beds: [
            { bedId: 'bed-1', displayNumber: '1-01', profileId: 'p-1', displayName: '测试' },
          ],
        },
      ],
      ...extra,
    },
  };
}

function assertNoLeakedFields(value: unknown) {
  const json = JSON.stringify(value);
  for (const token of [
    'occupancyRate',
    'floors',
    'floorId',
    'bedId',
    'profileId',
    'displayName',
    'displayNumber',
    'occupiedBy',
    'isDemo',
  ]) {
    expect(json.includes(token)).toBe(false);
  }
}

describe('independent ADMISSION audit (DASH-HALL-ADMISSION-2026-10-14-v1.0)', () => {
  it('001: 3/1/1/1 with floors projects to a hall-ops/1 demo snapshot without leaks', () => {
    const result = projectSaasRoomState(roomStateBody({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }), {
      now: () => baseTime,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('expected ok');
    const s = result.snapshot;
    expect(s.schemaVersion).toBe('hall-ops/1');
    expect(s.space).toBe('demo');
    expect(s.institutionLabel).toBe('示例养老机构');
    expect(s.beds).toEqual({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 });
    expect(s.beds.occupied + s.beds.vacant + s.beds.reserved).toBe(s.beds.totalBeds);
    expect(s.generatedAt).toBe(new Date(baseTime).toISOString());
    expect(s.validUntil).toBe(new Date(baseTime + 5 * 60 * 1000).toISOString());
    assertNoLeakedFields(s);
  });

  it('002: 4/1/2/1 keeps small-sample protection on the existing controller (rate null)', async () => {
    const projected = projectSaasRoomState(roomStateBody({ totalBeds: 4, occupied: 1, vacant: 2, reserved: 1 }), {
      now: () => baseTime,
    });
    expect(projected.ok).toBe(true);
    if (!projected.ok) throw new Error('expected ok');
    assertNoLeakedFields(projected.snapshot);

    const controller = createHallOverviewController({
      loadOverview: async () => ({ kind: 'snapshot', snapshot: projected.snapshot }),
      now: () => baseTime,
    });
    await controller.load('demo');
    const state = controller.getState();
    controller.dispose();

    expect(state.status).toBe('ready');
    expect(state.snapshot?.beds).toEqual({ totalBeds: 4, occupied: 1, vacant: 2, reserved: 1 });
    expect(state.occupancyRate).toBeNull();
    expect(state.isProtected).toBe(true);
    expect(state.protectionReason).toBe('small-sample');
  });

  it('002: 0/0/0/0 projects and the existing controller marks totalBeds=0 as empty', async () => {
    const projected = projectSaasRoomState(roomStateBody({ totalBeds: 0, occupied: 0, vacant: 0, reserved: 0 }), {
      now: () => baseTime,
    });
    expect(projected.ok).toBe(true);
    if (!projected.ok) throw new Error('expected ok');

    const controller = createHallOverviewController({
      loadOverview: async () => ({ kind: 'snapshot', snapshot: projected.snapshot }),
      now: () => baseTime,
    });
    await controller.load('demo');
    const state = controller.getState();
    controller.dispose();

    expect(state.status).toBe('empty');
    expect(state.snapshot?.beds).toEqual({ totalBeds: 0, occupied: 0, vacant: 0, reserved: 0 });
    expect(state.occupancyRate).toBeNull();
  });

  it('003: missing fields / negatives / non-integers / broken conservation all fail without snapshot', () => {
    const cases: unknown[] = [
      { ok: true, data: { totalBeds: 3, occupied: 1, vacant: 1, occupancyRate: 1 / 3 } }, // missing reserved
      { ok: true, data: { totalBeds: 3, occupied: 1, vacant: 1, reserved: undefined, occupancyRate: 1 / 3 } },
      { ok: true, data: { totalBeds: 3, occupied: -1, vacant: 3, reserved: 1, occupancyRate: null } }, // negative
      { ok: true, data: { totalBeds: 3, occupied: 1.5, vacant: 0.5, reserved: 1, occupancyRate: 0.5 } }, // non-integer
      { ok: true, data: { totalBeds: 3, occupied: 1, vacant: 1, reserved: 0, occupancyRate: 1 / 3 } }, // 1+1+0 != 3
    ];
    for (const payload of cases) {
      const result = projectSaasRoomState(payload, { now: () => baseTime });
      expect(result).toEqual({ ok: false });
      expect(JSON.stringify(result)).not.toContain('totalBeds');
    }
  });

  it('003: success-shaped bodies carrying isDemo or space fail', () => {
    const base = roomStateBody({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 });
    for (const payload of [
      { ...base, data: { ...base.data, isDemo: false } },
      { ...base, data: { ...base.data, space: 'demo' } },
      { ...base, isDemo: true },
      { ...base, space: 'real' },
    ]) {
      expect(projectSaasRoomState(payload, { now: () => baseTime })).toEqual({ ok: false });
    }
  });

  it('003: saas error envelope and beds-detail payload fail', () => {
    expect(
      projectSaasRoomState(
        { ok: false, error: { code: 'UNAUTHENTICATED', message: '会话无效', retryable: false } },
        { now: () => baseTime }
      )
    ).toEqual({ ok: false });
    expect(
      projectSaasRoomState(
        {
          ok: true,
          data: [
            { bedId: 'bed-occ', displayNumber: '1-01', occupiedByProfileId: 'p-1', displayName: '甲' },
          ],
        },
        { now: () => baseTime }
      )
    ).toEqual({ ok: false });
  });

  it('003: demo 40/24/12/4 and real not-connected paths do not roll back', async () => {
    const demo = await createDemoHallOverviewProvider({ now: () => baseTime })('demo');
    expect(demo).toEqual({
      kind: 'snapshot',
      snapshot: {
        schemaVersion: 'hall-ops/1',
        space: 'demo',
        institutionLabel: '示例养老机构',
        snapshotId: `SIM-INSTITUTION-001-${baseTime}`,
        generatedAt: new Date(baseTime).toISOString(),
        validUntil: new Date(baseTime + 5 * 60 * 1000).toISOString(),
        beds: { totalBeds: 40, occupied: 24, vacant: 12, reserved: 4 },
      },
    });

    const real = await createRealHallOverviewProvider()('real');
    expect(real).toEqual({ kind: 'not-connected' });

    // The REAL_SOURCE_NOT_CONNECTED envelope must never be projected into a bed snapshot.
    expect(
      projectSaasRoomState(
        { kind: 'not-connected', code: 'REAL_SOURCE_NOT_CONNECTED', requestId: 'x' },
        { now: () => baseTime }
      )
    ).toEqual({ ok: false });
  });
});
