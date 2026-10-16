/**
 * 检查两个 nowMs 下 alarm status 分布（FIXED_NOW=14:00 与交付 21:28:07）。
 * 用途：判断「triggered」分支是否被单元测试覆盖、交付产物为何全 handled。
 */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [repoRoot] = process.argv.slice(2);
const s = await import(pathToFileURL(join(repoRoot, 'server/sim/serialize.mjs')).href);
for (const now of [Date.parse('2026-10-15T14:00:00+08:00'), 1792070887375]) {
  const rs = s.buildDemoRowSet({ seed: 'AQ-DEMO-2026', nowMs: now, days: 3 });
  const st = {};
  for (const a of rs.alarmLogs) st[a.status] = (st[a.status] ?? 0) + 1;
  console.log(`nowMs=${now} (${new Date(now).toISOString()}) alarm=${rs.alarmLogs.length} status=${JSON.stringify(st)}`);
}
