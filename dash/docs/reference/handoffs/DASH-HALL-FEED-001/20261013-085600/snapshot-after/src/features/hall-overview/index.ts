export type HallOverviewSpace = 'demo' | 'real';

export type HallOverviewStatus =
  | 'loading'
  | 'ready'
  | 'empty'
  | 'not-connected'
  | 'invalid-data'
  | 'error'
  | 'expired';

export interface HallOverviewBeds {
  totalBeds: number;
  occupied: number;
  vacant: number;
  reserved: number;
}

export interface HallOverviewSnapshot {
  schemaVersion: 'hall-ops/1';
  space: HallOverviewSpace;
  institutionLabel: string;
  snapshotId: string;
  generatedAt: string;
  validUntil: string;
  beds: HallOverviewBeds;
}

export type HallOverviewProviderResult =
  | { kind: 'snapshot'; snapshot: HallOverviewSnapshot }
  | { kind: 'not-connected' };

export type HallOverviewProvider = (
  space: HallOverviewSpace,
  context?: { signal?: AbortSignal }
) => Promise<unknown>;

export interface HallOverviewState {
  space: HallOverviewSpace;
  status: HallOverviewStatus;
  snapshot: HallOverviewSnapshot | null;
  occupancyRate: number | null; // 0 ~ 1 or null
}

export interface HallOverviewControllerOptions {
  loadOverview: HallOverviewProvider;
  now?: () => number;
}

export interface HallOverviewController {
  load: (space?: HallOverviewSpace) => Promise<void>;
  getState: () => HallOverviewState;
  subscribe: (listener: (state: HallOverviewState) => void) => () => void;
  dispose: () => void;
}

function isValidIsoWithTimezone(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/;
  if (!isoRegex.test(val)) return false;
  return !Number.isNaN(Date.parse(val));
}

function validateSnapshot(
  raw: unknown,
  expectedSpace: HallOverviewSpace,
  currentTime: number
): { valid: true; snapshot: HallOverviewSnapshot } | { valid: false } {
  if (!raw || typeof raw !== 'object') return { valid: false };
  const s = raw as Record<string, unknown>;

  if (s.schemaVersion !== 'hall-ops/1') return { valid: false };
  if (s.space !== expectedSpace) return { valid: false };
  if (typeof s.institutionLabel !== 'string' || s.institutionLabel.trim().length === 0) return { valid: false };
  if (typeof s.snapshotId !== 'string' || s.snapshotId.trim().length === 0) return { valid: false };

  if (!isValidIsoWithTimezone(s.generatedAt) || !isValidIsoWithTimezone(s.validUntil)) return { valid: false };

  const genTime = Date.parse(s.generatedAt);
  const valTime = Date.parse(s.validUntil);

  // validUntil must not be earlier than generatedAt
  if (valTime < genTime) return { valid: false };

  // Future snapshot check: do not adopt unknown future snapshots (generatedAt > currentTime)
  if (genTime > currentTime) return { valid: false };

  // Validate beds
  if (!s.beds || typeof s.beds !== 'object') return { valid: false };
  const b = s.beds as Record<string, unknown>;

  const { totalBeds, occupied, vacant, reserved } = b;
  if (
    typeof totalBeds !== 'number' ||
    typeof occupied !== 'number' ||
    typeof vacant !== 'number' ||
    typeof reserved !== 'number'
  ) {
    return { valid: false };
  }

  if (
    !Number.isSafeInteger(totalBeds) ||
    !Number.isSafeInteger(occupied) ||
    !Number.isSafeInteger(vacant) ||
    !Number.isSafeInteger(reserved)
  ) {
    return { valid: false };
  }

  if (totalBeds < 0 || occupied < 0 || vacant < 0 || reserved < 0) {
    return { valid: false };
  }

  // Invariant: occupied + vacant + reserved === totalBeds
  if (occupied + vacant + reserved !== totalBeds) {
    return { valid: false };
  }

  return {
    valid: true,
    snapshot: {
      schemaVersion: 'hall-ops/1',
      space: s.space as HallOverviewSpace,
      institutionLabel: s.institutionLabel,
      snapshotId: s.snapshotId,
      generatedAt: s.generatedAt,
      validUntil: s.validUntil,
      beds: { totalBeds, occupied, vacant, reserved },
    },
  };
}

