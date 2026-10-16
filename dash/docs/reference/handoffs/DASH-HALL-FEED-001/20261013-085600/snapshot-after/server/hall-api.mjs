import http from 'node:http';
import { randomUUID } from 'node:crypto';

const ALLOWED_SCENARIOS = new Set(['standard', 'empty', 'expired', 'invalid', 'error']);

/**
 * Validates and resolves the local API port.
 * Defaults to 3100 when rawPort is undefined.
 * @param {string | undefined} [rawPort]
 * @returns {number}
 */
export function resolveLocalApiPort(rawPort = process.env.DASH_LOCAL_API_PORT) {
  if (rawPort === undefined) {
    return 3100;
  }
  const trimmed = String(rawPort).trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid DASH_LOCAL_API_PORT "${rawPort}": must be an integer between 1 and 65535.`);
  }
  const port = Number(trimmed);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid DASH_LOCAL_API_PORT "${rawPort}": port out of range (1..65535).`);
  }
  return port;
}

/**
 * @param {http.ServerResponse} res
 * @param {number} statusCode
 * @param {Record<string, unknown>} payload
 * @param {Record<string, string>} [extraHeaders]
 */
function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * @param {number} currentTime
 * @param {'standard' | 'empty' | 'expired' | 'invalid'} scenario
 */
function buildDemoSnapshot(currentTime, scenario) {
  const snapshotId = `SIM-SNAPSHOT-${randomUUID()}`;

  if (scenario === 'empty') {
    return {
      schemaVersion: 'hall-ops/1',
      space: 'demo',
      institutionLabel: '示例养老机构',
      snapshotId,
      generatedAt: new Date(currentTime).toISOString(),
      validUntil: new Date(currentTime + 5 * 60 * 1000).toISOString(),
      beds: {
        totalBeds: 0,
        occupied: 0,
        vacant: 0,
        reserved: 0,
      },
    };
  }

  if (scenario === 'expired') {
    return {
      schemaVersion: 'hall-ops/1',
      space: 'demo',
      institutionLabel: '示例养老机构',
      snapshotId,
      generatedAt: new Date(currentTime - 10 * 60 * 1000).toISOString(),
      validUntil: new Date(currentTime - 60 * 1000).toISOString(),
      beds: {
        totalBeds: 40,
        occupied: 24,
        vacant: 12,
        reserved: 4,
      },
    };
  }

  if (scenario === 'invalid') {
    return {
      schemaVersion: 'hall-ops/1',
      space: 'demo',
      institutionLabel: '示例养老机构',
      snapshotId,
      generatedAt: new Date(currentTime).toISOString(),
      validUntil: new Date(currentTime + 5 * 60 * 1000).toISOString(),
      beds: {
        totalBeds: 40,
        occupied: 24,
        vacant: 12,
        reserved: 5,
      },
    };
  }

  return {
    schemaVersion: 'hall-ops/1',
    space: 'demo',
    institutionLabel: '示例养老机构',
    snapshotId,
    generatedAt: new Date(currentTime).toISOString(),
    validUntil: new Date(currentTime + 5 * 60 * 1000).toISOString(),
    beds: {
      totalBeds: 40,
      occupied: 24,
      vacant: 12,
      reserved: 4,
    },
  };
}

/**
 * Creates the local Hall Overview HTTP server without starting to listen.
 * @param {{ now?: (() => number) | number, enableDemoScenarios?: boolean }} [options]
 * @returns {http.Server}
 */
export function createHallApiServer(options = {}) {
  const nowOption = options?.now ?? Date.now;
  const enableDemoScenarios = Boolean(options?.enableDemoScenarios);

  const resolveNow = () => (typeof nowOption === 'function' ? nowOption() : Number(nowOption));

  return http.createServer((req, res) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    } catch {
      sendJson(res, 400, { kind: 'error', code: 'INVALID_REQUEST' });
      return;
    }

    if (parsedUrl.pathname !== '/api/dash/hall-overview') {
      sendJson(res, 404, { kind: 'error', code: 'NOT_FOUND' });
      return;
    }

    if (req.method !== 'GET') {
      sendJson(
        res,
        405,
        { kind: 'error', code: 'METHOD_NOT_ALLOWED' },
        { Allow: 'GET' }
      );
      return;
    }

    const searchParams = parsedUrl.searchParams;
    for (const key of searchParams.keys()) {
      if (key !== 'space' && key !== 'scenario') {
        sendJson(res, 400, { kind: 'error', code: 'INVALID_REQUEST' });
        return;
      }
    }

    const spaceValues = searchParams.getAll('space');
    if (spaceValues.length !== 1) {
      sendJson(res, 400, { kind: 'error', code: 'INVALID_REQUEST' });
      return;
    }

    const space = spaceValues[0];
    if (space !== 'demo' && space !== 'real') {
      sendJson(res, 400, { kind: 'error', code: 'INVALID_REQUEST' });
      return;
    }

    const scenarioValues = searchParams.getAll('scenario');
    if (scenarioValues.length > 1) {
      sendJson(res, 400, { kind: 'error', code: 'INVALID_REQUEST' });
      return;
    }

    if (space === 'real') {
      if (scenarioValues.length > 0) {
        sendJson(res, 400, { kind: 'error', code: 'INVALID_REQUEST' });
        return;
      }
      sendJson(res, 503, {
        kind: 'not-connected',
        code: 'REAL_SOURCE_NOT_CONNECTED',
      });
      return;
    }

    // space === 'demo'
    let scenario = 'standard';
    if (scenarioValues.length === 1) {
      if (!enableDemoScenarios) {
        sendJson(res, 400, { kind: 'error', code: 'INVALID_REQUEST' });
        return;
      }
      const requestedScenario = scenarioValues[0];
      if (!ALLOWED_SCENARIOS.has(requestedScenario)) {
        sendJson(res, 400, { kind: 'error', code: 'INVALID_REQUEST' });
        return;
      }
      scenario = requestedScenario;
    }

    if (scenario === 'error') {
      sendJson(res, 500, {
        kind: 'error',
        code: 'DEMO_UPSTREAM_ERROR',
      });
      return;
    }

    const currentTime = resolveNow();
    const snapshot = buildDemoSnapshot(
      currentTime,
      /** @type {'standard' | 'empty' | 'expired' | 'invalid'} */ (scenario)
    );
    sendJson(res, 200, {
      kind: 'snapshot',
      snapshot,
    });
  });
}
