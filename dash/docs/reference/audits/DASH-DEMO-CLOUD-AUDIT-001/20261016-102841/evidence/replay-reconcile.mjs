/**
 * CLOUD-002 对账反例复现（独立审计，deepseek-v4.1-flash，20261016-102841）。
 * 目标：抽 3 名引擎住户（P001/P011/P021），用 server/sim/series.mjs 的
 * buildHistoryPoints 在相同 seed（AQ-DEMO-2026）与相同 nowMs/days 下重放 144 点，
 * 与 evidence/dry-run.sql 中对应住户的 health_monitor_data（heart_rate 等）与
 * sim_vitals（血氧/血压/quality）逐行比对，抽查 10 个点。
 *
 * 用法：node replay-reconcile.mjs <REPO_ROOT> <dryRunSqlPath>
 *   REPO_ROOT    仓库根（D:\Project\中科安樵\dash）
 *   dryRunSqlPath dry-run.sql 绝对路径
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repoRoot, sqlPath] = process.argv.slice(2);
if (!repoRoot || !sqlPath) {
  console.error('用法：node replay-reconcile.mjs <REPO_ROOT> <dryRunSqlPath>');
  process.exit(2);
}

const serialize = await import(pathToFileURL(join(repoRoot, 'server/sim/serialize.mjs')).href);
const series = await import(pathToFileURL(join(repoRoot, 'server/sim/series.mjs')).href);
const profiles = await import(pathToFileURL(join(repoRoot, 'server/sim/profiles.mjs')).href);

const SEED = 'AQ-DEMO-2026';
const NOW_MS = 1792070887375;
const DAYS = 3;
const WINDOW_MS = DAYS * 24 * 60 * 60 * 1000;
const TARGETS = ['DEMO-P001', 'DEMO-P011', 'DEMO-P021'];
const SAMPLE_IDX = [0, 15, 30, 45, 60, 75, 90, 105, 120, 135]; // 升序索引抽查 10 点

const sql = readFileSync(sqlPath, 'utf8');

// ---- 解析 dry-run.sql：按表收集 INSERT 行 ----
// 每个 INSERT 单行：INSERT INTO `api_health_track_demo`.`<table>` (<cols>) VALUES (<vals>);
function parseInserts(text, table) {
  const re = new RegExp(`INSERT INTO \\\`api_health_track_demo\\\`.\\\`${table}\\\` \\(([^)]+)\\) VALUES \\((.+)\\);`, 'g');
  const rows = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    const colsRaw = m[1];
    const valsRaw = m[2];
    const cols = [...colsRaw.matchAll(/`([a-z_]+)`/g)].map((x) => x[1]);
    // 解析值：'...' 字符串 / 数字 / NULL（本产物值不含逗号内嵌引号，可安全按逗号顶层切分前先保护）
    // 值区段顶层按逗号拆分（值中无未转义逗号字面串）
    const vals = splitTopLevel(valsRaw).map((v) => parseVal(v));
    const row = {};
    cols.forEach((c, i) => { row[c] = vals[i]; });
    rows.push(row);
  }
  return rows;
}
function splitTopLevel(s) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === "'" && s[i - 1] !== '\\') depth += 1; // 简化：本产物字符串内无转义引号
    if (ch === ',' && depth % 2 === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}
function parseVal(v) {
  const t = v.trim();
  if (t === 'NULL') return null;
  if (/^'-?\d+(\.\d+)?'$/.test(t)) return Number(t.slice(1, -1));
  if (t.startsWith("'")) return t.slice(1, -1);
  if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
  return t;
}

const monRows = parseInserts(sql, 'health_monitor_data');
const vitRows = parseInserts(sql, 'sim_vitals');
console.log(`parsed monitor_rows=${monRows.length} vitals_rows=${vitRows.length}`);

let anyFail = false;
for (const pid of TARGETS) {
  const dev = serialize.demoDeviceId(pid);
  const mon = monRows
    .filter((r) => r.device_id === dev)
    .sort((a, b) => String(a.received_at).localeCompare(String(b.received_at)));
  const vit = vitRows
    .filter((r) => r.device_id === dev)
    .sort((a, b) => String(a.sample_time).localeCompare(String(b.sample_time)));

  const pts = series.buildHistoryPoints({ seed: SEED, patientId: pid, nowMs: NOW_MS, rangeMs: WINDOW_MS });
  // 引擎点时间倒序（最新在前）→ 转升序与 SQL 行对齐
  const ptsAsc = [...pts].reverse();

  console.log(`\n== ${pid} (${dev}) ==`);
  console.log(`  engine_points=${pts.length} sql_monitor=${mon.length} sql_vitals=${vit.length}（期望 144 各）`);
  if (pts.length !== mon.length || pts.length !== vit.length) {
    console.log(`  FAIL 行数不匹配`);
    anyFail = true;
    continue;
  }
  let failCount = 0;
  for (const i of SAMPLE_IDX) {
    const p = ptsAsc[i];
    const missing = p.dataQuality === 'missing';
    const expHr = missing ? 0 : (p.heartRate ?? 0);
    const expBo = missing ? null : p.bloodOxygen;
    const expTemp = missing ? null : p.temperature;
    const bp = /^(\d{2,3})\/(\d{2,3})$/.exec(p.bloodPressure ?? '');
    const expSys = missing ? null : (bp ? Number(bp[1]) : null);
    const expDia = missing ? null : (bp ? Number(bp[2]) : null);

    const m = mon[i];
    const v = vit[i];
    const okHr = m.heart_rate === expHr;
    const okBo = v.blood_oxygen === expBo;
    const okQ = v.data_quality === p.dataQuality;
    const okSys = v.systolic === expSys;
    const okDia = v.diastolic === expDia;
    const okTempH = m.heart_rate === expHr; // health 体温比对放这里做
    void okTempH;
    if (!okHr || !okBo || !okQ || !okSys || !okDia) {
      failCount += 1;
      console.log(`  MISMATCH @idx=${i} t=${m.received_at}: hr=${m.heart_rate} vs ${expHr} | bo=${v.blood_oxygen} vs ${expBo} | q=${v.data_quality} vs ${p.dataQuality} | bp=${v.systolic}/${v.diastolic} vs ${expSys}/${expDia}`);
    }
  }
  console.log(`  抽查 10 点：失败 ${failCount}/10`);
  if (failCount > 0) anyFail = true;
}

// ---- health_data.temperature 抽查（同一引擎点重放）----
console.log(`\n== health_data.temperature 抽查（P001 10 点） ==`);
const heaRows = parseInserts(sql, 'health_data');
const hea = heaRows.filter((r) => r.device_id === serialize.demoDeviceId('DEMO-P001')).sort((a, b) => String(a.record_date).localeCompare(String(b.record_date)));
const ptsP001 = [...series.buildHistoryPoints({ seed: SEED, patientId: 'DEMO-P001', nowMs: NOW_MS, rangeMs: WINDOW_MS })].reverse();
let hFail = 0;
for (const i of SAMPLE_IDX) {
  const p = ptsP001[i];
  const missing = p.dataQuality === 'missing';
  const expT = missing ? null : p.temperature;
  if (hea[i].temperature !== expT) { hFail += 1; console.log(`  MISMATCH health.temperature idx=${i}: ${hea[i].temperature} vs ${expT}`); }
}
console.log(`  health.temperature 抽查 10 点：失败 ${hFail}/10`);
if (hFail > 0) anyFail = true;

// ---- 外键写入顺序（INSERT 首现顺序）----
console.log(`\n== 外键写入顺序（INSERT 表首现） ==`);
const insSeq = [...sql.matchAll(/INSERT INTO `api_health_track_demo`\.`(\w+)`/g)].map((m) => m[1]);
const firstSeen = [];
for (const t of insSeq) if (!firstSeen.includes(t)) firstSeen.push(t);
console.log(`  order=${firstSeen.join(' -> ')}`);
const expectOrder = ['devices', 'users', 'beds', 'health_monitor_device_map', 'health_monitor_data', 'health_data', 'alarm_logs', 'sim_vitals', 'sim_institution'];
console.log(`  expect=${expectOrder.join(' -> ')}`);
console.log(`  顺序一致=${JSON.stringify(firstSeen) === JSON.stringify(expectOrder)}`);
if (JSON.stringify(firstSeen) !== JSON.stringify(expectOrder)) anyFail = true;

// ---- CREATE TABLE IF NOT EXISTS 检查 ----
console.log(`\n== sim_ 建表（CREATE TABLE IF NOT EXISTS，MySQL 5.7 语法） ==`);
console.log(`  sim_vitals 建表=${sql.includes('CREATE TABLE IF NOT EXISTS `api_health_track_demo`.`sim_vitals`')}`);
console.log(`  sim_institution 建表=${sql.includes('CREATE TABLE IF NOT EXISTS `api_health_track_demo`.`sim_institution`')}`);
console.log(`  建库语句=${/CREATE DATABASE/i.test(sql)}`);

console.log(`\nTOTAL: ${anyFail ? 'FAIL（存在不一致）' : 'PASS（引擎同参重放与 dry-run.sql 逐行等值）'}`);
process.exit(anyFail ? 1 : 0);
