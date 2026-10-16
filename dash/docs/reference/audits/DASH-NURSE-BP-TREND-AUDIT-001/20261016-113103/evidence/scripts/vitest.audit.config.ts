import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
export default defineConfig({
  plugins: [vue()],
  test: { globals: true, environment: 'node', include: ['**/audit-bp-counterexamples.test.ts'] },
});