/**
 * CLOUD-002 alarm_logs 校验（独立审计，deepseek-v4.1-flash，20261016-102841）。
 * 1) dry-run.sql alarm INSERT 行数与引擎 buildAlarmRows(seed,nowMs,windowStart) 重放一致
 * 2) handled：handle_time>trigger_time 且 handled_by_user_id∈{101,102,103}；triggered：handle_time NULL
 * 3) 与 buildAlarmRows 输出逐字段等值（device_id/alert_type/status/trigger_time/handle_time/handled_by_user_id）
 * 用法：node alarm-verify.mjs <REPO_ROOT> <dryRunSqlPath>
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repoRoot, drySqlPath] = process.argv.slice(2);
const serialize = await import(pathToFileURL(join(repoRoot, 'server/sim/serialize.mjs')).href);
const { buildDemoRowSet } = serialize;

const SEED = 'AQ-DEMO-2026';
const NOW_MS = 1792070887375;
const DAYS = 3;

let ok = 0, fail = 0;
const chk = (n, c, d = '') => { console.log(`  [${c ? 'PASS' : 'FAIL'}] ${n}${d ? ` :: ${d}` : ''}`); c ? ok++ : fail++; };

// 引擎重放：buildDemoRowSet 内部即含 buildAlarmRows(seed, nowMs, windowStart)
const rowSet = buildDemoRowSet({ seed: SEED, nowMs: NOW_MS, days: DAYS });
const expected = rowSet.alarmLogs;
console.log(`== 引擎重放 alarm_logs=${expected.length} ==`);

// 解析 dry-run.sql 的 alarm INSERT
const sql = readFileSync(drySqlPath, 'utf8');
const alarmInserts = [...sql.matchAll(/INSERT INTO `api_health_track_demo`\.`alarm_logs` \(([^)]+)\) VALUES \((.+)\);/g)].map((m) => {
  const cols = [...m[1].matchAll(/`([a-z_]+)`/g)].map((x) => x[1]);
  const valsRaw = m[2];
  // 顶层逗号切分
  const parts = []; let depth = 0, cur = '';
  for (let i = 0; i < valsRaw.length; i += 1) {
    const ch = valsRaw[i];
    if (ch === "'" && valsRaw[i-1] !== '\\') depth += 1;
    if (ch === ',' && depth % 2 === 0) { parts.push(cur); cur = ''; continue; }
    cur += ch;
  }
  parts.push(cur);
  const vals = parts.map((p) => {
    const t = p.trim();
    if (t === 'NULL') return null;
    if (t.startsWith("'")) return t.slice(1, -1);
    return Number(t);
  });
  const row = {};
  cols.forEach((c, i) => { row[c] = vals[i]; });
  return row;
});
console.log(`== dry-run.sql alarm INSERT=${alarmInserts.length} ==`);
chk('dry-run alarm 行数=引擎重放', alarmInserts.length === expected.length, `${alarmInserts.length} vs ${expected.length}`);

if (alarmInserts.length === expected.length) {
  // 逐行等值（按相同顺序：buildAlarmRows 按 t 升序、事件内顺序）
  let eq = true;
  for (let i = 0; i < expected.length; i += 1) {
    const e = expected[i];
    const a = alarmInserts[i];
    const fields = ['device_id', 'alert_type', 'status', 'trigger_time', 'handle_time', 'handled_by_user_id', 'person_id', 'current_priority'];
    for (const f of fields) {
      const ev = e[f];
      const av = a[f];
      if (String(ev ?? '') !== String(av ?? '')) {
        eq = false;
        console.log(`  MISMATCH alarm#${i} ${f}: ${av} vs ${ev}`);
      }
    }
  }
  chk('dry-run alarm 与引擎重放逐字段等值', eq);
}

// 语义：handled/triggered
let handled = 0, triggered = 0, badTime = 0, badStaff = 0;
for (const a of alarmInserts) {
  if (a.status === 'handled') {
    handled += 1;
    const tT = Date.parse(`${a.trigger_time}+08:00`);
    const tH = Date.parse(`${a.handle_time}+08:00`);
    if (!(tH > tT)) badTime += 1;
    if (![101, 102, 103].includes(a.handled_by_user_id)) badStaff += 1;
  } else if (a.status === 'triggered') {
    triggered += 1;
    if (a.handle_time !== null) badTime += 1;
    if (a.handled_by_user_id !== null) badStaff += 1;
  }
}
console.log(`  handled=${handled} triggered=${triggered}`);
chk('handled 行 handle_time>trigger_time 且处置人为工作人员', badTime === 0 && badStaff === 0, `time_bad=${badTime} staff_bad=${badStaff}`);
chk('既有 handled 又有 triggered 语义覆盖', handled > 0 && triggered > 0);

console.log(`\nRESULT: ok=${ok} fail=${fail}`);
process.exit(fail > 0 ? 1 : 0);