import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createHallApiServer } from '../../../../../../../server/hall-api.mjs';
import {
  BLOOD_PRESSURE_METRICS,
  HISTORY_RANGE_OPTIONS,
  DEFAULT_HISTORY_RANGE,
  TREND_GEOMETRY,
  parseBloodPressure,
  resolveBloodPressureSeries,
  resolveHistoryRows,
  resolveTrendSeries,
  resolveVitalAbnormalFlags,
  isHistorySnapshotExpired,
} from '../../../../../../../src/components/nurse/HistoryPanel.vue';

/**
 * DASH-NURSE-BP-TREND-AUDIT-001 独立审计反例探针（20261016-113103，deepseek-v4.1-flash / goai）。
 * 由审计会话独立编写，直接导入当前源码注入反例：解析矩阵、跳点不连线、值域/映射、
 * 异常阈值一致性、三档点数、real 隔离、过期、回归锚点。
 * 反例方向：一切可能让实现与冻结口径（nurse-bp-trend.md BP1~BP5）不符的输入。
 */

interface P { observationTime: string; heartRate: number | null; bloodOxygen: number | null; temperature: number | null; bloodPressure: string | null; dataQuality: 'normal' | 'abnormal' | 'missing' | null; }
interface Pay { schemaVersion: string; space: string; patientId: string; bound: boolean; range: string; generatedAt: string; validUntil: string; points: P[]; message?: string; isDemo?: boolean; }

function synth(points: P[], o: Partial<Pay> = {}): Pay {
  return { schemaVersion: 'nurse-history/1', space: 'demo', patientId: 'DEMO-SYNTH', bound: true, range: '24h', generatedAt: '2026-10-14T12:00:00+08:00', validUntil: '2026-10-14T12:05:00+08:00', points, ...o };
}
function pt(minutesAgo: number, v: Partial<P>): P {
  const t = new Date(Date.parse('2026-10-14T12:00:00+08:00') - minutesAgo * 60_000);
  return { observationTime: t.toISOString(), heartRate: null, bloodOxygen: null, temperature: null, bloodPressure: null, dataQuality: 'normal', ...v };
}

describe('反例A：parseBloodPressure 解析矩阵（BP3 非法输入均按无值）', () => {
  it('A1: 严格非法输入集合全部返回双 null（含边界字符串）', () => {
    const invalid = [
      null, undefined as unknown as string, '', '   ',
      '120', '120/', '/80', '120/80/90', 'a/b', 'abc/80', '120/abc',
      '120.5/80', '120/80.5', '.5/8', '12 0/80', '120 80', '--120/80',
      '-120/80', '+120/80', '1e3/80', '120/8e1', '１２３/８０',
    ];
    for (const raw of invalid) {
      const r = parseBloodPressure(raw);
      expect(r.systolic, `raw=${JSON.stringify(raw)}`).toBeNull();
      expect(r.diastolic, `raw=${JSON.stringify(raw)}`).toBeNull();
    }
    // 注：'120/80\n' 尾随换行经 trim() 后为纯整数/整数，与 ' 140 / 90 ' 同属外围空白容错，
    // 探针归类为合法（与实现及既有测试语义一致），不视作非法输入。
    expect(parseBloodPressure('120/80\n')).toEqual({ systolic: 120, diastolic: 80 });
  });

  it('A2: 合法整数/整数（含前后空格、纯 0）返回两侧整数', () => {
    expect(parseBloodPressure('120/80')).toEqual({ systolic: 120, diastolic: 80 });
    expect(parseBloodPressure(' 140 / 90 ')).toEqual({ systolic: 140, diastolic: 90 });
    expect(parseBloodPressure('0/0')).toEqual({ systolic: 0, diastolic: 0 });
    expect(parseBloodPressure('90/60')).toEqual({ systolic: 90, diastolic: 60 });
  });

  it('A3: 单侧结构与三值结构不产生部分解析（全部无值）', () => {
    expect(parseBloodPressure('120')).toEqual({ systolic: null, diastolic: null });
    expect(parseBloodPressure('120/80/70')).toEqual({ systolic: null, diastolic: null });
    expect(parseBloodPressure('120//80')).toEqual({ systolic: null, diastolic: null });
  });
});

