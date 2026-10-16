import { createHallApiServer, resolveLocalApiPort } from './hall-api.mjs';

const HOST = '127.0.0.1';

/**
 * @param {string[]} argv
 * @returns {{ enableDemoScenarios: boolean }}
 */
export function parseStartCliArgs(argv) {
  let enableDemoScenarios = false;
  for (const arg of argv) {
    if (arg === '--') continue;
    if (arg === '--demo-scenarios') {
      enableDemoScenarios = true;
      continue;
    }
    throw new Error(`Unknown CLI option "${arg}". Only "--demo-scenarios" is supported.`);
  }
  return { enableDemoScenarios };
}

function main() {
  let port;
  let cliOptions;
  try {
    port = resolveLocalApiPort(process.env.DASH_LOCAL_API_PORT);
    cliOptions = parseStartCliArgs(process.argv.slice(2));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[dash-local-api] Configuration error: ${message}`);
    process.exit(1);
  }

  const server = createHallApiServer({
    enableDemoScenarios: cliOptions.enableDemoScenarios,
  });

  server.on('error', (err) => {
    const code = /** @type {NodeJS.ErrnoException} */ (err).code;
    if (code === 'EADDRINUSE') {
      console.error(
        `[dash-local-api] Port conflict: ${HOST}:${port} is already in use (EADDRINUSE).`
      );
    } else {
      console.error(`[dash-local-api] Failed to start server on ${HOST}:${port}: ${err.message}`);
    }
    process.exit(1);
  });

  server.listen(port, HOST, () => {
    const addr = server.address();
    const actualPort = typeof addr === 'object' && addr ? addr.port : port;
    console.log(
      `[dash-local-api] Listening on http://${HOST}:${actualPort} (demoScenarios=${cliOptions.enableDemoScenarios})`
    );
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();
