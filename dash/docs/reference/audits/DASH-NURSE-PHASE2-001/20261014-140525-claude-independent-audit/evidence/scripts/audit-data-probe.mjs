// DASH-NURSE-PHASE2-001 独立审计：演示历史数据文件深检（确定性公式重算、异常延续、覆盖口径、边界）
// 独立于实施者生成器：按实施报告 §4-3 声明的公式从 Phase 1 基线数值独立重算并比对数据文件。
import { readFileSync, writeFileSync } from 'node:fs';

const hist = JSON.parse(readFileSync('server/data/demo-observation-history.json', 'utf-8'));
const obs = JSON.parse(readFileSync('server/data/demo-observations.json', 'utf-8'));
const beds = JSON.parse(readFileSync('server/data/demo-beds.json', 'utf-8'));

const out = { ranAt: new Date().toISOString(), checks: {}, stats: {}, mismatches: [] };

const observedIds = beds.filter((b) => b.hasObservation === true).map((b) => b.patientId);
out.stats.observedIdsFromBeds = observedIds;
out.stats.observedCount = observedIds.length;

const keys = Object.keys(hist).filter((k) => k !== '_meta');
out.stats.historyKeys = keys;
out.stats.historyKeyCount = keys.length;

// 键集合核对：15 有观察 + P003/P019/P020 + P002 = 19
const expectedKeys = new Set([
  ...observedIds,
  'DEMO-P003',
  'DEMO-P019',
  'DEMO-P020',
  'DEMO-P002',
]);
out.checks.keySetExact = keys.every((k) => expectedKeys.has(k)) && keys.length === expectedKeys.size;
// 演示标识约定：全部 DEMO- 前缀，无真实标识混入
out.checks.allKeysDemoPrefixed = keys.every((k) => k.startsWith('DEMO-'));
out.checks.noRealPrefixedKeys = !keys.some((k) => !k.startsWith('DEMO-'));

// 总点数
let totalPoints = 0;
for (const k of keys) totalPoints += hist[k].points.length;
out.stats.totalPoints = totalPoints; // 期望 2168 = 15*144 + 8

// 公式独立重算（报告 §4-3 声明的公式；其参数 p 经与生成器源码对照 = observedIds.sort() 的数组索引，
// 报告未定义该参数语义——审计发现 F-02 之一）
const observedSorted = [...observedIds].sort();
const pIdxOf = new Map(observedSorted.map((id, idx) => [id, idx]));
const pnum = (id) => pIdxOf.get(id);
const round1 = (x) => Math.round(x * 10) / 10;
const clamp = (lo, hi, x) => Math.min(hi, Math.max(lo, x));

let formulaMatch = 0;
let formulaChecked = 0;
const formulaMismatches = [];

for (const id of observedIds) {
  const base = obs[id];
  const p = pnum(id);
  const [baseSys, baseDia] = base.bloodPressure.split('/').map(Number);
  const rec = hist[id];
  if (!rec || rec.bound !== true) {
    out.mismatches.push(`${id}: 期望 bound=true 有历史条目`);
    continue;
  }
  // 按 minutesAgo 建索引（数据文件内部顺序不依赖）
  const byMinutes = new Map(rec.points.map((pt) => [pt.minutesAgo, pt]));
  for (let i = 0; i < 144; i += 1) {
    const minutesAgo = base.minutesAgo + 30 * i;
    const pt = byMinutes.get(minutesAgo);
    if (!pt) {
      formulaMismatches.push(`${id} i=${i}: 缺 minutesAgo=${minutesAgo} 的点`);
      continue;
    }
    const hrOff = (((7 * i + 3 * p) % 9) - 4);
    const eHr = base.heartRate + hrOff;
    const eBo = Math.min(99, base.bloodOxygen + (((5 * i + 2 * p) % 3) - 1));
    const eT = round1(base.temperature + (((3 * i + p) % 5) - 2) * 0.1);
    const eSys = clamp(110, 138, baseSys + hrOff);
    const eDia = clamp(74, 88, baseDia + (((5 * i + 2 * p) % 7) - 3));
    formulaChecked += 1;
    if (
      pt.heartRate === eHr &&
      pt.bloodOxygen === eBo &&
      pt.temperature === eT &&
      pt.bloodPressure === `${eSys}/${eDia}`
    ) {
      formulaMatch += 1;
    } else {
      formulaMismatches.push(
        `${id} i=${i}: 实际 hr=${pt.heartRate} bo=${pt.bloodOxygen} t=${pt.temperature} bp=${pt.bloodPressure} vs 期望 hr=${eHr} bo=${eBo} t=${eT} bp=${eSys}/${eDia}`
      );
    }
  }
  // 点数恰 144
  if (rec.points.length !== 144) {
    out.mismatches.push(`${id}: 点数 ${rec.points.length} ≠ 144`);
  }
}
out.stats.formulaChecked = formulaChecked;
out.stats.formulaMatch = formulaMatch;
out.stats.formulaMismatchCount = formulaMismatches.length;
out.stats.formulaMismatchesSample = formulaMismatches.slice(0, 5);
out.checks.deterministicFormulaHolds = formulaMismatches.length === 0 && formulaChecked === 15 * 144;

