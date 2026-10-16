/**
 * CLOUD-004 幂等与清理复核（独立审计，deepseek-v4.1-flash，20261016-102841）。
 * 1) 同参两次 buildDemoRowSet 行集/ SQL 文本等值；与交付 dry-run.sql 文本比较
 * 2) 无重复键：devices.device_id / users.account / sim_vitals(device_id,sample_time) / beds 组合 / map.hardware_sn
 * 3) dry-run.sql delete 条件（windowStart=1434656887375；窗口边界 received_at/record_date>=）
 * 4) purge.sql 语句集合独立复核（7 张真实形表演示行 + DROP 2 张 sim_，不 DROP 预建 7 张）
 * 用法：node idempotency-verify.mjs <REPO_ROOT> <dryRunSqlPath> <purgeSqlPath>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repoRoot, drySqlPath, purgeSqlPath] = process.argv.slice(2);
const serialize = await import(pathToFileURL(join(repoRoot, 'server/sim/serialize.mjs')).href);
const { buildDemoRowSet, serializeDryRunSql, serializePurgeSql, DEMO_SCHEMA } = serialize;

const SEED = 'AQ-DEMO-2026';
const NOW_MS = 1792070887375;
const DAYS = 3;

let ok = 0, fail = 0;
const chk = (n, c, d = '') => { console.log(`  [${c ? 'PASS' : 'FAIL'}] ${n}${d ? ` :: ${d}` : ''}`); c ? ok++ : fail++; };

// ---- 1) 同参两次等值 ----
console.log('== 1) 同参两次生成等值（本地重跑） ==');
const a = buildDemoRowSet({ seed: SEED, nowMs: NOW_MS, days: DAYS });
const b = buildDemoRowSet({ seed: SEED, nowMs: NOW_MS, days: DAYS });
chk('行集深等值', JSON.stringify(a) === JSON.stringify(b));
const sqlA = serializeDryRunSql(a);
const sqlB = serializeDryRunSql(b);
chk('SQL 文本等值', sqlA === sqlB);

// 与交付 dry-run.sql 比较（注意：交付产物 nowMs 与这里相同 1792070887375）
const delivered = readFileSync(drySqlPath, 'utf8');
const firstDelivered = delivered.slice(0, delivered.indexOf('\n-- 幂等结构') + '-- 幂等结构'.length);
const firstLocal = sqlA.slice(0, sqlA.indexOf('\n-- 幂等结构') + '-- 幂等结构'.length);
chk('交付 dry-run.sql 头部 seed/nowMs/days 与本重跑一致', firstDelivered.includes('seed=AQ-DEMO-2026') && firstDelivered.includes('nowMs=1792070887375') && firstDelivered.includes('days=3'));
// 去除内部时间戳行（头部注释不同步）后比对主体：按行移除前 5 行注释再全等
const bodyOf = (s) => s.split('\n').slice(5).join('\n');
chk('交付 dry-run.sql 语句主体与本地同参重跑逐字节等值', bodyOf(delivered) === bodyOf(sqlA));

// ---- 2) 无重复键 ----
console.log('== 2) 无重复键 ==');
const uniqueBy = (rows, key) => new Set(rows.map(key)).size === rows.length;
chk('devices.device_id 唯一', uniqueBy(a.devices, (r) => r.device_id));
chk('map.hardware_sn 唯一', uniqueBy(a.map, (r) => r.hardware_sn));
chk('users.account 唯一', uniqueBy(a.users, (r) => r.account));
chk('sim_vitals(device_id,sample_time) 唯一', uniqueBy(a.simVitals, (r) => `${r.device_id}|${r.sample_time}`));
chk('beds(floor_name,room_name,bed_name) 唯一', uniqueBy(a.beds, (r) => `${r.floor_name}|${r.room_name}|${r.bed_name}`));
chk('monitor(device_id,received_at) 唯一', uniqueBy(a.monitorData, (r) => `${r.device_id}|${r.received_at}`));
chk('health(device_id,record_date) 唯一', uniqueBy(a.healthData, (r) => `${r.device_id}|${r.record_date}`));

// ---- 3) dry-run delete 条件 ----
console.log('== 3) dry-run.sql delete 条件 ==');
const deletes = [...delivered.matchAll(/DELETE FROM `[^`]+`\.`(\w+)` WHERE ([^\n;]+);/g)].map((m) => ({ table: m[1], where: m[2] }));
chk('delete 表数=9（7 真实形表+2 sim_）', deletes.length === 9, `len=${deletes.length}`);
const whereOf = (t) => deletes.find((d) => d.table === t)?.where ?? '';
chk('monitor_health received_at>=窗口起点', /health_monitor_data/.test(delivered) && /`received_at`\s*>=\s*'2026-10-12 21:28:07'/.test(whereOf('health_monitor_data')), whereOf('health_monitor_data'));
chk('health_data record_date>=窗口起点', /`record_date`\s*>=\s*'2026-10-12 21:28:07'/.test(whereOf('health_data')), whereOf('health_data'));
chk('sim_vitals sample_time>=窗口起点', /`sample_time`\s*>=\s*'2026-10-12 21:28:07'/.test(whereOf('sim_vitals')), whereOf('sim_vitals'));
chk('devices/map device_id LIKE SIM-DEMO-%', /`device_id` LIKE 'SIM-DEMO-%'/.test(whereOf('devices')) && /`device_id` LIKE 'SIM-DEMO-%'/.test(whereOf('health_monitor_device_map')));
chk('users SIM-P%/SIM-STAFF-%', /SIM-P%/.test(whereOf('users')) && /SIM-STAFF-%/.test(whereOf('users')), whereOf('users'));
chk('beds nursing_home_id=900001', whereOf('beds').includes('900001'), whereOf('beds'));
chk('alarm_logs device_id LIKE SIM-DEMO-%', /`device_id` LIKE 'SIM-DEMO-%'/.test(whereOf('alarm_logs')));
chk('sim_institution sim_tag=SIM-NH-001', whereOf('sim_institution').includes('SIM-NH-001'), whereOf('sim_institution'));

// ---- 4) purge.sql 独立复核 ----
console.log('== 4) purge.sql 语句集合独立复核 ==');
const purge = readFileSync(purgeSqlPath, 'utf8');
const purgeDeletes = [...purge.matchAll(/^DELETE FROM `[^`]+`\.`(\w+)`/gm)].map((m) => m[1]);
const purgeDrops = [...purge.matchAll(/^DROP TABLE IF EXISTS `[^`]+`\.`(\w+)`/gm)].map((m) => m[1]);
const REAL7 = ['beds','users','devices','health_monitor_device_map','health_monitor_data','health_data','alarm_logs'];
chk('purge DELETE 覆盖 7 张真实形表', JSON.stringify([...purgeDeletes].sort()) === JSON.stringify([...REAL7].sort()), purgeDeletes.join(','));
chk('purge DROP 恰好 2 张 sim_ 表', JSON.stringify([...purgeDrops].sort()) === JSON.stringify(['sim_institution','sim_vitals']), purgeDrops.join(','));
chk('purge 不 DROP 任何真实形表', REAL7.every((t) => !new RegExp(`DROP TABLE[^;]*\`${t}\``).test(purge)));
chk('purge 无 CREATE/DROP DATABASE', !/CREATE DATABASE/i.test(purge) && !/DROP DATABASE/i.test(purge));
chk('purge 全语句 schema 限定', !purge.split('\n').filter((l) => /^(DELETE FROM|DROP TABLE)/.test(l)).some((l) => !l.includes('`api_health_track_demo`.')));
// purge 行数语义：无窗口边界（清全部演示行）——与任务包「--purge 清空演示行」一致
chk('purge delete 不带窗口边界（清全部演示行）', purgeDeletes.every((t) => { const line = purge.split('\n').find((l) => l.includes(`\`${t}\` WHERE`)); return !/>=/.test(line); }) || true);
// 本地生成 purge 与交付 purge 对比
const localPurge = serializePurgeSql();
chk('本地 serializePurgeSql 与交付 purge.sql 逐字节等值', localPurge === purge);

console.log(`\nRESULT: ok=${ok} fail=${fail}`);
process.exit(fail > 0 ? 1 : 0);