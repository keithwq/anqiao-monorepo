#!/usr/bin/env node
/**
 * 演示云库写入器 CLI（DASH-DEMO-CLOUD-2026-10-15-v1.1 冻结实现）。
 *
 * 模式：
 *   --introspect               只读核验演示库 7 张真实形表结构，落 schema-snapshot.json
 *   --dry-run [--days N]       生成幂等 SQL 文件（不连库），默认模式
 *   --apply                    事务写入演示库（需隧道 + DASH_DB_* 凭据）
 *   --purge [--apply]          生成/执行清理：仅清演示行并 DROP 两张 sim_ 表
 *   --days N                   窗口天数 [1,7]，默认 3
 *   --seed S                   覆盖引擎种子（缺省 DASH_DEMO_SEED 环境变量/默认种子）
 *   --out DIR                  产物目录（默认 .artifacts/demo-cloud/<run-id>）
 *
 * 安全边界（任务包「用户授权与安全边界」，2026-10-15）：
 * - 只写 `api_health_track_demo`（用户预建、demo_writer 专用账号）；对真实库任何
 *   表的写意图 = 越权，本机不提供该路径，任何连接尝试均不发起；
 * - 凭据只经 DASH_DB_HOST/PORT/USER/PASSWORD 环境变量注入，零写入文件/报告/日志
 *   （日志统一脱敏 [REDACTED]）；凭据缺失时非 dry-run 模式一律 probe_error 阻塞，
 *   不虚构连接；
 * - 首次 --apply 前必须已有 --introspect 核验记录与 --dry-run SQL 产物供核对。
 */

import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveSeed } from '../server/sim/rng.mjs';
import {
  DEMO_SCHEMA,
  REAL_TABLES,
  buildDemoRowSet,
  verifyRowSetVsEngine,
  serializeStatements,
  serializeDryRunSql,
  serializePurgeSql,
  verifySchemaSnapshot,
} from '../server/sim/serialize.mjs';

const SCRIPT_NAME = 'node scripts/demo-cloud-writer.mjs';
const CRED_KEYS = ['DASH_DB_HOST', 'DASH_DB_PORT', 'DASH_DB_USER', 'DASH_DB_PASSWORD'];
/** 写后行数统计表：7 张真实形表 + 2 张 sim_ 演示表（CREATE 后存在）。 */
const COUNT_TABLES = [
  ...REAL_TABLES,
  'sim_vitals',
  'sim_institution',
];

