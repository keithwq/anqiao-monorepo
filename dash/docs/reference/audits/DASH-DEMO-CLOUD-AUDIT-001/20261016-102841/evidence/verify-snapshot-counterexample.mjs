/**
 * CLOUD-001 反例复现（独立审计，deepseek-v4.1-flash，20261016-102841）。
 * 验证 verifySchemaSnapshot：
 *  1) 正常 DDL 快照 → 通过（返回 tables/columns/ddls）
 *  2) 缺列（heart_rate 从 health_monitor_data 删除）→ 抛 [probe_error] 阻塞
 *  3) 类型不符（heart_rate int→varchar）→ 抛 [probe_error] 阻塞
 * 用法：node verify-snapshot-counterexample.mjs <REPO_ROOT>
 */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repoRoot] = process.argv.slice(2);
const serialize = await import(pathToFileURL(join(repoRoot, 'server/sim/serialize.mjs')).href);
const { verifySchemaSnapshot, EXPECTED_TABLE_COLUMNS } = serialize;

// 用 schema-snapshot.json 实测快照的 DDL 作为正常输入
import { readFileSync } from 'node:fs';
const snap = JSON.parse(readFileSync(join(repoRoot, 'docs/reference/handoffs/DASH-DEMO-CLOUD-001/20261015-193506/evidence/schema-snapshot.json'), 'utf8'));
const ddls = { ...snap.ddls };

let ok = 0, fail = 0;
try {
  const r = verifySchemaSnapshot(ddls);
  console.log(`[1] 正常快照：通过，tables=${r.tables.join(',')} 列核验=${Object.keys(r.columns).length} 表`);
  ok += 1;
} catch (e) {
  console.log(`[1] 正常快照：意外抛错 ${e.message}`); fail += 1;
}

// 缺列反例：从 health_monitor_data DDL 中删除 heart_rate 列定义行（实测快照 DDL 含 COMMENT，按行删除）
const badMissing = { ...ddls, health_monitor_data: ddls.health_monitor_data.replace(/\n  `heart_rate` int\(11\) DEFAULT '0'[^\n]*\n/, '\n') };
try {
  verifySchemaSnapshot(badMissing);
  console.log('[2] 缺列（heart_rate）：未抛错 —— FAIL（应阻塞）'); fail += 1;
} catch (e) {
  console.log(`[2] 缺列（heart_rate）：抛错阻塞 ✓ => ${e.message.slice(0, 120)}`); ok += 1;
}

// 类型不符反例：heart_rate int → varchar
const badType = { ...ddls, health_monitor_data: ddls.health_monitor_data.replace(/`heart_rate` int\(11\)/, '`heart_rate` varchar(20)') };
try {
  verifySchemaSnapshot(badType);
  console.log('[3] 类型不符（heart_rate int→varchar）：未抛错 —— FAIL（应阻塞）'); fail += 1;
} catch (e) {
  console.log(`[3] 类型不符（heart_rate int→varchar）：抛错阻塞 ✓ => ${e.message.slice(0, 120)}`); ok += 1;
}

console.log(`\nRESULT: ok=${ok} fail=${fail}`);
process.exit(fail > 0 ? 1 : 0);