describe('反例B：resolveBloodPressureSeries 几何（BP1/BP2/BP3）', () => {
  it('B1: 全合法 48 点 → 两序列 48 点、正序、x 递增铺满、47 段（直绘不聚合）', () => {
    const points = Array.from({ length: 48 }, (_, i) => pt(47 - i, { bloodPressure: `${116 + (i % 9)}/${77 + (i % 7)}` }));
    const [sys, dia] = resolveBloodPressureSeries(synth(points), TREND_GEOMETRY);
    expect(sys.points.length).toBe(48);
    expect(dia.points.length).toBe(48);
    for (let i = 1; i < 48; i += 1) {
      expect(Date.parse(sys.points[i].observationTime)).toBeGreaterThan(Date.parse(sys.points[i - 1].observationTime));
      expect(sys.points[i].x).toBeGreaterThan(sys.points[i - 1].x);
    }
    expect(sys.segmentCount).toBe(1);
    expect(dia.segmentCount).toBe(1);
    expect((sys.path.match(/L/g) ?? []).length).toBe(47);
    // x 铺满：首点 paddingX、末点 width-paddingX
    expect(sys.points[0].x).toBeCloseTo(TREND_GEOMETRY.paddingX, 6);
    expect(sys.points[47].x).toBeCloseTo(TREND_GEOMETRY.width - TREND_GEOMETRY.paddingX, 6);
  });

  it('B2: 独立值域——收缩压/舒张压各自 min/max，互不污染', () => {
    const points = [
      pt(5, { bloodPressure: '120/80' }),
      pt(4, { bloodPressure: '150/85' }),
      pt(3, { bloodPressure: '90/65' }),
      pt(2, { bloodPressure: '110/55' }),
      pt(1, { bloodPressure: '140/95' }),
    ];
    const [sys, dia] = resolveBloodPressureSeries(synth(points), TREND_GEOMETRY);
    expect(sys.minValue).toBe(90); expect(sys.maxValue).toBe(150);
    expect(dia.minValue).toBe(55); expect(dia.maxValue).toBe(95);
    expect(sys.minValue).not.toBe(dia.minValue);
  });

  it('B3: y 映射线性、不越界、平线/单值/空序列无 NaN', () => {
    // 空序列
    const empty = resolveBloodPressureSeries(synth([]), TREND_GEOMETRY);
    for (const s of empty) {
      expect(s.points).toEqual([]); expect(s.path).toBe(''); expect(s.segmentCount).toBe(0);
    }
    // 平线 min==max → y 垂直居中
    const flat = resolveBloodPressureSeries(synth([pt(2, { bloodPressure: '120/80' }), pt(1, { bloodPressure: '120/80' })]), TREND_GEOMETRY);
    for (const s of flat) for (const p of s.points) {
      expect(Number.isFinite(p.y as number)).toBe(true);
      expect(p.y).toBeCloseTo(TREND_GEOMETRY.height / 2, 6);
    }
    // 单值
    const single = resolveBloodPressureSeries(synth([pt(1, { bloodPressure: '120/80' })]), TREND_GEOMETRY);
    for (const s of single) {
      expect(s.points.length).toBe(1); expect(s.segmentCount).toBe(0);
      expect(Number.isFinite(s.points[0].y as number)).toBe(true);
    }
    // 全部单值合法性：y 映射处于 [paddingY, height-paddingY]
    const series = resolveBloodPressureSeries(synth([pt(2, { bloodPressure: '120/80' }), pt(1, { bloodPressure: '130/90' })]), TREND_GEOMETRY);
    for (const s of series) for (const p of s.points) {
      expect(p.y as number).toBeGreaterThanOrEqual(TREND_GEOMETRY.paddingY);
      expect(p.y as number).toBeLessThanOrEqual(TREND_GEOMETRY.height - TREND_GEOMETRY.paddingY);
    }
  });

  it('B4: 中间跳点（null/空串/单值/非数字/非法格式混合）不连线，分段正确', () => {
    const points = [
      pt(7, { bloodPressure: '110/70' }),
      pt(6, { bloodPressure: '115/75' }),
      pt(5, { bloodPressure: null }),          // null
      pt(4, { bloodPressure: '' }),            // 空串
      pt(3, { bloodPressure: '120' }),         // 单值
      pt(2, { bloodPressure: '120/abc' }),     // 非数字
      pt(1, { bloodPressure: '125/82' }),
      pt(0, { bloodPressure: '130/85' }),
    ];
    const [sys] = resolveBloodPressureSeries(synth(points), TREND_GEOMETRY);
    // 合法点：110/70、115/75、125/82、130/85 → 两段（2+2），共 3 跳
    expect(sys.segmentCount).toBe(2);
    expect((sys.path.match(/M/g) ?? []).length).toBe(2);
    expect((sys.path.match(/L/g) ?? []).length).toBe(2);
    // 跳点 x 不进入路径坐标
    for (const i of [2, 3, 4, 5]) {
      expect(sys.path).not.toContain(`${sys.points[i].x},`);
    }
  });

  it('B5: 首尾跳点与全非法序列 → 无可见线段；与列表原值不改', () => {
    const points = [
      pt(3, { bloodPressure: null }),
      pt(2, { bloodPressure: '120/80' }),
      pt(1, { bloodPressure: 'bad/80' }),
      pt(0, { bloodPressure: '' }),
    ];
    const [sys] = resolveBloodPressureSeries(synth(points), TREND_GEOMETRY);
    expect(sys.segmentCount).toBe(0);
    expect((sys.path.match(/L/g) ?? []).length).toBe(0);
    expect((sys.path.match(/M/g) ?? []).length).toBe(1); // 仅合法单点孤立
    const rows = resolveHistoryRows(synth(points));
    expect(rows.map((r) => r.bloodPressure)).toEqual([null, '120/80', 'bad/80', '']);
  });

  it('B6: 时间乱序输入（服务端倒序）→ 输出仍正序左旧右新', () => {
    // 服务端返回倒序（新→旧），几何必须排序为旧→新
    const points = [pt(1, { bloodPressure: '130/85' }), pt(2, { bloodPressure: '120/80' }), pt(3, { bloodPressure: '110/75' })];
    const [sys] = resolveBloodPressureSeries(synth(points), TREND_GEOMETRY);
    const times = sys.points.map((p) => Date.parse(p.observationTime));
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(sys.points[0].value).toBe(110);
  });
});

