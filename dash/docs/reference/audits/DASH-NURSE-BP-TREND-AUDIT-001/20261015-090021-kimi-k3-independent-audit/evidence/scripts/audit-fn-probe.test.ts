import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createHallApiServer } from '../../../../../../../server/hall-api.mjs';
import {
  BLOOD_PRESSURE_METRICS, HISTORY_RANGE_OPTIONS, DEFAULT_HISTORY_RANGE, TREND_GEOMETRY,
  TREND_METRICS, isHistorySnapshotExpired, parseBloodPressure, resolveBloodPressureSeries,
  resolveHistoryEmptyState, resolveHistoryRows, resolveTrendSeries, resolveVitalAbnormalFlags,
} from '../../../../../../../src/components/nurse/HistoryPanel.vue';

/**
 * DASH-NURSE-BP-TREND-AUDIT-001 独立函数级几何探针。
 * 由审计会话按冻结 SPEC（nurse-bp-trend.md BP1~BP5）独立编写，直接导入当前源码验证几何契约。
 */

interface HistoryPointRaw {
  observationTime: string; heartRate: number | null; bloodOxygen: number | null;
  temperature: number | null; bloodPressure: string | null;
  dataQuality: 'normal' | 'abnormal' | 'missing' | null;
}
interface HistoryPayloadRaw {
  schemaVersion: string; space: string; patientId: string; bound: boolean; range: string;
  generatedAt: string; validUntil: string; points: HistoryPointRaw[];
  message?: string; isDemo?: boolean;
}

function synth(points: HistoryPointRaw[], overrides: Partial<HistoryPayloadRaw> = {}): HistoryPayloadRaw {
  return { schemaVersion: 'nurse-history/1', space: 'demo', patientId: 'DEMO-SYNTH', bound: true,
    range: '24h', generatedAt: '2026-10-14T12:00:00+08:00', validUntil: '2026-10-14T12:05:00+08:00',
    points, ...overrides };
}
function pt(minutesAgo: number, v: Partial<HistoryPointRaw>): HistoryPointRaw {
  const t = new Date(Date.parse('2026-10-14T12:00:00+08:00') - minutesAgo * 60_000);
  return { observationTime: t.toISOString(), heartRate: null, bloodOxygen: null, temperature: null,
    bloodPressure: null, dataQuality: 'normal', ...v };
}