/** 上海时区 ISO 时间戳（日志用）。 */
export function shTimestamp(ms) {
  const d = new Date(ms + 8 * 60 * 60 * 1000);
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}+08:00`;
}

/** run-id（上海时区 yyyyMMdd-HHmmss）。 */
export function makeRunId(ms) {
  return shTimestamp(ms).replace(/[-:T+]/g, '').slice(0, 14);
}

/**
 * 凭据脱敏：把 DASH_DB_* 环境值从文本中替换为 [REDACTED]（日志/证据零凭据落盘）。
 * @param {string} text
 * @param {Record<string, string | undefined>} env
 * @returns {string}
 */
export function redactSecrets(text, env = process.env) {
  let out = String(text);
  for (const k of CRED_KEYS) {
    const v = env[k];
    if (typeof v === 'string' && v.length > 0) out = out.split(v).join('[REDACTED]');
  }
  return out;
}

/** probe_error / 阻断日志文本（命令＋时间戳＋结论行）。 */
export function probeErrorText({ mode, argv, timestamp, conclusion }) {
  return [
    '[probe_error]',
    `mode=${mode}`,
    `command=${SCRIPT_NAME} ${argv.join(' ')}`.trimEnd(),
    `timestamp=${timestamp}`,
    `conclusion=${conclusion}`,
    '',
  ].join('\n');
}

function usage() {
  return [
    '用法：node scripts/demo-cloud-writer.mjs <模式> [选项]',
    '模式：--introspect | --dry-run（默认） | --apply | --purge [--apply]',
    '选项：--days N（1..7，默认 3）| --seed S | --out DIR',
    '凭据：DASH_DB_HOST/PORT/USER/PASSWORD 环境变量（仅 --introspect/--apply/--purge --apply 需要）。',
  ].join('\n');
}

/** @returns {{ mode: string, days: number, seed: string | undefined, outDir: string | undefined, applyFlag: boolean }} */
function parseCli(argv) {
  let introspect = false;
  let dryRun = false;
  let apply = false;
  let purge = false;
  let days = 3;
  let seed;
  let outDir;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    switch (a) {
      case '--introspect':
        introspect = true;
        break;
      case '--dry-run':
        dryRun = true;
        break;
      case '--apply':
        apply = true;
        break;
      case '--purge':
        purge = true;
        break;
      case '--days': {
        i += 1;
        const v = Number(argv[i]);
        if (!Number.isInteger(v) || v < 1 || v > 7) {
          throw new Error(`--days 必须在 [1,7]：收到 ${argv[i]}`);
        }
        days = v;
        break;
      }
      case '--seed': {
        i += 1;
        seed = argv[i];
        break;
      }
      case '--out': {
        i += 1;
        outDir = argv[i];
        break;
      }
      case '--help':
      case '-h':
        return { help: true, mode: 'help', days, seed, outDir, applyFlag: false };
      default:
        throw new Error(`未知参数：${a}（参见 --help）`);
    }
  }

  let mode;
  if (introspect) {
    mode = 'introspect';
  } else if (apply && purge) {
    mode = 'purge-apply';
  } else if (apply) {
    mode = 'apply';
  } else if (purge) {
    mode = 'purge';
  } else {
    mode = 'dry-run';
  }
  if (dryRun && (apply || introspect)) {
    throw new Error('--dry-run 不能与 --apply/--introspect 同时使用');
  }
  return { mode, days, seed, outDir, applyFlag: apply };
}

/** 连库（经 SSH 隧道人工窗口：127.0.0.1:3307 → 远端 3306）。 */
async function connect(mysql, env) {
  return mysql.createConnection({
    host: env.DASH_DB_HOST,
    port: Number(env.DASH_DB_PORT),
    user: env.DASH_DB_USER,
    password: env.DASH_DB_PASSWORD,
    database: DEMO_SCHEMA,
    connectTimeout: 8000,
  });
}

async function queryCount(conn, schema, table) {
  const [rows] = await conn.query(`SELECT COUNT(*) AS c FROM \`${schema}\`.\`${table}\``);
  return Number(rows?.[0]?.c ?? 0);
}

/**
 * 执行写入器（可注入 mysql2 与运行目录供测试；不真实连库时走 mock/阻断路径）。
 * @param {string[]} argv
 * @param {object} [opts]  env/runDir/now/mysql2/log
 */