// 异常延续（P004 心率全部 >100；P005 血氧全部 <95）
const p004 = hist['DEMO-P004'].points;
const p005 = hist['DEMO-P005'].points;
out.checks.p004AllHrAbove100 = p004.every((pt) => pt.heartRate > 100);
out.stats.p004HrRange = [Math.min(...p004.map((x) => x.heartRate)), Math.max(...p004.map((x) => x.heartRate))];
out.checks.p005AllBoBelow95 = p005.every((pt) => pt.bloodOxygen < 95);
out.stats.p005BoRange = [Math.min(...p005.map((x) => x.bloodOxygen)), Math.max(...p005.map((x) => x.bloodOxygen))];

// 其余 13 个有观察对象四项指标全程在 NA-003 正常范围
const others = observedIds.filter((id) => id !== 'DEMO-P004' && id !== 'DEMO-P005');
const rangeViolations = [];
for (const id of others) {
  for (const pt of hist[id].points) {
    const [sys, dia] = pt.bloodPressure.split('/').map(Number);
    if (
      pt.heartRate < 60 || pt.heartRate > 100 ||
      pt.bloodOxygen < 95 ||
      pt.temperature < 36.0 || pt.temperature > 37.5 ||
      sys < 90 || sys > 140 || dia < 60 || dia > 90
    ) {
      rangeViolations.push(`${id}@${pt.minutesAgo}: hr=${pt.heartRate} bo=${pt.bloodOxygen} t=${pt.temperature} bp=${pt.bloodPressure}`);
    }
  }
}
out.stats.normalRangeViolations = rangeViolations.length;
out.stats.normalRangeViolationsSample = rangeViolations.slice(0, 5);
out.checks.other13AllInNormalRange = rangeViolations.length === 0;

// P003/P019/P020：仅窗口外旧点（minutesAgo > 4320 = 72h）
let staleCount = 0;
const staleDetails = {};
for (const id of ['DEMO-P003', 'DEMO-P019', 'DEMO-P020']) {
  const rec = hist[id];
  const mins = rec.points.map((pt) => pt.minutesAgo);
  staleDetails[id] = { count: rec.points.length, min: Math.min(...mins), max: Math.max(...mins), allBeyond72h: mins.every((m) => m > 4320) };
  staleCount += rec.points.length;
}
out.stats.staleObjects = staleDetails;
out.stats.stalePointTotal = staleCount; // 期望 8
out.checks.staleAllBeyond72h = Object.values(staleDetails).every((d) => d.allBeyond72h && d.count > 0);

// P002：未绑定空条目
const p002 = hist['DEMO-P002'];
out.checks.p002UnboundEmpty = p002 && p002.bound === false && Array.isArray(p002.points) && p002.points.length === 0;

// dataQuality 全部 normal（数据完整有效）
let dqViolations = [];
for (const id of keys) {
  for (const pt of hist[id].points) {
    if (pt.dataQuality !== 'normal') dqViolations.push(`${id}@${pt.minutesAgo}: ${pt.dataQuality}`);
  }
}
out.stats.dataQualityViolations = dqViolations.length;
out.checks.allDataQualityNormal = dqViolations.length === 0;

// minutesAgo 非负（采样时间 ≤ generatedAt 由 now-relative 保证）
out.checks.allMinutesAgoNonNegative = keys.every((k) => hist[k].points.every((pt) => pt.minutesAgo >= 0));

// 最近点与 Phase 1 当前观察对齐声明核验（报告 §4-3 / 生成器注释均声称「对齐」——实测裁定）
const alignDetails = [];
for (const id of observedIds) {
  const base = obs[id];
  const pt0 = hist[id].points.find((x) => x.minutesAgo === base.minutesAgo);
  if (!pt0) { alignDetails.push({ id, issue: 'no i=0 point' }); continue; }
  const same =
    pt0.heartRate === base.heartRate &&
    pt0.bloodOxygen === base.bloodOxygen &&
    pt0.temperature === base.temperature &&
    pt0.bloodPressure === base.bloodPressure;
  if (!same) {
    alignDetails.push({
      id,
      minutesAgo: base.minutesAgo,
      phase1: { hr: base.heartRate, bo: base.bloodOxygen, t: base.temperature, bp: base.bloodPressure },
      historyFirst: { hr: pt0.heartRate, bo: pt0.bloodOxygen, t: pt0.temperature, bp: pt0.bloodPressure },
    });
  }
}
out.stats.recentAlignDetails = alignDetails;
out.stats.recentAlignMismatchCount = alignDetails.length;
out.checks.recentPointAlignsPhase1 = alignDetails.length === 0;

// _meta 检查
out.stats.meta = hist._meta ?? null;

const dst = 'docs/reference/audits/DASH-NURSE-PHASE2-001/20261014-140525-claude-independent-audit/evidence/raw/data-probe.out.json';
writeFileSync(dst, JSON.stringify(out, null, 2), 'utf-8');
console.log(JSON.stringify({ checks: out.checks, stats: { observedCount: out.stats.observedCount, historyKeyCount: out.stats.historyKeyCount, totalPoints: out.stats.totalPoints, formulaMatch: `${out.stats.formulaMatch}/${out.stats.formulaChecked}`, stalePointTotal: out.stats.stalePointTotal, p004HrRange: out.stats.p004HrRange, p005BoRange: out.stats.p005BoRange } }, null, 2));
