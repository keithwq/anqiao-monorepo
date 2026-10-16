/**
 * CLOUD-001/003 机械核验（独立审计，deepseek-v4.1-flash，20261016-102841）。
 * 1) schema-snapshot.json 列清单与冻结 EXPECTED_TABLE_COLUMNS 全等 + 核心列类型匹配
 * 2) schema-snapshot.json 无数据行值（无 INSERT/SELECT/姓名）
 * 3) dry-run.sql 全部写语句 schema 限定（独立复算，不信 schema-scope-scan.txt 转述）
 * 4) dry-run.sql 行内标识计数（SIM-NH-001/SIM-STAFF-01/SIM-DEMO-/900001）
 * 用法：node mechanical-verify.mjs <REPO_ROOT> <dryRunSqlPath> <snapshotPath>
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repoRoot, sqlPath, snapPath] = process.argv.slice(2);
const serialize = await import(pathToFileURL(join(repoRoot, 'server/sim/serialize.mjs')).href);
const { verifySchemaSnapshot, EXPECTED_TABLE_COLUMNS } = serialize;

let ok = 0, fail = 0;
const chk = (name, cond, detail = '') => {
  console.log(`  [${cond ? 'PASS' : 'FAIL'}] ${name}${detail ? ` :: ${detail}` : ''}`);
  if (cond) ok += 1; else fail += 1;
};

// ---- 1) 快照列清单与类型 ----
const snap = JSON.parse(readFileSync(snapPath, 'utf8'));
console.log('== 1) schema-snapshot.json 列/类型核验 ==');
chk('probe=ok', snap.probe === 'ok');
chk('tables=7 张真实形表', JSON.stringify(snap.tables) === JSON.stringify(['beds','users','devices','health_monitor_device_map','health_monitor_data','health_data','alarm_logs']));
for (const t of Object.keys(EXPECTED_TABLE_COLUMNS)) {
  chk(`${t} 列清单与冻结附录全等`, JSON.stringify(snap.columns[t]) === JSON.stringify(EXPECTED_TABLE_COLUMNS[t]));
}
// 用 verifySchemaSnapshot 对快照 DDL 复验（列存在+类型正则）
try {
  verifySchemaSnapshot({ ...snap.ddls });
  chk('verifySchemaSnapshot(快照 DDL) 通过', true);
} catch (e) {
  chk(`verifySchemaSnapshot(快照 DDL) 通过`, false, e.message);
}
const snapText = JSON.stringify(snap);
chk('快照无 INSERT INTO', !/INSERT INTO/i.test(snapText));
chk('快照无 SELECT 明细', !/SELECT.*FROM/i.test(snapText));
chk('快照无姓名模式（中文 2 字+XX/3 字+XX）', !/[\u4e00-\u9fa5]{2,3}XX/.test(snapText));
chk('快照无血氧/血压数据行值', !/[89]\d%/.test(snapText));

// ---- 3) dry-run.sql 写语句 schema 限定（独立复算）----
console.log('== 3) dry-run.sql 全部写语句 schema 限定（独立复算） ==');
const sql = readFileSync(sqlPath, 'utf8');
const lines = sql.split('\n');
let writeCount = 0, badSchema = 0; const badLines = [];
for (let i = 0; i < lines.length; i += 1) {
  const line = lines[i].trim();
  if (/^(INSERT INTO|DELETE FROM|CREATE TABLE( IF NOT EXISTS)?|DROP TABLE)\s+`[^`]+`/i.test(line)) {
    writeCount += 1;
    const m = /^(INSERT INTO|DELETE FROM|CREATE TABLE( IF NOT EXISTS)?|DROP TABLE)\s+`([^`]+)`/.exec(line);
    if (m[3] !== 'api_health_track_demo') { badSchema += 1; badLines.push(`${i + 1}: ${line.slice(0, 100)}`); }
  }
}
chk(`写语句总数=${writeCount}（声明 7465）`, writeCount === 7465);
chk('非 demo schema 写语句=0', badSchema === 0, badLines.join(' | '));
chk('真实库 api_health_track 写语句=0', !/INSERT INTO `api_health_track`\.|DELETE FROM `api_health_track`\./.test(sql));
chk('CREATE DATABASE 零命中', !/CREATE DATABASE/i.test(sql));

// ---- 4) 行内标识 ----
console.log('== 4) 行内标识 ==');
const count = (re) => (sql.match(re) ?? []).length;
chk('SIM-NH-001 ≥2', count(/SIM-NH-001/g) >= 2, `实扫=${count(/SIM-NH-001/g)}`);
chk('SIM-STAFF-01 ≥2', count(/SIM-STAFF-01/g) >= 2, `实扫=${count(/SIM-STAFF-01/g)}`);
chk('SIM-DEMO- ≥ 7431', count(/SIM-DEMO-/g) >= 7431, `实扫=${count(/SIM-DEMO-/g)}`);
chk('nursing_home_id=900001 ≥54', count(/900001/g) >= 54, `实扫=${count(/900001/g)}`);

console.log(`\nRESULT: ok=${ok} fail=${fail}`);
process.exit(fail > 0 ? 1 : 0);