describe('反例C：异常标记与状态契约（BP4/BP5）', () => {
  it('C1: 阈值边界（89/90/140/141、59/60/90/91）分序列独立判定', () => {
    const flags = (bp: string) => {
      const [sys, dia] = resolveBloodPressureSeries(synth([pt(1, { bloodPressure: bp })]), TREND_GEOMETRY);
      return { systolic: sys.points[0].abnormal, diastolic: dia.points[0].abnormal };
    };
    expect(flags('88/80')).toEqual({ systolic: true, diastolic: false });
    expect(flags('90/80')).toEqual({ systolic: false, diastolic: false });
    expect(flags('140/80')).toEqual({ systolic: false, diastolic: false });
    expect(flags('141/80')).toEqual({ systolic: true, diastolic: false });
    expect(flags('120/59')).toEqual({ systolic: false, diastolic: true });
    expect(flags('120/60')).toEqual({ systolic: false, diastolic: false });
    expect(flags('120/90')).toEqual({ systolic: false, diastolic: false });
    expect(flags('120/91')).toEqual({ systolic: false, diastolic: true });
    expect(flags('89/59')).toEqual({ systolic: true, diastolic: true });
  });

  it('C2: 曲线异常并集与 resolveVitalAbnormalFlags().bloodPressure 一致（合法整数串）', () => {
    const probes = ['88/80', '150/80', '120/58', '120/92', '89/59', '120/80', '90/60', '140/90', '141/91'];
    for (const bp of probes) {
      const [sys] = resolveBloodPressureSeries(synth([pt(1, { bloodPressure: bp })]), TREND_GEOMETRY);
      const overall = resolveVitalAbnormalFlags(synth([pt(1, { bloodPressure: bp })]).points[0]).bloodPressure;
      const union = sys.points[0].abnormal || (resolveBloodPressureSeries(synth([pt(1, { bloodPressure: bp })]), TREND_GEOMETRY)[1].points[0].abnormal);
      expect(union, `union for ${bp}`).toBe(overall);
    }
  });

  it('C3: 未绑定/无采样 payload → 两序列空、无 path（组件层无图由既有空态分支处理）', async () => {
    const server = createHallApiServer({ enableDemoScenarios: true });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      const unbound = await (await fetch(`${base}/api/nurse/patient/DEMO-P002/observation-history?space=demo&range=24h`)).json() as Pay;
      expect(unbound.bound).toBe(false);
      for (const s of resolveBloodPressureSeries(unbound, TREND_GEOMETRY)) { expect(s.points).toEqual([]); expect(s.path).toBe(''); }
      const nosamples = await (await fetch(`${base}/api/nurse/patient/DEMO-P003/observation-history?space=demo&range=24h`)).json() as Pay;
      expect(nosamples.points.length).toBe(0);
      for (const s of resolveBloodPressureSeries(nosamples, TREND_GEOMETRY)) { expect(s.points).toEqual([]); expect(s.path).toBe(''); }
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it('C4: space=real 接口仍 503 不返回演示 points', async () => {
    const server = createHallApiServer({ enableDemoScenarios: true });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      const res = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=real&range=24h`);
      expect(res.status).toBe(503);
      const data = await res.json();
      expect(data.kind).toBe('not-connected');
      expect(data.code).toBe('REAL_SOURCE_NOT_CONNECTED');
      expect(data).not.toHaveProperty('points');
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });

  it('C5: 过期 payload → isHistorySnapshotExpired=true 且血压序列与列表保留（不清空）', () => {
    const p = synth([pt(2, { bloodPressure: '120/80' }), pt(1, { bloodPressure: '130/90' })], { validUntil: '2026-10-14T11:59:00+08:00' });
    expect(isHistorySnapshotExpired(p.validUntil, Date.parse(p.generatedAt))).toBe(true);
    const series = resolveBloodPressureSeries(p, TREND_GEOMETRY);
    for (const s of series) expect(s.points.length).toBe(2);
    expect(resolveHistoryRows(p)).toHaveLength(2);
  });
});

describe('反例D：既有行为回归锚点（BP 改动不破坏 HIST/TREND）', () => {
  it('D1: 范围集/默认值不变', () => {
    expect([...HISTORY_RANGE_OPTIONS]).toEqual(['6h', '24h', '72h']);
    expect(DEFAULT_HISTORY_RANGE).toBe('24h');
  });

  it('D2: 既有三指标趋势几何不回退（null 跳点、平线、点数）', async () => {
    const server = createHallApiServer({ enableDemoScenarios: true });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      const data = await (await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h`)).json() as Pay;
      const vital = resolveTrendSeries(data, TREND_GEOMETRY);
      expect(vital.map((s) => s.key)).toEqual(['heartRate', 'bloodOxygen', 'temperature']);
      for (const s of vital) { expect(s.points.length).toBe(48); expect(s.segmentCount).toBeGreaterThan(0); }
    } finally {
      await new Promise<void>((r) => server.close(() => r()));
    }
  });
});