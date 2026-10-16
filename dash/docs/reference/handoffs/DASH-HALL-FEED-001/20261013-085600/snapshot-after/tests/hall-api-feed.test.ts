import { spawn } from 'node:child_process';
import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  createHallApiServer,
  resolveLocalApiPort,
  type HallApiHttpServer,
} from '../server/hall-api.mjs';
import {
  createHallOverviewController,
  createHttpHallOverviewProvider,
} from '../src/features/hall-overview/index.ts';

function listenOnRandomPort(
  server: HallApiHttpServer
): Promise<{ port: number; baseUrl: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('Unexpected server address'));
        return;
      }
      resolve({
        port: addr.port,
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise<void>((res, rej) => {
            server.close((err) => (err ? rej(err) : res()));
          }),
      });
    });
  });
}

function createBoundFetch(baseUrl: string): typeof fetch {
  return (input: RequestInfo | URL, init?: RequestInit) => {
    const path = typeof input === 'string' ? input : input.toString();
    return fetch(`${baseUrl}${path}`, init);
  };
}

describe('Hall Overview HTTP Feed Public Contract (DASH-HALL-FEED-2026-10-13-v1.0)', () => {
  const fixedNow = 1776000000000;
  const cleanups: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop()!;
      await fn();
    }
  });

  describe('DASH-HALL-FEED-001: Local HTTP Demo Feed & Same-Origin Provider', () => {
    it('does not auto-listen on import or creation and serves 40/24/12/4 demo snapshot with SIM-SNAPSHOT-UUID', async () => {
      const server = createHallApiServer({ now: () => fixedNow });
      expect(server.listening).toBe(false);

      const handle = await listenOnRandomPort(server);
      cleanups.push(handle.close);

      const demoRes = await fetch(`${handle.baseUrl}/api/dash/hall-overview?space=demo`);
      expect(demoRes.status).toBe(200);
      expect(demoRes.headers.get('cache-control')).toBe('no-store');
      expect(demoRes.headers.get('content-type')).toContain('application/json');
      expect(demoRes.headers.get('content-type')).toContain('charset=utf-8');

      const demoBody = (await demoRes.json()) as {
        kind: string;
        snapshot: Record<string, unknown>;
      };
      expect(demoBody.kind).toBe('snapshot');
      expect(demoBody.snapshot).toMatchObject({
        schemaVersion: 'hall-ops/1',
        space: 'demo',
        institutionLabel: '示例养老机构',
        generatedAt: new Date(fixedNow).toISOString(),
        validUntil: new Date(fixedNow + 5 * 60 * 1000).toISOString(),
        beds: {
          totalBeds: 40,
          occupied: 24,
          vacant: 12,
          reserved: 4,
        },
      });
      expect(demoBody.snapshot.snapshotId).toMatch(
        /^SIM-SNAPSHOT-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      );
    });

    it('integrates createHttpHallOverviewProvider with createHallOverviewController to yield ready and 60.0%', async () => {
      const server = createHallApiServer({ now: () => fixedNow });
      const handle = await listenOnRandomPort(server);
      cleanups.push(handle.close);

      const provider = createHttpHallOverviewProvider({
        fetchImpl: createBoundFetch(handle.baseUrl),
      });
      const controller = createHallOverviewController({
        loadOverview: provider,
        now: () => fixedNow,
      });

      await controller.load('demo');
      const state = controller.getState();
      expect(state.space).toBe('demo');
      expect(state.status).toBe('ready');
      expect(state.occupancyRate).toBe(0.6);
      expect(state.snapshot?.beds).toEqual({
        totalBeds: 40,
        occupied: 24,
        vacant: 12,
        reserved: 4,
      });
      controller.dispose();
    });
  });

  describe('DASH-HALL-FEED-002: Real Not-Connected Isolation & Request Validation', () => {
    it('switches from demo to real, clears demo snapshot, returns 503 REAL_SOURCE_NOT_CONNECTED without calling demo branch', async () => {
      const nowSpy = vi.fn(() => fixedNow);
      const server = createHallApiServer({ now: nowSpy });
      const handle = await listenOnRandomPort(server);
      cleanups.push(handle.close);

      const provider = createHttpHallOverviewProvider({
        fetchImpl: createBoundFetch(handle.baseUrl),
      });
      const controller = createHallOverviewController({
        loadOverview: provider,
        now: () => fixedNow,
      });

      await controller.load('demo');
      expect(controller.getState().status).toBe('ready');
      expect(controller.getState().snapshot?.beds.totalBeds).toBe(40);
      expect(nowSpy).toHaveBeenCalledTimes(1);

      nowSpy.mockClear();

      // Direct HTTP check on space=real
      const realRes = await fetch(`${handle.baseUrl}/api/dash/hall-overview?space=real`);
      expect(realRes.status).toBe(503);
      expect(realRes.headers.get('cache-control')).toBe('no-store');
      const realBody = (await realRes.json()) as Record<string, unknown>;
      expect(realBody).toEqual({
        kind: 'not-connected',
        code: 'REAL_SOURCE_NOT_CONNECTED',
      });
      expect('snapshot' in realBody).toBe(false);
      expect(nowSpy).not.toHaveBeenCalled();

      // Controller switch to real
      await controller.load('real');
      expect(controller.getState()).toEqual({
        space: 'real',
        status: 'not-connected',
        snapshot: null,
        occupancyRate: null,
      });
      expect(nowSpy).not.toHaveBeenCalled();
      controller.dispose();
    });

    it('rejects missing/invalid/duplicate space, unknown params (tenantId/institutionId/deviceId), non-GET, and unknown paths', async () => {
      const server = createHallApiServer({ now: () => fixedNow });
      const handle = await listenOnRandomPort(server);
      cleanups.push(handle.close);

      const badQueries = [
        '/api/dash/hall-overview',
        '/api/dash/hall-overview?space=',
        '/api/dash/hall-overview?space=prod',
        '/api/dash/hall-overview?space=demo&space=demo',
        '/api/dash/hall-overview?space=demo&space=real',
        '/api/dash/hall-overview?space=demo&tenantId=tenant-001',
        '/api/dash/hall-overview?space=demo&institutionId=inst-001',
        '/api/dash/hall-overview?space=demo&deviceId=dev-001',
        '/api/dash/hall-overview?space=real&tenantId=tenant-001',
        '/api/dash/hall-overview?space=demo&enableDemoScenarios=true',
      ];

      for (const query of badQueries) {
        const res = await fetch(`${handle.baseUrl}${query}`);
        expect(res.status, `Expected 400 for ${query}`).toBe(400);
        expect(res.headers.get('cache-control')).toBe('no-store');
        const body = (await res.json()) as Record<string, unknown>;
        expect(body).toEqual({
          kind: 'error',
          code: 'INVALID_REQUEST',
        });
        expect('snapshot' in body).toBe(false);
      }

      // Non-GET -> 405 with Allow: GET
      for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
        const res = await fetch(`${handle.baseUrl}/api/dash/hall-overview?space=demo`, {
          method,
        });
        expect(res.status).toBe(405);
        expect(res.headers.get('allow')).toBe('GET');
        expect(res.headers.get('cache-control')).toBe('no-store');
        const body = (await res.json()) as Record<string, unknown>;
        expect(body).toEqual({
          kind: 'error',
          code: 'METHOD_NOT_ALLOWED',
        });
        expect('snapshot' in body).toBe(false);
      }

      // Unknown path -> 404
      for (const unknownPath of ['/api/dash/unknown', '/api/dash/hall-overview/extra', '/health']) {
        const res = await fetch(`${handle.baseUrl}${unknownPath}`);
        expect(res.status).toBe(404);
        expect(res.headers.get('cache-control')).toBe('no-store');
        const body = (await res.json()) as Record<string, unknown>;
        expect(body).toEqual({
          kind: 'error',
          code: 'NOT_FOUND',
        });
        expect('snapshot' in body).toBe(false);
      }
    });
  });

  describe('DASH-HALL-FEED-003: Failure Modes, Demo Scenarios, Signal & Concurrency', () => {
    it('enters error without demo fallback when server is closed, returns non-JSON, generic 503, or 500', async () => {
      const server = createHallApiServer({ now: () => fixedNow });
      const handle = await listenOnRandomPort(server);

      const provider = createHttpHallOverviewProvider({
        fetchImpl: createBoundFetch(handle.baseUrl),
      });
      const controller = createHallOverviewController({
        loadOverview: provider,
        now: () => fixedNow,
      });

      // Load demo first, then close server
      await controller.load('demo');
      expect(controller.getState().status).toBe('ready');

      await handle.close();

      // Reloading demo after server stops -> error, snapshot cleared
      await controller.load('demo');
      expect(controller.getState()).toEqual({
        space: 'demo',
        status: 'error',
        snapshot: null,
        occupancyRate: null,
      });

      // Loading real after server stops -> error (not not-connected, not demo fallback)
      await controller.load('real');
      expect(controller.getState()).toEqual({
        space: 'real',
        status: 'error',
        snapshot: null,
        occupancyRate: null,
      });
      controller.dispose();

      // Non-JSON response -> error
      const nonJsonController = createHallOverviewController({
        loadOverview: createHttpHallOverviewProvider({
          fetchImpl: async () =>
            new Response('<html>502 Bad Gateway</html>', {
              status: 200,
              headers: { 'Content-Type': 'text/html' },
            }),
        }),
        now: () => fixedNow,
      });
      await nonJsonController.load('demo');
      expect(nonJsonController.getState().status).toBe('error');
      expect(nonJsonController.getState().snapshot).toBeNull();
      nonJsonController.dispose();

      // Generic 503 on real (not REAL_SOURCE_NOT_CONNECTED) -> error, NOT not-connected
      const generic503Controller = createHallOverviewController({
        loadOverview: createHttpHallOverviewProvider({
          fetchImpl: async () =>
            new Response(JSON.stringify({ kind: 'error', code: 'UPSTREAM_UNAVAILABLE' }), {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            }),
        }),
        now: () => fixedNow,
      });
      await generic503Controller.load('real');
      expect(generic503Controller.getState().status).toBe('error');
      expect(generic503Controller.getState().snapshot).toBeNull();
      generic503Controller.dispose();

      // 503 with REAL_SOURCE_NOT_CONNECTED on demo space -> error
      const demo503Controller = createHallOverviewController({
        loadOverview: createHttpHallOverviewProvider({
          fetchImpl: async () =>
            new Response(
              JSON.stringify({ kind: 'not-connected', code: 'REAL_SOURCE_NOT_CONNECTED' }),
              {
                status: 503,
                headers: { 'Content-Type': 'application/json' },
              }
            ),
        }),
        now: () => fixedNow,
      });
      await demo503Controller.load('demo');
      expect(demo503Controller.getState().status).toBe('error');
      demo503Controller.dispose();
    });

    it('rejects scenario parameter when enableDemoScenarios is false and on real space even when enabled', async () => {
      // Server with enableDemoScenarios=false (default)
      const normalServer = createHallApiServer({ now: () => fixedNow });
      const normalHandle = await listenOnRandomPort(normalServer);
      cleanups.push(normalHandle.close);

      for (const sc of ['standard', 'empty', 'expired', 'invalid', 'error']) {
        const res = await fetch(
          `${normalHandle.baseUrl}/api/dash/hall-overview?space=demo&scenario=${sc}`
        );
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({
          kind: 'error',
          code: 'INVALID_REQUEST',
        });
      }

      // Server with enableDemoScenarios=true
      const scenarioServer = createHallApiServer({
        now: () => fixedNow,
        enableDemoScenarios: true,
      });
      const scenarioHandle = await listenOnRandomPort(scenarioServer);
      cleanups.push(scenarioHandle.close);

      // real space with scenario MUST be rejected with 400
      for (const sc of ['standard', 'empty', 'expired', 'invalid', 'error']) {
        const res = await fetch(
          `${scenarioHandle.baseUrl}/api/dash/hall-overview?space=real&scenario=${sc}`
        );
        expect(res.status).toBe(400);
        expect(await res.json()).toEqual({
          kind: 'error',
          code: 'INVALID_REQUEST',
        });
      }

      // Unknown or duplicate scenario on demo -> 400
      const unknownScRes = await fetch(
        `${scenarioHandle.baseUrl}/api/dash/hall-overview?space=demo&scenario=unknown`
      );
      expect(unknownScRes.status).toBe(400);

      const dupScRes = await fetch(
        `${scenarioHandle.baseUrl}/api/dash/hall-overview?space=demo&scenario=empty&scenario=expired`
      );
      expect(dupScRes.status).toBe(400);
    });

    it('supports standard, empty, expired, invalid, and error scenarios when enableDemoScenarios is true', async () => {
      const server = createHallApiServer({
        now: () => fixedNow,
        enableDemoScenarios: true,
      });
      const handle = await listenOnRandomPort(server);
      cleanups.push(handle.close);

      const boundFetch = createBoundFetch(handle.baseUrl);

      // 1. standard
      const standardController = createHallOverviewController({
        loadOverview: createHttpHallOverviewProvider({
          fetchImpl: boundFetch,
          scenario: 'standard',
        }),
        now: () => fixedNow,
      });
      await standardController.load('demo');
      expect(standardController.getState().status).toBe('ready');
      expect(standardController.getState().occupancyRate).toBe(0.6);
      standardController.dispose();

      // 2. empty -> 0/0/0/0 -> status 'empty', occupancyRate null
      const emptyController = createHallOverviewController({
        loadOverview: createHttpHallOverviewProvider({
          fetchImpl: boundFetch,
          scenario: 'empty',
        }),
        now: () => fixedNow,
      });
      await emptyController.load('demo');
      expect(emptyController.getState().status).toBe('empty');
      expect(emptyController.getState().occupancyRate).toBeNull();
      expect(emptyController.getState().snapshot?.beds).toEqual({
        totalBeds: 0,
        occupied: 0,
        vacant: 0,
        reserved: 0,
      });
      emptyController.dispose();

      // 3. expired -> valid expired snapshot -> status 'expired', occupancyRate 0.6
      const expiredController = createHallOverviewController({
        loadOverview: createHttpHallOverviewProvider({
          fetchImpl: boundFetch,
          scenario: 'expired',
        }),
        now: () => fixedNow,
      });
      await expiredController.load('demo');
      expect(expiredController.getState().status).toBe('expired');
      expect(expiredController.getState().occupancyRate).toBe(0.6);
      expect(expiredController.getState().snapshot?.beds.totalBeds).toBe(40);
      expiredController.dispose();

      // 4. invalid -> sum mismatch -> status 'invalid-data', snapshot null
      const invalidController = createHallOverviewController({
        loadOverview: createHttpHallOverviewProvider({
          fetchImpl: boundFetch,
          scenario: 'invalid',
        }),
        now: () => fixedNow,
      });
      await invalidController.load('demo');
      expect(invalidController.getState().status).toBe('invalid-data');
      expect(invalidController.getState().snapshot).toBeNull();
      expect(invalidController.getState().occupancyRate).toBeNull();
      invalidController.dispose();

      // 5. error -> HTTP 500 DEMO_UPSTREAM_ERROR -> status 'error', snapshot null
      const rawErrRes = await fetch(
        `${handle.baseUrl}/api/dash/hall-overview?space=demo&scenario=error`
      );
      expect(rawErrRes.status).toBe(500);
      expect(await rawErrRes.json()).toEqual({
        kind: 'error',
        code: 'DEMO_UPSTREAM_ERROR',
      });

      const errorController = createHallOverviewController({
        loadOverview: createHttpHallOverviewProvider({
          fetchImpl: boundFetch,
          scenario: 'error',
        }),
        now: () => fixedNow,
      });
      await errorController.load('demo');
      expect(errorController.getState().status).toBe('error');
      expect(errorController.getState().snapshot).toBeNull();
      errorController.dispose();
    });

    it('passes AbortSignal and cache:no-store to fetchImpl and ignores late HTTP success/failure from stale requests', async () => {
      const recordedCalls: Array<{ url: string; init?: RequestInit }> = [];
      let resolveSlowDemo: ((res: Response) => void) | null = null;
      let rejectSlowReal: ((err: Error) => void) | null = null;

      let callIndex = 0;
      const customFetch: typeof fetch = (input, init) => {
        const url = typeof input === 'string' ? input : input.toString();
        recordedCalls.push({ url, init });
        callIndex++;

        if (callIndex === 1) {
          // 1st call: slow demo HTTP response
          return new Promise<Response>((res) => {
            resolveSlowDemo = res;
          });
        }
        if (callIndex === 2) {
          // 2nd call: fast real 503 response
          return Promise.resolve(
            new Response(
              JSON.stringify({ kind: 'not-connected', code: 'REAL_SOURCE_NOT_CONNECTED' }),
              { status: 503, headers: { 'Content-Type': 'application/json' } }
            )
          );
        }
        if (callIndex === 3) {
          // 3rd call: slow real failure
          return new Promise<Response>((_res, rej) => {
            rejectSlowReal = rej;
          });
        }
        // 4th call: fast demo 200 response
        return Promise.resolve(
          new Response(
            JSON.stringify({
              kind: 'snapshot',
              snapshot: {
                schemaVersion: 'hall-ops/1',
                space: 'demo',
                institutionLabel: '示例养老机构',
                snapshotId: 'SIM-SNAPSHOT-FAST',
                generatedAt: new Date(fixedNow).toISOString(),
                validUntil: new Date(fixedNow + 300000).toISOString(),
                beds: { totalBeds: 40, occupied: 24, vacant: 12, reserved: 4 },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );
      };

      const provider = createHttpHallOverviewProvider({ fetchImpl: customFetch });
      const controller = createHallOverviewController({
        loadOverview: provider,
        now: () => fixedNow,
      });

      // Start slow demo request #1
      const p1 = controller.load('demo');
      expect(recordedCalls[0].url).toBe('/api/dash/hall-overview?space=demo');
      expect(recordedCalls[0].init?.cache).toBe('no-store');
      expect(recordedCalls[0].init?.signal).toBeInstanceOf(AbortSignal);
      const firstSignal = recordedCalls[0].init!.signal!;
      expect(firstSignal.aborted).toBe(false);

      // Switch to real (#2) before #1 completes -> #1 signal is aborted
      const p2 = controller.load('real');
      expect(firstSignal.aborted).toBe(true);
      await p2;
      expect(controller.getState().space).toBe('real');
      expect(controller.getState().status).toBe('not-connected');

      // Now slow demo #1 resolves late -> must NOT overwrite real state
      resolveSlowDemo!(
        new Response(
          JSON.stringify({
            kind: 'snapshot',
            snapshot: {
              schemaVersion: 'hall-ops/1',
              space: 'demo',
              institutionLabel: '示例养老机构',
              snapshotId: 'SIM-SNAPSHOT-LATE',
              generatedAt: new Date(fixedNow).toISOString(),
              validUntil: new Date(fixedNow + 300000).toISOString(),
              beds: { totalBeds: 40, occupied: 24, vacant: 12, reserved: 4 },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
      await p1;
      expect(controller.getState().space).toBe('real');
      expect(controller.getState().status).toBe('not-connected');
      expect(controller.getState().snapshot).toBeNull();

      // Start slow real request #3, then immediately switch to fast demo #4
      const p3 = controller.load('real');
      const p4 = controller.load('demo');
      await p4;
      expect(controller.getState().space).toBe('demo');
      expect(controller.getState().status).toBe('ready');
      expect(controller.getState().snapshot?.snapshotId).toBe('SIM-SNAPSHOT-FAST');

      // Slow real request #3 rejects late -> must NOT overwrite ready demo state
      rejectSlowReal!(new Error('Late real network error'));
      await p3;
      expect(controller.getState().space).toBe('demo');
      expect(controller.getState().status).toBe('ready');
      expect(controller.getState().snapshot?.snapshotId).toBe('SIM-SNAPSHOT-FAST');

      controller.dispose();
    });
  });

  describe('DASH-HALL-FEED-004: Local Port Configuration & Conflict Handling', () => {
    it('validates DASH_LOCAL_API_PORT, defaults to 3100, and keeps Vite dev/preview proxy targets synchronized', async () => {
      const { buildLocalApiProxy } = await import('../vite.config.ts');

      expect(resolveLocalApiPort(undefined)).toBe(3100);
      expect(resolveLocalApiPort('3100')).toBe(3100);
      expect(resolveLocalApiPort('4321')).toBe(4321);

      expect(buildLocalApiProxy(undefined)['/api/dash'].target).toBe('http://127.0.0.1:3100');
      expect(buildLocalApiProxy('4321')['/api/dash'].target).toBe('http://127.0.0.1:4321');

      for (const badPort of ['', '0', '-1', '65536', 'abc', '3100.5']) {
        expect(() => resolveLocalApiPort(badPort)).toThrow(/Invalid DASH_LOCAL_API_PORT/);
        expect(() => buildLocalApiProxy(badPort)).toThrow(/Invalid DASH_LOCAL_API_PORT/);
      }
    });

    it('reports explicit error and non-zero exit code when port is already in use', async () => {
      const blocker = createHallApiServer();
      const handle = await listenOnRandomPort(blocker);
      cleanups.push(handle.close);

      const exitResult = await new Promise<{ code: number | null; stderr: string }>((resolve) => {
        const child = spawn(process.execPath, ['server/start.mjs'], {
          env: {
            ...process.env,
            DASH_LOCAL_API_PORT: String(handle.port),
          },
          stdio: ['ignore', 'pipe', 'pipe'],
        });
        let stderr = '';
        child.stderr.on('data', (chunk) => {
          stderr += String(chunk);
        });
        child.on('close', (code) => {
          resolve({ code, stderr });
        });
      });

      expect(exitResult.code).toBe(1);
      expect(exitResult.stderr).toContain('EADDRINUSE');
    });
  });
});