describe('BP1 指标集与标准 24h 几何', () => {
  let server: any; let base: string;
  beforeAll(async () => {
    server = createHallApiServer({ enableDemoScenarios: true });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => { await new Promise<void>((r) => server.close(() => r())); });

  it('BP1: 公共导出恰好两条血压序列（systolic/diastolic），标签/单位固定 mmHg', () => {
    expect(BLOOD_PRESSURE_METRICS.map((m) => m.key)).toEqual(['systolic', 'diastolic']);
    expect(BLOOD_PRESSURE_METRICS.map((m) => m.label)).toEqual(['收缩压', '舒张压']);
    expect(BLOOD_PRESSURE_METRICS.map((m) => m.unit)).toEqual(['mmHg', 'mmHg']);
  });

  it('BP1: 标准 24h payload → 两序列各 48 点、时间正序（左旧右新）、铺满图内坐标域、与列表同源', async () => {
    const res = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as HistoryPayloadRaw;
    const series = resolveBloodPressureSeries(data as any, TREND_GEOMETRY);
    expect(series.length).toBe(2);
    for (const s of series) {
      expect(s.points.length).toBe(48);
      const ms = s.points.map((p: any) => Date.parse(p.observationTime));
      expect([...ms].sort((a, b) => a - b)).toEqual(ms);
      expect(s.points[0].x).toBeCloseTo(TREND_GEOMETRY.paddingX, 4);
      expect(s.points[47].x).toBeCloseTo(TREND_GEOMETRY.width - TREND_GEOMETRY.paddingX, 4);
      // 与列表同源：图表正序第 i 点 = 列表倒序行 (47-i) 行同一血压原始串解析
      const rows = resolveHistoryRows(data as any);
      for (let i = 0; i < 48; i += 1) {
        const bp = parseBloodPressure(data.points[47 - i].bloodPressure);
        const v = s.key === 'systolic' ? bp.systolic : bp.diastolic;
        expect(s.points[i].value).toBe(v);
      }
    }
  });

  it('BP1: 独立值域（收缩压 min/max 与舒张压不同）且 y 映射不越界', async () => {
    const res = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h`);
    const data = (await res.json()) as HistoryPayloadRaw;
    const [sys, dia] = resolveBloodPressureSeries(data as any, TREND_GEOMETRY);
    const sysV = data.points.map((p) => parseBloodPressure(p.bloodPressure).systolic).filter((v): v is number => v !== null);
    const diaV = data.points.map((p) => parseBloodPressure(p.bloodPressure).diastolic).filter((v): v is number => v !== null);
    expect(sys.minValue).toBe(Math.min(...sysV));
    expect(sys.maxValue).toBe(Math.max(...sysV));
    expect(dia.minValue).toBe(Math.min(...diaV));
    expect(dia.maxValue).toBe(Math.max(...diaV));
    expect(sys.maxValue - sys.minValue).not.toBe(dia.maxValue - dia.minValue);
    const { height, paddingY } = TREND_GEOMETRY;
    for (const p of sys.points) {
      expect(p.y as number).toBeGreaterThanOrEqual(paddingY - 1e-6);
      expect(p.y as number).toBeLessThanOrEqual(height - paddingY + 1e-6);
    }
  });
});

describe('BP2 范围联动 6h/24h/72h', () => {
  let server: any; let base: string;
  beforeAll(async () => {
    server = createHallApiServer({ enableDemoScenarios: true });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => { await new Promise<void>((r) => server.close(() => r())); });

  it('BP2: 范围选择器语义不变（6h/24h/72h，默认 24h）；三档点数 12/48/144 无残留', async () => {
    expect([...HISTORY_RANGE_OPTIONS]).toEqual(['6h', '24h', '72h']);
    expect(DEFAULT_HISTORY_RANGE).toBe('24h');
    for (const [range, n] of [['6h', 12], ['24h', 48], ['72h', 144]] as const) {
      const res = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=${range}`);
      const data = (await res.json()) as HistoryPayloadRaw;
      for (const s of resolveBloodPressureSeries(data as any, TREND_GEOMETRY)) {
        expect(s.points.length).toBe(n);
        expect(s.segmentCount).toBe(1); // 演示数据无缺失——整段连续
      }
    }
  });
});

