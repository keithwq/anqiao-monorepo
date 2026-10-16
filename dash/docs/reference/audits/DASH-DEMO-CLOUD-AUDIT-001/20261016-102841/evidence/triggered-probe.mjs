/**
 * 反例探测（独立审计，deepseek-v4.1-flash，20261016-102841）：
 * 「活动=triggered」分支是否真实可产出？
 * 扫描窗口内事件时段，找 startMs<nowMs<endMs（事件进行中）的时刻，
 * 验证 buildDemoRowSet 在该 nowMs 下产生 status='triggered' 行。
 * 若全窗口扫描都产不出 triggered → 该验收语义未真实闭合（为 open 项）。
 */
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [repoRoot] = process.argv.slice(2);
const s = await import(pathToFileURL(join(repoRoot, 'server/sim/serialize.mjs')).href);
const profiles = await import(pathToFileURL(join(repoRoot, 'server/sim/profiles.mjs')).href);
const episodes = await import(pathToFileURL(join(repoRoot, 'server/sim/episodes.mjs')).href);
const time = await import(pathToFileURL(join(repoRoot, 'server/sim/time.mjs')).href);

const SEED = 'AQ-DEMO-2026';
const NOW_MS = 1792070887375;
const DAYS = 3;
const WINDOW_START = NOW_MS - DAYS * 24 * 3600 * 1000;

// 取窗口覆盖的天（dayKey）
const days = new Set();
for (let t = WINDOW_START; t <= NOW_MS; t += 24 * 3600 * 1000) days.add(time.shDayKey(t));

// 找「事件进行中」的时刻：对每一天每个事件，startMs<nowMs<endMs
let triggeredFound = false;
let sampleNow = null;
for (const day of days) {
  const dayStart = time.shDayStartMs(day);
  for (const e of episodes.planDayEvents(SEED, day)) {
    const startMs = dayStart + e.startMinute * 60000;
    const endMs = startMs + e.durationMinute * 60000;
    if (startMs >= WINDOW_START && startMs < NOW_MS) {
      // 事件进行中的采样时刻：事件窗内第2个采样点之后、事件结束前
      const probe = Math.min(startMs + 75 * 60000, endMs - 1); // 起点后 75 分钟（第3个点）或结束前
      if (probe < endMs && probe > startMs && probe > WINDOW_START) {
        const rs = s.buildDemoRowSet({ seed: SEED, nowMs: probe, days: DAYS });
        const st = {};
        for (const a of rs.alarmLogs) st[a.status] = (st[a.status] ?? 0) + 1;
        if ((st.triggered ?? 0) > 0) {
          triggeredFound = true;
          sampleNow = { nowMs: probe, day, event: e.type, status: st };
          break;
        }
      }
    }
  }
  if (triggeredFound) break;
}

if (triggeredFound) {
  const r = s.buildDemoRowSet({ seed: SEED, nowMs: sampleNow.nowMs, days: DAYS });
  const trig = r.alarmLogs.filter((a) => a.status === 'triggered');
  console.log(`[PASS] triggered 分支真实可产出（探针 nowMs=${sampleNow.nowMs}, 事件=${sampleNow.event}）`);
  console.log(`  status 分布=${JSON.stringify(sampleNow.status)}`);
  console.log(`  示例 triggered 行：device=${trig[0].device_id} type=${trig[0].alert_type} trigger=${trig[0].trigger_time} handle=${trig[0].handle_time} handled_by=${trig[0].handled_by_user_id}`);
  const okSem = trig.every((a) => a.handle_time === null && a.handled_by_user_id === null);
  console.log(`  triggered 行 handle_time=NULL 且 handled_by=NULL：${okSem}`);
  process.exit(okSem ? 0 : 1);
} else {
  console.log('[FAIL] 全窗口扫描无法产出 triggered 行 —— 验收「活动=triggered」未闭合');
  process.exit(1);
}