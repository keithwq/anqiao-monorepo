import { defineConfig } from 'vitest/config';

/**
 * DASH-MERGED-POSTDELIVERY-AUDIT-001 / 20261015-075638-kimi-k3-independent-audit
 * Isolated vitest config that runs ONLY the independent audit probe files
 * shipped in this run's evidence/scripts directory (outside tests/ so the
 * project `tests/**` include is not reused). Does not touch project config.
 *
 * Run: npx vitest run --config <this-file>
 */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: [
      'docs/reference/audits/DASH-MERGED-POSTDELIVERY-AUDIT-001/20261015-075638-kimi-k3-independent-audit/evidence/scripts/admission-independent-audit.test.ts',
    ],
  },
});