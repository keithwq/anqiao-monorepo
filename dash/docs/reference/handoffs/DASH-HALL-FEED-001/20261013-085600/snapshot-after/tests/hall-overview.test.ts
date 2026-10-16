import { describe, it, expect, vi } from 'vitest';
import {
  createHallOverviewController,
  createDemoHallOverviewProvider,
  createRealHallOverviewProvider,
  type HallOverviewState,
} from '../src/features/hall-overview/index.ts';

describe('Hall Overview Public Contract & Behaviors (DASH-HALL-OPS-2026-10-12-v1.0)', () => {
  const baseTime = 1776000000000;

  describe('DASH-HALL-OVERVIEW-001: Initial state & Synthetic Demo Baseline', () => {
    it('initializes with demo/loading/null/null and immediately emits to new subscribers', () => {
      const controller = createHallOverviewController({
        loadOverview: async () => ({ kind: 'not-connected' }),
        now: () => baseTime,
      });

      expect(controller.getState()).toEqual({
        space: 'demo',
        status: 'loading',
        snapshot: null,
        occupancyRate: null,
      });

      const recorded: HallOverviewState[] = [];
      const unsub = controller.subscribe((s) => recorded.push(s));
      expect(recorded).toHaveLength(1);
      expect(recorded[0]).toEqual({
        space: 'demo',
        status: 'loading',
        snapshot: null,
        occupancyRate: null,
      });
      unsub();
      controller.dispose();
    });

    it('loads synthetic institution 示例养老机构 with 4-card snapshot and 60.0% rate', async () => {
      const provider = createDemoHallOverviewProvider({ now: () => baseTime });
      const controller = createHallOverviewController({
        loadOverview: provider,
        now: () => baseTime,
      });

      await controller.load('demo');
      const state = controller.getState();

      expect(state.space).toBe('demo');
      expect(state.status).toBe('ready');
      expect(state.occupancyRate).toBe(0.6);
      expect(state.snapshot).toEqual({
        schemaVersion: 'hall-ops/1',
        space: 'demo',
        institutionLabel: '示例养老机构',
        snapshotId: `SIM-INSTITUTION-001-${baseTime}`,
        generatedAt: new Date(baseTime).toISOString(),
        validUntil: new Date(baseTime + 5 * 60 * 1000).toISOString(),
        beds: {
          totalBeds: 40,
          occupied: 24,
          vacant: 12,
          reserved: 4,
        },
      });
      controller.dispose();
    });
  });

  describe('DASH-HALL-OVERVIEW-002: Mathematical calculations & Schema Invariants', () => {
    it('calculates 60.0% for 40/24/12/4', async () => {
      const controller = createHallOverviewController({
        loadOverview: async () => ({
          kind: 'snapshot',
          snapshot: {
            schemaVersion: 'hall-ops/1',
            space: 'demo',
            institutionLabel: '示例养老机构',
            snapshotId: 'TEST-01',
            generatedAt: new Date(baseTime).toISOString(),
            validUntil: new Date(baseTime + 60000).toISOString(),
            beds: { totalBeds: 40, occupied: 24, vacant: 12, reserved: 4 },
          },
        }),
        now: () => baseTime,
      });

      await controller.load('demo');
      const s = controller.getState();
      expect(s.status).toBe('ready');
      expect(s.occupancyRate).toBe(0.6);
      controller.dispose();
    });

    it('yields empty status and null occupancyRate for 0/0/0/0 beds', async () => {
      const controller = createHallOverviewController({
        loadOverview: async () => ({
          kind: 'snapshot',
          snapshot: {
            schemaVersion: 'hall-ops/1',
            space: 'demo',
            institutionLabel: '示例养老机构',
            snapshotId: 'TEST-02',
            generatedAt: new Date(baseTime).toISOString(),
            validUntil: new Date(baseTime + 60000).toISOString(),
            beds: { totalBeds: 0, occupied: 0, vacant: 0, reserved: 0 },
          },
        }),
        now: () => baseTime,
      });

      await controller.load('demo');
      const s = controller.getState();
      expect(s.status).toBe('empty');
      expect(s.occupancyRate).toBeNull();
      expect(s.snapshot?.beds.totalBeds).toBe(0);
      controller.dispose();
    });

    it('rejects sum mismatch (occupied+vacant+reserved != totalBeds) into invalid-data', async () => {
      const controller = createHallOverviewController({
        loadOverview: async () => ({
          kind: 'snapshot',
          snapshot: {
            schemaVersion: 'hall-ops/1',
            space: 'demo',
            institutionLabel: '示例养老机构',
            snapshotId: 'TEST-03',
            generatedAt: new Date(baseTime).toISOString(),
            validUntil: new Date(baseTime + 60000).toISOString(),
            beds: { totalBeds: 40, occupied: 24, vacant: 12, reserved: 5 }, // sum is 41
          },
        }),
        now: () => baseTime,
      });

      await controller.load('demo');
      const s = controller.getState();
      expect(s.status).toBe('invalid-data');
      expect(s.snapshot).toBeNull();
      expect(s.occupancyRate).toBeNull();
      controller.dispose();
    });

    it('rejects negative numbers, non-integers, missing fields into invalid-data', async () => {
      const badCases = [
        { totalBeds: -10, occupied: 0, vacant: 0, reserved: -10 },
        { totalBeds: 40, occupied: 24.5, vacant: 11.5, reserved: 4 },
        { totalBeds: 40, occupied: 24, vacant: 16 }, // missing reserved
      ];

      for (const beds of badCases) {
        const controller = createHallOverviewController({
          loadOverview: async () => ({
            kind: 'snapshot',
            snapshot: {
              schemaVersion: 'hall-ops/1',
              space: 'demo',
              institutionLabel: '示例养老机构',
              snapshotId: 'TEST-BAD',
              generatedAt: new Date(baseTime).toISOString(),
              validUntil: new Date(baseTime + 60000).toISOString(),
              beds,
            },
          }),
          now: () => baseTime,
        });

        await controller.load('demo');
        const s = controller.getState();
        expect(s.status).toBe('invalid-data');
        expect(s.snapshot).toBeNull();
        controller.dispose();
      }
    });

    it('rejects future snapshot (generatedAt > now) and inverted dates (validUntil < generatedAt)', async () => {
      // Future snapshot
      const futureController = createHallOverviewController({
        loadOverview: async () => ({
          kind: 'snapshot',
          snapshot: {
            schemaVersion: 'hall-ops/1',
            space: 'demo',
            institutionLabel: '示例养老机构',
            snapshotId: 'TEST-FUTURE',
            generatedAt: new Date(baseTime + 60000).toISOString(),
            validUntil: new Date(baseTime + 120000).toISOString(),
            beds: { totalBeds: 10, occupied: 5, vacant: 5, reserved: 0 },
          },
        }),
        now: () => baseTime,
      });
      await futureController.load('demo');
      expect(futureController.getState().status).toBe('invalid-data');
      futureController.dispose();

      // Inverted dates
      const invertedController = createHallOverviewController({
        loadOverview: async () => ({
          kind: 'snapshot',
          snapshot: {
            schemaVersion: 'hall-ops/1',
            space: 'demo',
            institutionLabel: '示例养老机构',
            snapshotId: 'TEST-INVERTED',
            generatedAt: new Date(baseTime).toISOString(),
            validUntil: new Date(baseTime - 1000).toISOString(),
            beds: { totalBeds: 10, occupied: 5, vacant: 5, reserved: 0 },
          },
        }),
        now: () => baseTime,
      });
      await invertedController.load('demo');
      expect(invertedController.getState().status).toBe('invalid-data');
      invertedController.dispose();
    });
  });

  describe('DASH-HALL-OVERVIEW-003: Real Space Isolation & Non-fallback', () => {
    it('clears demo on switching to real and never falls back to demo on real failure or bad data', async () => {
      let failReal = false;
      const demoProvider = createDemoHallOverviewProvider({ now: () => baseTime });
      const realProvider = createRealHallOverviewProvider();

      const controller = createHallOverviewController({
        loadOverview: async (space, ctx) => {
          if (space === 'demo') return demoProvider(space, ctx);
          if (failReal) throw new Error('Real network down');
          return realProvider(space, ctx);
        },
        now: () => baseTime,
      });

      // 1. Load demo first
      await controller.load('demo');
      expect(controller.getState().status).toBe('ready');
      expect(controller.getState().snapshot?.beds.totalBeds).toBe(40);

      // 2. Switch to real
      await controller.load('real');
      expect(controller.getState()).toEqual({
        space: 'real',
        status: 'not-connected',
        snapshot: null,
        occupancyRate: null,
      });

      // 3. Real fails -> stays in error, never reverts to demo
      failReal = true;
      await controller.load('real');
      expect(controller.getState()).toEqual({
        space: 'real',
        status: 'error',
        snapshot: null,
        occupancyRate: null,
      });
      controller.dispose();
    });

    it('rejects provider responses with space mismatch', async () => {
      const controller = createHallOverviewController({
        loadOverview: async () => ({
          kind: 'snapshot',
          snapshot: {
            schemaVersion: 'hall-ops/1',
            space: 'demo', // provider returns demo while controller asked for real
            institutionLabel: '示例养老机构',
            snapshotId: 'TEST-MISMATCH',
            generatedAt: new Date(baseTime).toISOString(),
            validUntil: new Date(baseTime + 60000).toISOString(),
            beds: { totalBeds: 10, occupied: 5, vacant: 5, reserved: 0 },
          },
        }),
        now: () => baseTime,
      });

      await controller.load('real');
      expect(controller.getState().status).toBe('invalid-data');
      expect(controller.getState().snapshot).toBeNull();
      controller.dispose();
    });
  });

  describe('DASH-HALL-OVERVIEW-004: State coverage (loading, error, empty, expired)', () => {
    it('transitions to expired immediately if received snapshot is already past validUntil', async () => {
      const controller = createHallOverviewController({
        loadOverview: async () => ({
          kind: 'snapshot',
          snapshot: {
            schemaVersion: 'hall-ops/1',
            space: 'demo',
            institutionLabel: '示例养老机构',
            snapshotId: 'TEST-EXPIRED',
            generatedAt: new Date(baseTime - 10000).toISOString(),
            validUntil: new Date(baseTime - 1000).toISOString(),
            beds: { totalBeds: 20, occupied: 10, vacant: 5, reserved: 5 },
          },
        }),
        now: () => baseTime,
      });

      await controller.load('demo');
      const s = controller.getState();
      expect(s.status).toBe('expired');
      expect(s.occupancyRate).toBe(0.5);
      expect(s.snapshot?.beds.totalBeds).toBe(20);
      controller.dispose();
    });

    it('automatically transitions from ready to expired when timer fires and notifies subscribers', async () => {
      vi.useFakeTimers();
      let currentTime = baseTime;

      const controller = createHallOverviewController({
        loadOverview: async () => ({
          kind: 'snapshot',
          snapshot: {
            schemaVersion: 'hall-ops/1',
            space: 'demo',
            institutionLabel: '示例养老机构',
            snapshotId: 'TEST-TIMER',
            generatedAt: new Date(currentTime).toISOString(),
            validUntil: new Date(currentTime + 5000).toISOString(),
            beds: { totalBeds: 20, occupied: 10, vacant: 5, reserved: 5 },
          },
        }),
        now: () => currentTime,
      });

      const states: string[] = [];
      controller.subscribe((s) => states.push(s.status));

      await controller.load('demo');
      expect(controller.getState().status).toBe('ready');

      // Advance time by 5000ms
      currentTime += 5000;
      vi.advanceTimersByTime(5000);

      expect(controller.getState().status).toBe('expired');
      expect(states).toContain('expired');

      vi.useRealTimers();
      controller.dispose();
    });

    it('handles provider throwing network rejection as error state', async () => {
      const controller = createHallOverviewController({
        loadOverview: async () => {
          throw new Error('Connection refused');
        },
        now: () => baseTime,
      });

      await controller.load('demo');
      expect(controller.getState()).toEqual({
        space: 'demo',
        status: 'error',
        snapshot: null,
        occupancyRate: null,
      });
      controller.dispose();
    });
  });

  describe('DASH-HALL-OVERVIEW-005: Concurrency, race conditions and disposal', () => {
    it('ignores stale responses from slow earlier requests when a newer request completes', async () => {
      let resolveSlow: ((val: unknown) => void) | null = null;
      const slowPromise = new Promise((res) => {
        resolveSlow = res;
      });

      const controller = createHallOverviewController({
        loadOverview: async (space) => {
          if (space === 'demo') {
            return slowPromise;
          }
          return { kind: 'not-connected' };
        },
        now: () => baseTime,
      });

      // Start slow demo request
      const p1 = controller.load('demo');
      expect(controller.getState().status).toBe('loading');

      // Immediately initiate fast real request
      const p2 = controller.load('real');
      await p2;

      expect(controller.getState().space).toBe('real');
      expect(controller.getState().status).toBe('not-connected');

      // Now slow demo promise resolves late
      resolveSlow!({
        kind: 'snapshot',
        snapshot: {
          schemaVersion: 'hall-ops/1',
          space: 'demo',
          institutionLabel: '示例养老机构',
          snapshotId: 'STALE',
          generatedAt: new Date(baseTime).toISOString(),
          validUntil: new Date(baseTime + 60000).toISOString(),
          beds: { totalBeds: 40, occupied: 24, vacant: 12, reserved: 4 },
        },
      });
      await p1;

      // State MUST NOT be overridden by stale demo response
      expect(controller.getState().space).toBe('real');
      expect(controller.getState().status).toBe('not-connected');
      expect(controller.getState().snapshot).toBeNull();

      controller.dispose();
    });

    it('ignores callbacks after dispose and clears expiration timers', async () => {
      vi.useFakeTimers();
      let resolvePending: ((val: unknown) => void) | null = null;
      const pendingPromise = new Promise((res) => {
        resolvePending = res;
      });

      const controller = createHallOverviewController({
        loadOverview: () => pendingPromise,
        now: () => baseTime,
      });

      const listener = vi.fn();
      controller.subscribe(listener);
      listener.mockClear();

      const loadPromise = controller.load('demo');
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'loading' })
      );
      listener.mockClear();

      controller.dispose();

      // Resolve pending after dispose
      resolvePending!({ kind: 'not-connected' });
      await loadPromise;

      expect(listener).not.toHaveBeenCalled();
      vi.useRealTimers();
    });
  });
});
