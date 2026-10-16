// 一次性生成器（DASH-NURSE-PHASE2-001）：确定性固定公式生成演示历史观察数据。
// 固定输出 server/data/demo-observation-history.json 后本临时文件即删除，不入库。
import { readFileSync, writeFileSync } from 'node:fs';

const obs = JSON.parse(readFileSync('server/data/demo-observations.json', 'utf-8'));
const beds = JSON.parse(readFileSync('server/data/demo-beds.json', 'utf-8'));
const patients = JSON.parse(readFileSync('server/data/demo-patients.json', 'utf-8'));

// Phase 1 基线中 hasObservation=true 的 15 个对象（12 非告警 + P004/P005/P018），
// 覆盖 phase2 SPEC「12 个有观察对象」的任一读法；其中 P004/P005 为 2 个异常体征对象。
const observedIds = beds
  .filter((b) => b.hasObservation === true && b.patientId)
  .map((b) => b.patientId)
  .sort();

const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v));

// 确定性公式（无随机成分，等效固定种子；见任务包报告 §演示数据）
function vital(patientIdx, i, base) {
  const hr = base.heartRate + (((i * 7 + patientIdx * 3) % 9) - 4);
  const bo = Math.min(99, base.bloodOxygen + (((i * 5 + patientIdx * 2) % 3) - 1));
  const t = Math.round((base.temperature + ((((i * 3 + patientIdx) % 5) - 2) * 0.1)) * 10) / 10;
  const [baseSys, baseDia] = base.bloodPressure.split('/').map(Number);
  const sys = clamp(110, 138, baseSys + (((i * 7 + patientIdx * 3) % 9) - 4));
  const dia = clamp(74, 88, baseDia + (((i * 5 + patientIdx * 2) % 7) - 3));
  return { hr, bo, t, bp: `${sys}/${dia}` };
}

const out = {
  _meta: {
    kind: 'demo-observation-history',
    note: '确定性固定公式生成（无随机漂移），生成规则见 DASH-NURSE-PHASE2-001 实施报告',
    samplingIntervalMinutes: 30,
    windowHours: 72,
    pointsPerObservedPatient: 144,
    isDemo: true,
  },
};

// 15 个有观察对象：72h 内每 30 分钟一个采样点（144 点），最近点与 Phase 1 当前观察对齐
observedIds.forEach((pid, pIdx) => {
  const base = obs[pid];
  const points = [];
  for (let i = 0; i < 144; i += 1) {
    const v = vital(pIdx, i, base);
    points.push({
      minutesAgo: base.minutesAgo + 30 * i,
      heartRate: v.hr,
      bloodOxygen: v.bo,
      temperature: v.t,
      bloodPressure: v.bp,
      dataQuality: 'normal',
    });
  }
  out[pid] = { bound: true, isDemo: true, points };
});

// 未绑定对象（DEMO-P002）：无历史，不伪造
out['DEMO-P002'] = { bound: false, isDemo: true, points: [] };

// 已绑定但 72h 窗口内无有效采样（P003/P019 suspended、P020 offline）：
// 仅保留窗口外旧点（> 4320 分钟），任何范围过滤后均为空态
const staleBase = {
  'DEMO-P003': { pIdx: 15, base: { ...obs['DEMO-P003'] }, startIndex: 147, count: 3 },
  'DEMO-P019': { pIdx: 16, base: { ...obs['DEMO-P019'] }, startIndex: 144, count: 2 },
  'DEMO-P020': {
    pIdx: 17,
    base: {
      heartRate: 73, bloodOxygen: 97, temperature: 36.5, bloodPressure: '121/79', minutesAgo: 120,
    },
    startIndex: 141,
    count: 3,
  },
};
for (const [pid, cfg] of Object.entries(staleBase)) {
  const points = [];
  for (let k = 0; k < cfg.count; k += 1) {
    const i = cfg.startIndex + k;
    const v = vital(cfg.pIdx, i, cfg.base);
    points.push({
      minutesAgo: cfg.base.minutesAgo + 30 * i,
      heartRate: v.hr,
      bloodOxygen: v.bo,
      temperature: v.t,
      bloodPressure: v.bp,
      dataQuality: 'normal',
    });
  }
  out[pid] = { bound: true, isDemo: true, points };
}

writeFileSync('server/data/demo-observation-history.json', JSON.stringify(out, null, 2) + '\n', 'utf-8');

// 自检：范围计数、异常走廊、无未来时间
const rangeMs = { '6h': 360, '24h': 1440, '72h': 4320 };
for (const pid of observedIds) {
  for (const [r, maxMin] of Object.entries(rangeMs)) {
    const n = out[pid].points.filter((p) => p.minutesAgo <= maxMin).length;
    const expected = { '6h': 12, '24h': 48, '72h': 144 }[r];
    if (n !== expected) throw new Error(`${pid} ${r}: ${n} != ${expected}`);
  }
}
for (const p of out['DEMO-P004'].points) {
  if (!(p.heartRate > 100)) throw new Error('P004 abnormal HR corridor broken');
}
for (const p of out['DEMO-P005'].points) {
  if (!(p.bloodOxygen < 95)) throw new Error('P005 abnormal SpO2 corridor broken');
}
for (const pid of observedIds.filter((id) => !['DEMO-P004', 'DEMO-P005'].includes(id))) {
  for (const p of out[pid].points) {
    if (p.heartRate < 60 || p.heartRate > 100) throw new Error(`${pid} HR out of normal corridor`);
    if (p.bloodOxygen < 95) throw new Error(`${pid} SpO2 out of normal corridor`);
    if (p.temperature < 36.0 || p.temperature > 37.5) throw new Error(`${pid} temp out of normal corridor`);
    const [s, d] = p.bloodPressure.split('/').map(Number);
    if (s < 90 || s > 140 || d < 60 || d > 90) throw new Error(`${pid} BP out of normal corridor`);
  }
}
for (const pid of ['DEMO-P003', 'DEMO-P019', 'DEMO-P020']) {
  if (out[pid].points.some((p) => p.minutesAgo <= 4320)) throw new Error(`${pid} stale point inside 72h window`);
}
const patientIds = new Set(patients.map((p) => p.patientId));
for (const key of Object.keys(out).filter((k) => k !== '_meta')) {
  if (!patientIds.has(key)) throw new Error(`unknown patient key ${key}`);
}
console.log('OK: demo-observation-history.json generated, self-checks passed');
console.log(`observed patients: ${observedIds.length}; total points: ${
  Object.values(out).reduce((s, v) => s + (v && v.points ? v.points.length : 0), 0)
}`);