describe('BP3 严格解析与跳点不连线', () => {
  it('BP3: parseBloodPressure 对 null/空串/单值/非数字/非法格式一律双 null；合法整数/整数通过', () => {
    for (const raw of [null, '', '120', '120/', '/80', 'abc/80', '120/abc', '120.5/80', '120/80.5', '12 0/80', '120 80', '--120/80']) {
      const r = parseBloodPressure(raw);
      expect(r.systolic, `raw=${String(raw)}`).toBeNull();
      expect(r.diastolic, `raw=${String(raw)}`).toBeNull();
    }
    expect(parseBloodPressure('120/80')).toEqual({ systolic: 120, diastolic: 80 });
    expect(parseBloodPressure(' 140 / 90 ')).toEqual({ systolic: 140, diastolic: 90 });
  });

  it('BP3: 非法/缺失点保留位置但不连线（M 孤立、无 L），列表原值不改', () => {
    const points = [
      pt(300, { bloodPressure: '120/80' }),
      pt(240, { bloodPressure: null }),
      pt(180, { bloodPressure: '' }),
      pt(120, { bloodPressure: '120' }),
      pt(60, { bloodPressure: '120/abc' }),
      pt(0, { bloodPressure: '140/90' }),
    ];
    const [sys, dia] = resolveBloodPressureSeries(synth(points) as any, TREND_GEOMETRY);
    expect(sys.points.map((p) => p.value)).toEqual([120, null, null, null, null, 140]);
    expect(dia.points.map((p) => p.value)).toEqual([80, null, null, null, null, 90]);
    expect(sys.segmentCount).toBe(0);
    expect((sys.path.match(/M/g) ?? []).length).toBe(2);
    expect((sys.path.match(/L/g) ?? []).length).toBe(0);
    const rows = resolveHistoryRows(synth(points) as any);
    expect(rows.map((r) => r.bloodPressure)).toEqual(['120/80', null, '', '120', '120/abc', '140/90']);
  });

  it('BP3: 跳点两侧连续段互不连接（两段折线 2M/4L）', () => {
    const points = [
      pt(240, { bloodPressure: '110/70' }), pt(210, { bloodPressure: '115/75' }),
      pt(180, { bloodPressure: '120/80' }), pt(150, { bloodPressure: 'bad/80' }),
      pt(120, { bloodPressure: '125/82' }), pt(90, { bloodPressure: '130/85' }),
      pt(60, { bloodPressure: '135/88' }),
    ];
    const [sys] = resolveBloodPressureSeries(synth(points) as any, TREND_GEOMETRY);
    expect(sys.segmentCount).toBe(2);
    expect((sys.path.match(/M/g) ?? []).length).toBe(2);
    expect((sys.path.match(/L/g) ?? []).length).toBe(4);
    expect(sys.points[3].value).toBeNull();
    expect(sys.points[3].y).toBeNull();
  });

  it('BP3 边界: 空序列与单值/平线不产生 NaN/Infinity，y 垂直居中', () => {
    for (const s of resolveBloodPressureSeries(synth([]) as any, TREND_GEOMETRY)) {
      expect(s.points).toEqual([]);
      expect(s.path).toBe('');
    }
    for (const s of resolveBloodPressureSeries(synth([pt(30, { bloodPressure: '120/80' })]) as any, TREND_GEOMETRY)) {
      expect(s.points.length).toBe(1);
      expect(Number.isFinite(s.points[0].y as number)).toBe(true);
      expect(s.points[0].y).toBeCloseTo(TREND_GEOMETRY.height / 2, 4);
    }
    for (const s of resolveBloodPressureSeries(synth([pt(60, { bloodPressure: '120/80' }), pt(30, { bloodPressure: '120/80' })]) as any, TREND_GEOMETRY)) {
      expect(Number.isFinite(s.points[0].y as number)).toBe(true);
      expect(s.points[0].y).toBeCloseTo(TREND_GEOMETRY.height / 2, 4);
    }
  });
});

describe('BP4 异常标记复用 NA-003 血压阈值', () => {
  it('BP4: 收缩压 <90/>140、舒张压 <60/>90 分序列判定；并集与 resolveVitalAbnormalFlags 一致', () => {
    const flag = (bp: string) => {
      const [sys, dia] = resolveBloodPressureSeries(synth([pt(30, { bloodPressure: bp })]) as any, TREND_GEOMETRY);
      return { s: sys.points[0].abnormal, d: dia.points[0].abnormal };
    };
    expect(flag('88/80')).toEqual({ s: true, d: false });
    expect(flag('150/80')).toEqual({ s: true, d: false });
    expect(flag('90/80')).toEqual({ s: false, d: false });
    expect(flag('140/80')).toEqual({ s: false, d: false });
    expect(flag('120/58')).toEqual({ s: false, d: true });
    expect(flag('120/92')).toEqual({ s: false, d: true });
    expect(flag('120/60')).toEqual({ s: false, d: false });
    expect(flag('120/90')).toEqual({ s: false, d: false });
    expect(flag('89/59')).toEqual({ s: true, d: true });
    expect(flag('141/91')).toEqual({ s: true, d: true });
    for (const bp of ['88/80', '150/80', '120/58', '120/92', '89/59', '120/80', '90/60', '140/90', '141/91']) {
      const f = flag(bp);
      const overall = resolveVitalAbnormalFlags(pt(30, { bloodPressure: bp })).bloodPressure;
      expect(f.s || f.d, `union ${bp}`).toBe(overall);
    }
  });
});