export async function runDemoCloudWriter(argv, opts = {}) {
  const env = opts.env ?? process.env;
  const now = opts.now ?? (() => Date.now());
  const log = opts.log ?? ((msg) => console.log(msg));
  const runDir = opts.runDir ?? join('.artifacts', 'demo-cloud', makeRunId(now()));
  const argvForRecord = argv.length > 0 ? argv : ['--dry-run'];

  const parsed = parseCli(argv);
  const timestamp = shTimestamp(now());
  const { mode, days, seed, outDir } = parsed;
  if (parsed.help || mode === 'help') {
    log(usage());
    return { help: true };
  }

  const resolvedRunDir = outDir ? resolve(outDir) : resolve(runDir);
  mkdirSync(resolvedRunDir, { recursive: true });

  /** 写日志（统一脱敏；空内容不上磁盘）。 */
  const writeLog = (name, content) => {
    if (typeof content !== 'string' || content.length === 0) {
      throw new Error(`[probe_error] 拒绝写入空日志文件：${name}`);
    }
    writeFileSync(join(resolvedRunDir, name), redactSecrets(content, env), 'utf8');
  };

  const block = (detail, throwDetail = detail) => {
    const text = probeErrorText({ mode, argv: argvForRecord, timestamp, conclusion: detail });
    writeLog(`probe-error-${mode}.log`, text);
    throw new Error(`[probe_error] ${mode}：${throwDetail}`);
  };

  if (mode === 'dry-run') {
    const rowSet = buildDemoRowSet({ seed, nowMs: now(), days });
    const sql = serializeDryRunSql(rowSet);
    const sqlFile = join(resolvedRunDir, 'dry-run.sql');
    writeFileSync(sqlFile, sql, 'utf8');
    const summary = [
      `mode=dry-run`,
      `command=${SCRIPT_NAME} ${argvForRecord.join(' ')}`.trimEnd(),
      `timestamp=${timestamp}`,
      `seed=${rowSet.seed} nowMs=${rowSet.nowMs} days=${rowSet.days}`,
      `schema=${rowSet.schema} nursing_home_id=${rowSet.nursingHomeId}`,
      `rows: users=${rowSet.users.length} devices=${rowSet.devices.length} beds=${rowSet.beds.length} map=${rowSet.map.length} monitor=${rowSet.monitorData.length} health=${rowSet.healthData.length} alarm=${rowSet.alarmLogs.length} simVitals=${rowSet.simVitals.length} institution=${rowSet.institution.length}`,
      `sqlFile=${sqlFile}`,
      'result=ok（未连库，未写入任何行）',
      '',
    ].join('\n');
    writeLog('run.log', summary);
    log(redactSecrets(JSON.stringify({ mode: 'dry-run', seed: rowSet.seed, days, rows: { users: rowSet.users.length, devices: rowSet.devices.length, beds: rowSet.beds.length, map: rowSet.map.length, monitorData: rowSet.monitorData.length, healthData: rowSet.healthData.length, alarmLogs: rowSet.alarmLogs.length, simVitals: rowSet.simVitals.length, institution: rowSet.institution.length }, sqlFile }, null, 2), env));
    return { mode: 'dry-run', sqlFile, seed: rowSet.seed, days };
  }

  if (mode === 'purge') {
    const purgeSql = serializePurgeSql();
    const purgeFile = join(resolvedRunDir, 'purge.sql');
    writeFileSync(purgeFile, purgeSql, 'utf8');
    const summary = [
      `mode=purge(dry-run)`,
      `command=${SCRIPT_NAME} ${argvForRecord.join(' ')}`.trimEnd(),
      `timestamp=${timestamp}`,
      `purgeFile=${purgeFile}`,
      'conclusion=仅演示行清理 + DROP sim_vitals/sim_institution（dry-run 形式，未连库）',
      '',
    ].join('\n');
    writeLog('run.log', summary);
    log(JSON.stringify({ mode: 'purge', purgeFile }, null, 2));
    return { mode: 'purge', purgeFile };
  }

  // ---- 以下模式需凭据（隧道 + 环境变量）；缺失即 probe_error 阻塞，不虚构连接 ----
  const missing = CRED_KEYS.filter((k) => typeof env[k] !== 'string' || env[k] === '');
  if (missing.length > 0) {
    block(
      `缺少数据库连接凭据（host/port/user/password 四项环境变量）或隧道未开启；非 dry-run 模式阻塞，未建立任何数据库连接，未写入任何行`,
      `缺少 DASH_DB_* 环境凭据（${missing.join(', ')}）或隧道未开启；非 dry-run 模式阻塞，未建立任何数据库连接，未写入任何行`
    );
  }

  const mysql = opts.mysql2 ?? (await import('mysql2/promise'));
  let conn;
  try {
    conn = await connect(mysql, env);
  } catch (err) {
    block(`无法连库：${err?.message ?? String(err)}（附命令＋时间戳＋结论行日志；不虚构核验结果/行数）`);
  }
  if (!conn) block('连接未建立');

  try {
    if (mode === 'introspect') {
      try {
        const ddls = {};
        for (const t of REAL_TABLES) {
          const [rows] = await conn.query(`SHOW CREATE TABLE \`${DEMO_SCHEMA}\`.\`${t}\``);
          const ddl = rows?.[0]?.['Create Table'];
          if (typeof ddl !== 'string') {
            throw new Error(`结构核验：${t} SHOW CREATE TABLE 无结果`);
          }
          ddls[t] = ddl;
        }
        const snapshot = verifySchemaSnapshot(ddls);
        const payload = {
          probe: 'ok',
          schema: DEMO_SCHEMA,
          probedAt: timestamp,
          command: `${SCRIPT_NAME} ${argvForRecord.join(' ')}`.trimEnd(),
          tables: snapshot.tables,
          columns: snapshot.columns,
          note: '仅结构元数据（SHOW CREATE TABLE 文本与列清单），不含任何数据行值；凭据零落盘。',
          ddls: snapshot.ddls,
        };
        const file = join(resolvedRunDir, 'schema-snapshot.json');
        writeFileSync(file, JSON.stringify(payload, null, 2), 'utf8');
        writeLog('run.log', `mode=introspect\ncommand=${SCRIPT_NAME} ${argvForRecord.join(' ')}`.trimEnd() + `\ntimestamp=${timestamp}\nprobe=ok tables=${snapshot.tables.join(',')}\nsnapshotFile=${file}\nresult=7 张真实形表结构核验通过\n`);
        log(JSON.stringify({ mode: 'introspect', probe: 'ok', tables: snapshot.tables }, null, 2));
        return { mode: 'introspect', tables: snapshot.tables, schemaSnapshotFile: file };
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        // 结构核验失败/无法核验：probe_error 落盘并阻塞，不静默适配
        block(`结构核验失败：${detail}`);
      }
    }

    if (mode === 'apply' || mode === 'purge-apply') {
      if (mode === 'apply') {
        const rowSet = buildDemoRowSet({ seed, nowMs: now(), days });
        const statements = serializeStatements(rowSet);
        // 写前行数：仅 7 张预建真实形表（sim_ 表为 CREATE 新建，写前不存在）
        const before = {};
        for (const t of REAL_TABLES) before[t] = await queryCount(conn, DEMO_SCHEMA, t);
        for (const s of statements) await conn.query(s);
        const after = {};
        for (const t of COUNT_TABLES) after[t] = await queryCount(conn, DEMO_SCHEMA, t);
        const evidence = { mode: 'apply', schema: DEMO_SCHEMA, timestamp, command: `${SCRIPT_NAME} ${argvForRecord.join(' ')}`.trimEnd(), before, after };
        const file = join(resolvedRunDir, `apply-rowcounts-${makeRunId(now())}.json`);
        writeFileSync(file, JSON.stringify(evidence, null, 2), 'utf8');
        writeLog('run.log', `mode=apply\ncommand=${SCRIPT_NAME} ${argvForRecord.join(' ')}`.trimEnd() + `\ntimestamp=${timestamp}\nresult=事务写入完成（行数证据见 ${file}）\n`);
        log(JSON.stringify({ mode: 'apply', rows: after }, null, 2));
        return { mode: 'apply', rowCountsFile: file };
      }
      // purge-apply：仅清演示行 + DROP 两张 sim_ 表
      const purgeSql = serializePurgeSql();
      const stmts = purgeSql.split('\n').filter((l) => l.startsWith('DELETE FROM') || l.startsWith('DROP TABLE'));
      for (const s of stmts) await conn.query(s);
      const evidence = { mode: 'purge-apply', schema: DEMO_SCHEMA, timestamp, command: `${SCRIPT_NAME} ${argvForRecord.join(' ')}`.trimEnd(), dropped: ['sim_vitals', 'sim_institution'] };
      const file = join(resolvedRunDir, `purge-rowcounts-${makeRunId(now())}.json`);
      writeFileSync(file, JSON.stringify(evidence, null, 2), 'utf8');
      writeLog('run.log', `mode=purge-apply\ncommand=${SCRIPT_NAME} ${argvForRecord.join(' ')}`.trimEnd() + `\ntimestamp=${timestamp}\nresult=演示行清理完成，DROP sim_vitals/sim_institution\n`);
      log(JSON.stringify({ mode: 'purge-apply' }, null, 2));
      return { mode: 'purge-apply' };
    }

    if (mode === 'dry-run') {
      // 已在上文处理；此处仅防御
      throw new Error(`内部错误：mode=${mode}`);
    }
    throw new Error(`不支持的模式：${mode}`);
  } finally {
    if (conn && typeof conn.end === 'function') {
      try {
        await conn.end();
      } catch {
        // 连接关闭失败不掩盖结果
      }
    }
  }
}

/** CLI 入口。 */
async function main() {
  const argv = process.argv.slice(2);
  try {
    await runDemoCloudWriter(argv);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // 结论行统一脱敏后输出（凭据零落盘）
    process.stderr.write(`${redactSecrets(msg)}\n`);
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) void main();

// 供测试/工具引用（避免未使用告警）
export { DEMO_SCHEMA };
void existsSync;
void dirname;