export function createHallOverviewController(options: HallOverviewControllerOptions): HallOverviewController {
  const { loadOverview, now = () => Date.now() } = options;

  let state: HallOverviewState = {
    space: 'demo',
    status: 'loading',
    snapshot: null,
    occupancyRate: null,
  };

  const listeners = new Set<(s: HallOverviewState) => void>();
  let currentRequestId = 0;
  let activeAbortController: AbortController | null = null;
  let expirationTimer: ReturnType<typeof setTimeout> | null = null;
  let isDisposed = false;

  function clearExpirationTimer(): void {
    if (expirationTimer !== null) {
      clearTimeout(expirationTimer);
      expirationTimer = null;
    }
  }

  function emitState(): void {
    if (isDisposed) return;
    const current = { ...state };
    for (const listener of listeners) {
      try {
        listener(current);
      } catch (err) {
        console.error('HallOverviewController listener error:', err);
      }
    }
  }

  function scheduleExpiration(validUntilStr: string, targetRequestId: number): void {
    clearExpirationTimer();
    const valTime = Date.parse(validUntilStr);
    const currentTime = now();
    const delay = Math.max(0, valTime - currentTime);

    expirationTimer = setTimeout(() => {
      if (isDisposed || currentRequestId !== targetRequestId) return;
      if (state.snapshot && state.status === 'ready') {
        state = {
          ...state,
          status: 'expired',
        };
        emitState();
      }
    }, delay);
  }

  async function load(targetSpace?: HallOverviewSpace): Promise<void> {
    if (isDisposed) return;

    const reqSpace = targetSpace ?? state.space;
    const reqId = ++currentRequestId;

    // Cancel in-flight request
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    clearExpirationTimer();

    // Immediately clear previous numbers and set loading
    state = {
      space: reqSpace,
      status: 'loading',
      snapshot: null,
      occupancyRate: null,
    };
    emitState();

    const controller = new AbortController();
    activeAbortController = controller;

    try {
      const result = await loadOverview(reqSpace, { signal: controller.signal });

      if (isDisposed || currentRequestId !== reqId) {
        return;
      }

      if (!result || typeof result !== 'object') {
        state = {
          space: reqSpace,
          status: 'invalid-data',
          snapshot: null,
          occupancyRate: null,
        };
        emitState();
        return;
      }

      const resObj = result as Record<string, unknown>;

      if (resObj.kind === 'not-connected') {
        if (reqSpace === 'real') {
          state = {
            space: 'real',
            status: 'not-connected',
            snapshot: null,
            occupancyRate: null,
          };
        } else {
          // not-connected in demo space is invalid
          state = {
            space: 'demo',
            status: 'invalid-data',
            snapshot: null,
            occupancyRate: null,
          };
        }
        emitState();
        return;
      }

      if (resObj.kind === 'snapshot') {
        const currentTime = now();
        const validation = validateSnapshot(resObj.snapshot, reqSpace, currentTime);
        if (!validation.valid) {
          state = {
            space: reqSpace,
            status: 'invalid-data',
            snapshot: null,
            occupancyRate: null,
          };
          emitState();
          return;
        }

        const validSnapshot = validation.snapshot;
        const { totalBeds, occupied } = validSnapshot.beds;
        const valTime = Date.parse(validSnapshot.validUntil);

        if (totalBeds === 0) {
          state = {
            space: reqSpace,
            status: 'empty',
            snapshot: validSnapshot,
            occupancyRate: null,
          };
        } else {
          const rate = occupied / totalBeds;
          if (currentTime >= valTime) {
            state = {
              space: reqSpace,
              status: 'expired',
              snapshot: validSnapshot,
              occupancyRate: rate,
            };
          } else {
            state = {
              space: reqSpace,
              status: 'ready',
              snapshot: validSnapshot,
              occupancyRate: rate,
            };
            scheduleExpiration(validSnapshot.validUntil, reqId);
          }
        }
        emitState();
        return;
      }

      // Any other kind is invalid-data
      state = {
        space: reqSpace,
        status: 'invalid-data',
        snapshot: null,
        occupancyRate: null,
      };
      emitState();
    } catch {
      if (isDisposed || currentRequestId !== reqId) {
        return;
      }
      state = {
        space: reqSpace,
        status: 'error',
        snapshot: null,
        occupancyRate: null,
      };
      emitState();
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
    }
  }

  function getState(): HallOverviewState {
    return { ...state };
  }

  function subscribe(listener: (s: HallOverviewState) => void): () => void {
    if (isDisposed) return () => {};
    listeners.add(listener);
    // Emits current state immediately
    listener({ ...state });
    return () => {
      listeners.delete(listener);
    };
  }

  function dispose(): void {
    if (isDisposed) return;
    isDisposed = true;
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
    }
    clearExpirationTimer();
    listeners.clear();
  }

  return {
    load,
    getState,
    subscribe,
    dispose,
  };
}