describe('BP5 状态/来源契约继承', () => {
  let server: any; let base: string;
  beforeAll(async () => {
    server = createHallApiServer({ enableDemoScenarios: true });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => { await new Promise<void>((r) => server.close(() => r())); });

  it('BP5: 未绑定/无采样对象血压序列为空（不伪造），空态判定不变', async () => {
    const p2 = await (await fetch(`${base}/api/nurse/patient/DEMO-P002/observation-history?space=demo&range=24h`)).json();
    expect(resolveHistoryEmptyState(p2).kind).toBe('unbound');
    for (const s of resolveBloodPressureSeries(p2, TREND_GEOMETRY)) { expect(s.points).toEqual([]); }
    const p3 = await (await fetch(`${base}/api/nurse/patient/DEMO-P003/observation-history?space=demo&range=24h`)).json();
    expect(resolveHistoryEmptyState(p3).kind).toBe('no-samples');
    for (const s of resolveBloodPressureSeries(p3, TREND_GEOMETRY)) { expect(s.points).toEqual([]); }
  });

  it('BP5: 供数故障 503、space=real 503（接口级不渲染演示数据）', async () => {
    const err = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h&scenario=error`);
    expect(err.status).toBe(503);
    const real = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=real&range=24h`);
    expect(real.status).toBe(503);
  });

  it('BP5: 快照过期仅标注不清空——血压图与列表保留', async () => {
    const res = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h`);
    const data = (await res.json()) as HistoryPayloadRaw;
    const expired = { ...data, validUntil: new Date(Date.parse(data.generatedAt) - 60_000).toISOString() };
    expect(isHistorySnapshotExpired(expired.validUntil, Date.parse(expired.generatedAt))).toBe(true);
    for (const s of resolveBloodPressureSeries(expired as any, TREND_GEOMETRY)) {
      expect(s.points.length).toBe(48);
      expect(s.segmentCount).toBeGreaterThan(0);
    }
    expect(resolveHistoryRows(expired as any)).toHaveLength(48);
  });
});

describe('回归抽查: 既有三项趋势与历史列表零回退', () => {
  let server: any; let base: string;
  beforeAll(async () => {
    server = createHallApiServer({ enableDemoScenarios: true });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => { await new Promise<void>((r) => server.close(() => r())); });

  it('HIST/TREND 回归: 三项体征序列（心率/血氧/体温）仍 48 点连续；列表 48 行倒序含四项指标', async () => {
    const res = await fetch(`${base}/api/nurse/patient/DEMO-P001/observation-history?space=demo&range=24h`);
    const data = (await res.json()) as HistoryPayloadRaw;
    const vital = resolveTrendSeries(data as any, TREND_GEOMETRY);
    expect(vital.map((s) => s.key)).toEqual(['heartRate', 'bloodOxygen', 'temperature']);
    expect(TREND_METRICS.map((m) => m.label)).toEqual(['心率', '血氧', '体温']);
    for (const s of vital) {
      expect(s.points.length).toBe(48);
      expect(s.segmentCount).toBeGreaterThan(0);
    }
    const rows = resolveHistoryRows(data as any);
    expect(rows).toHaveLength(48);
    const ms = rows.map((r) => Date.parse(r.observationTime));
    for (let i = 1; i < ms.length; i += 1) { expect(ms[i - 1]).toBeGreaterThan(ms[i]); }
    expect(rows[0].heartRate).not.toBeNull();
    expect(rows[0].bloodOxygen).not.toBeNull();
    expect(rows[0].temperature).not.toBeNull();
    expect(typeof rows[0].bloodPressure).toBe('string');
  });

  it('TREND 回归: null 跳点不连线、平线 y 居中（合成 payload 抽查既有行为）', () => {
    const points = [
      pt(90, { heartRate: 72 }), pt(60, { heartRate: null }), pt(30, { heartRate: 88 }),
    ];
    const hr = resolveTrendSeries(synth(points) as any, TREND_GEOMETRY)[0];
    expect(hr.points[1].value).toBeNull();
    expect(hr.points[1].y).toBeNull();
    expect(hr.segmentCount).toBe(0);
    expect((hr.path.match(/L/g) ?? []).length).toBe(0);
  });
});
