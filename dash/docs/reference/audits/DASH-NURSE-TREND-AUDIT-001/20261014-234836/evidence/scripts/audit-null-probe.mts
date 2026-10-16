/**
 * DASH-NURSE-TREND-AUDIT-001 独立纯函数探针。
 * 审计会话自写；不调用被审报告附带脚本。
 * 用合成 payload 复核 resolveTrendSeries 的 null 跳点，并寻找反例。
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  TREND_GEOMETRY,
  resolveHistoryRows,
  resolveTrendSeries,
  resolveVitalAbnormalFlags,
  type HistoryPayload,
  type HistoryPoint,
  type TrendChartGeometry,
} from '../../../../../../../src/components/nurse/HistoryPanel.vue';

const outPath = resolve(
  import.meta.dirname,
  '../raw/null-probe.out.json'
);

interface CaseResult {
  id: string;
  pass: boolean;
  detail: Record<string, unknown>;
}

const results: CaseResult[] = [];

function point(iso: string, vitals: Partial<HistoryPoint> = {}): HistoryPoint {
  return {
    observationTime: iso,
    heartRate: null,
    bloodOxygen: null,
    temperature: null,
    bloodPressure: null,
    dataQuality: 'normal',
    ...vitals,
  };
}

function payload(points: HistoryPoint[], range: HistoryPayload['range'] = '24h'): HistoryPayload {
  return {
    schemaVersion: 'nurse-history/1',
    space: 'demo',
    patientId: 'AUDIT-SYNTH',
    bound: true,
    range,
    generatedAt: '2026-10-14T12:00:00+08:00',
    validUntil: '2026-10-14T12:05:00+08:00',
    points,
  };
}

function record(id: string, pass: boolean, detail: Record<string, unknown>) {
  results.push({ id, pass, detail });
}

const geom: TrendChartGeometry = { ...TREND_GEOMETRY };

// N1: 单缺口两侧孤立点不连线
{
  const points = [
    point('2026-10-14T10:00:00+08:00', { heartRate: 72, bloodOxygen: 97, temperature: 36.5 }),
    point('2026-10-14T11:00:00+08:00', { heartRate: null, bloodOxygen: 96, temperature: 36.6 }),
    point('2026-10-14T12:00:00+08:00', { heartRate: 88, bloodOxygen: 98, temperature: 36.4 }),
  ];
  const hr = resolveTrendSeries(payload(points), geom)[0];
  const moves = (hr.path.match(/M/g) ?? []).length;
  const lines = (hr.path.match(/L/g) ?? []).length;
  const gapXInPath = hr.path.includes(`${hr.points[1].x},`);
  record('N1-single-gap-no-bridge', hr.segmentCount === 0 && moves === 2 && lines === 0 && !gapXInPath && hr.minValue === 72 && hr.maxValue === 88, {
    path: hr.path,
    segmentCount: hr.segmentCount,
    moves,
    lines,
    gapX: hr.points[1].x,
    gapXInPath,
    minValue: hr.minValue,
    maxValue: hr.maxValue,
    ys: hr.points.map((p) => p.y),
  });
}

// N2: 服务端倒序输入，时间正序后仍不跨缺口
{
  const points = [
    point('2026-10-14T12:00:00+08:00', { heartRate: 90 }),
    point('2026-10-14T11:30:00+08:00', { heartRate: 84 }),
    point('2026-10-14T11:00:00+08:00', { heartRate: null }),
    point('2026-10-14T10:30:00+08:00', { heartRate: 70 }),
    point('2026-10-14T10:00:00+08:00', { heartRate: 66 }),
  ];
  const hr = resolveTrendSeries(payload(points), geom)[0];
  const times = hr.points.map((p) => p.observationTime);
  const monotonic = times.every((t, i) => i === 0 || Date.parse(t) > Date.parse(times[i - 1]));
  const gapIndex = hr.points.findIndex((p) => p.value === null);
  const moves = (hr.path.match(/M/g) ?? []).length;
  const lines = (hr.path.match(/L/g) ?? []).length;
  record('N2-reverse-input-still-breaks', monotonic && gapIndex === 2 && hr.segmentCount === 2 && moves === 2 && lines === 2, {
    times,
    gapIndex,
    path: hr.path,
    segmentCount: hr.segmentCount,
    moves,
    lines,
    xs: hr.points.map((p) => p.x),
  });
}

// N3: 连续 null、首尾 null、全 null
{
  const leading = resolveTrendSeries(payload([
    point('2026-10-14T10:00:00+08:00', { heartRate: null }),
    point('2026-10-14T11:00:00+08:00', { heartRate: null }),
    point('2026-10-14T12:00:00+08:00', { heartRate: 80 }),
    point('2026-10-14T13:00:00+08:00', { heartRate: 82 }),
  ]), geom)[0];
  const trailing = resolveTrendSeries(payload([
    point('2026-10-14T10:00:00+08:00', { heartRate: 70 }),
    point('2026-10-14T11:00:00+08:00', { heartRate: 74 }),
    point('2026-10-14T12:00:00+08:00', { heartRate: null }),
    point('2026-10-14T13:00:00+08:00', { heartRate: null }),
  ]), geom)[0];
  const allNull = resolveTrendSeries(payload([
    point('2026-10-14T10:00:00+08:00'),
    point('2026-10-14T11:00:00+08:00'),
    point('2026-10-14T12:00:00+08:00'),
  ]), geom)[0];
  const double = resolveTrendSeries(payload([
    point('2026-10-14T10:00:00+08:00', { heartRate: 60 }),
    point('2026-10-14T11:00:00+08:00', { heartRate: 62 }),
    point('2026-10-14T12:00:00+08:00', { heartRate: null }),
    point('2026-10-14T13:00:00+08:00', { heartRate: null }),
    point('2026-10-14T14:00:00+08:00', { heartRate: 90 }),
    point('2026-10-14T15:00:00+08:00', { heartRate: 92 }),
  ]), geom)[0];
  record('N3-null-runs', leading.segmentCount === 1 && (leading.path.match(/L/g) ?? []).length === 1
    && trailing.segmentCount === 1 && (trailing.path.match(/L/g) ?? []).length === 1
    && allNull.path === '' && allNull.segmentCount === 0 && allNull.minValue === 0 && allNull.maxValue === 0
    && double.segmentCount === 2 && (double.path.match(/M/g) ?? []).length === 2 && (double.path.match(/L/g) ?? []).length === 2, {
    leading: { path: leading.path, segmentCount: leading.segmentCount },
    trailing: { path: trailing.path, segmentCount: trailing.segmentCount },
    allNull: { path: allNull.path, segmentCount: allNull.segmentCount, min: allNull.minValue, max: allNull.maxValue },
    doubleGap: { path: double.path, segmentCount: double.segmentCount },
  });
}

// N4: 单点、平线、相邻重复时间戳
{
  const single = resolveTrendSeries(payload([
    point('2026-10-14T12:00:00+08:00', { heartRate: 75 }),
  ]), geom)[0];
  const flat = resolveTrendSeries(payload([
    point('2026-10-14T10:00:00+08:00', { heartRate: 80 }),
    point('2026-10-14T11:00:00+08:00', { heartRate: 80 }),
    point('2026-10-14T12:00:00+08:00', { heartRate: 80 }),
  ]), geom)[0];
  const tie = resolveTrendSeries(payload([
    point('2026-10-14T12:00:00+08:00', { heartRate: 70 }),
    point('2026-10-14T12:00:00+08:00', { heartRate: null }),
    point('2026-10-14T12:00:00+08:00', { heartRate: 90 }),
  ]), geom)[0];
  const flatYs = flat.points.map((p) => p.y);
  record('N4-degenerate', single.segmentCount === 0 && single.path.startsWith('M') && (single.path.match(/L/g) ?? []).length === 0
    && single.points[0].x === geom.width / 2 && single.points[0].y === geom.height / 2
    && flat.segmentCount === 1 && flatYs.every((y) => y === geom.height / 2)
    && tie.segmentCount === 0 && (tie.path.match(/M/g) ?? []).length === 2 && (tie.path.match(/L/g) ?? []).length === 0, {
    single: { path: single.path, x: single.points[0].x, y: single.points[0].y, segmentCount: single.segmentCount },
    flat: { path: flat.path, ys: flatYs, segmentCount: flat.segmentCount },
    tie: { path: tie.path, xs: tie.points.map((p) => p.x), segmentCount: tie.segmentCount, note: '相同时间戳 sort 不稳定，但 null 仍断开两侧' },
  });
}

// N5: NaN / 非数字字符串不得被当成数值连线（typeof number 过滤）
{
  const dirty = [
    point('2026-10-14T10:00:00+08:00', { heartRate: 70 }),
    point('2026-10-14T11:00:00+08:00', { heartRate: Number.NaN }),
    point('2026-10-14T12:00:00+08:00', { heartRate: 90 }),
  ];
  const hr = resolveTrendSeries(payload(dirty), geom)[0];
  const nanKept = typeof hr.points[1].value === 'number' && Number.isNaN(hr.points[1].value as number);
  record('N5-nan-is-not-a-gap', nanKept && hr.points[1].y !== null && hr.segmentCount === 1 && (hr.path.match(/L/g) ?? []).length === 2, {
    findingCandidate: true,
    valueTypes: hr.points.map((p) => typeof p.value),
    values: hr.points.map((p) => p.value),
    ys: hr.points.map((p) => p.y),
    path: hr.path,
    segmentCount: hr.segmentCount,
    minValue: hr.minValue,
    maxValue: hr.maxValue,
    note: 'Number.NaN 的 typeof 是 number，被当作有效点进入路径；y 为 NaN，min/max 被 NaN 污染。契约只冻结 null 跳点，未冻结 NaN。demo 采样为 JSON number|null，不产生 NaN。记为观察，不单独构成验收失败，除非页面路径会注入 NaN。',
  });
}

// N6: 异常标记与 null 共存，且与 resolveVitalAbnormalFlags 同源
{
  const points = [
    point('2026-10-14T10:00:00+08:00', { heartRate: 50, bloodOxygen: 94, temperature: 35.5 }),
    point('2026-10-14T11:00:00+08:00', { heartRate: null, bloodOxygen: 98, temperature: 36.5 }),
    point('2026-10-14T12:00:00+08:00', { heartRate: 110, bloodOxygen: 99, temperature: 38 }),
  ];
  const series = resolveTrendSeries(payload(points), geom);
  const ordered = [...points].sort((a, b) => Date.parse(a.observationTime) - Date.parse(b.observationTime));
  const aligned = series.every((s) => s.points.every((p, i) => p.abnormal === resolveVitalAbnormalFlags(ordered[i])[s.key]));
  const nullNotAbnormal = series[0].points[1].abnormal === false && series[0].points[1].y === null;
  const rows = resolveHistoryRows(payload(points));
  // 列表保持输入顺序；图按时间正序。本用例输入已是正序，故逐点同序对齐。
  const listAligned = rows.every((row, i) => row.heartRate === series[0].points[i].value && row.observationTime === series[0].points[i].observationTime);
  record('N6-abnormal-and-list-same-source', aligned && nullNotAbnormal && listAligned && series[0].segmentCount === 0, {
    flags: series.map((s) => ({ key: s.key, abnormal: s.points.map((p) => p.abnormal), path: s.path })),
    listHeart: rows.map((r) => r.heartRate),
    seriesHeart: series[0].points.map((p) => p.value),
  });
}

// N7: 空 points
{
  const empty = resolveTrendSeries(payload([]), geom);
  record('N7-empty-points', empty.length === 3 && empty.every((s) => s.points.length === 0 && s.path === '' && s.segmentCount === 0), {
    keys: empty.map((s) => s.key),
    paths: empty.map((s) => s.path),
  });
}

// N8: 非法时间戳不抛错，但排序为 NaN 比较（记录行为，不预设失败）
{
  let threw = false;
  let detail: Record<string, unknown> = {};
  try {
    const hr = resolveTrendSeries(payload([
      point('not-a-date', { heartRate: 70 }),
      point('2026-10-14T12:00:00+08:00', { heartRate: 80 }),
    ]), geom)[0];
    detail = {
      times: hr.points.map((p) => p.observationTime),
      path: hr.path,
      segmentCount: hr.segmentCount,
      xs: hr.points.map((p) => p.x),
    };
  } catch (error) {
    threw = true;
    detail = { error: error instanceof Error ? error.message : String(error) };
  }
  record('N8-invalid-timestamp-does-not-throw', !threw, {
    threw,
    ...detail,
    note: '契约要求 observationTime 可解析。非法时间戳 Date.parse 为 NaN，sort 比较为 NaN，顺序未定义但不抛错。demo 路径时间戳由服务端 Date 生成。',
  });
}

const summary = {
  ranAt: new Date().toISOString(),
  geometry: geom,
  caseCount: results.length,
  passed: results.filter((r) => r.pass).length,
  failed: results.filter((r) => !r.pass).map((r) => r.id),
  results,
};

writeFileSync(outPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ outPath, passed: summary.passed, failed: summary.failed }, null, 2));
if (summary.failed.length > 0) process.exitCode = 1;