export function createDemoHallOverviewProvider(options?: { now?: () => number }): HallOverviewProvider {
  const now = options?.now ?? (() => Date.now());

  return async (space: HallOverviewSpace): Promise<HallOverviewProviderResult> => {
    if (space !== 'demo') {
      throw new Error(`Demo provider requested for non-demo space: ${space}`);
    }

    const currentTime = now();
    const generatedAt = new Date(currentTime).toISOString();
    const validUntil = new Date(currentTime + 5 * 60 * 1000).toISOString();

    return {
      kind: 'snapshot',
      snapshot: {
        schemaVersion: 'hall-ops/1',
        space: 'demo',
        institutionLabel: '示例养老机构',
        snapshotId: `SIM-INSTITUTION-001-${currentTime}`,
        generatedAt,
        validUntil,
        beds: {
          totalBeds: 40,
          occupied: 24,
          vacant: 12,
          reserved: 4,
        },
      },
    };
  };
}

export function createRealHallOverviewProvider(): HallOverviewProvider {
  return async (space: HallOverviewSpace): Promise<HallOverviewProviderResult> => {
    if (space !== 'real') {
      throw new Error(`Real provider requested for non-real space: ${space}`);
    }
    // In this slice, real provider does not connect to external network/db/credentials
    return {
      kind: 'not-connected',
    };
  };
}

export function createDefaultHallOverviewProvider(options?: { now?: () => number }): HallOverviewProvider {
  const demoProvider = createDemoHallOverviewProvider(options);
  const realProvider = createRealHallOverviewProvider();

  return async (space: HallOverviewSpace, context?: { signal?: AbortSignal }) => {
    if (space === 'demo') {
      return demoProvider(space, context);
    }
    return realProvider(space, context);
  };
}

export type HallOverviewDemoScenario = 'standard' | 'empty' | 'expired' | 'invalid' | 'error';

export interface HttpHallOverviewProviderOptions {
  fetchImpl?: typeof fetch;
  scenario?: HallOverviewDemoScenario | (() => HallOverviewDemoScenario | undefined);
}

export function createHttpHallOverviewProvider(
  options?: HttpHallOverviewProviderOptions
): HallOverviewProvider {
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;

  return async (
    space: HallOverviewSpace,
    context?: { signal?: AbortSignal }
  ): Promise<unknown> => {
    if (typeof fetchFn !== 'function') {
      throw new Error('Fetch implementation is not available');
    }

    const params = new URLSearchParams();
    params.set('space', space);

    const resolvedScenario =
      typeof options?.scenario === 'function' ? options.scenario() : options?.scenario;
    if (resolvedScenario !== undefined) {
      params.set('scenario', resolvedScenario);
    }

    const url = `/api/dash/hall-overview?${params.toString()}`;
    const response = await fetchFn(url, {
      method: 'GET',
      cache: 'no-store',
      signal: context?.signal,
    });

    let parsed: unknown;
    if (typeof response.text === 'function') {
      const rawText = await response.text();
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new Error('Invalid JSON response from hall overview HTTP feed');
      }
    } else if (typeof response.json === 'function') {
      parsed = await response.json();
    } else {
      throw new Error('Unsupported HTTP response object');
    }

    if (response.status === 200) {
      return parsed;
    }

    if (
      response.status === 503 &&
      space === 'real' &&
      parsed !== null &&
      typeof parsed === 'object' &&
      !Array.isArray(parsed)
    ) {
      const obj = parsed as Record<string, unknown>;
      if (
        obj.kind === 'not-connected' &&
        obj.code === 'REAL_SOURCE_NOT_CONNECTED' &&
        !('snapshot' in obj)
      ) {
        return { kind: 'not-connected' };
      }
    }

    throw new Error(`Hall overview HTTP request failed with status ${response.status}`);
  };
}

