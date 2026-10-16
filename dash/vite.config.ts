import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import { resolveLocalApiPort } from './server/hall-api.mjs';

export function buildLocalApiProxy(rawPort = process.env.DASH_LOCAL_API_PORT) {
  const apiPort = resolveLocalApiPort(rawPort);
  const apiTarget = `http://127.0.0.1:${apiPort}`;

  return {
    '/api/dash': {
      target: apiTarget,
      changeOrigin: false,
    },
    '/api': {
      target: apiTarget,
      changeOrigin: false,
    },
  };
}

export default defineConfig(() => {
  const proxyConfig = buildLocalApiProxy(process.env.DASH_LOCAL_API_PORT);

  return {
    plugins: [vue()],
    server: {
      proxy: proxyConfig,
    },
    preview: {
      proxy: proxyConfig,
    },
    test: {
      globals: true,
      environment: 'node',
      include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    },
  };
});
