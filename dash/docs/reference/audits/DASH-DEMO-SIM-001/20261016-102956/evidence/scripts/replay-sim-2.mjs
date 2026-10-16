/**
 * 独立审计重放脚本 2/2 —— SIM-003 昼夜节律/确定性 + SIM-004 采样一致性 + SIM-005 事件告警 + SIM-006 隔离。
 * 独立断言，不依赖实施测试文件。
 * 审计会话：deepseek-v4.1-flash（goai 路由）run 20261016-102956
 */
import { createHallApiServer } from '../../../../../../../server/hall-api.mjs';
import { DEFAULT_SEED, resolveSeed, fnv1a } from '../../../../../../../server/sim/rng.mjs';
import { RESIDENT_REGISTRY, ENGINE_PATIENT_IDS, REGULAR_ENGINE_PATIENT_IDS, FIXTURE_PATIENT_IDS, getProfile } from '../../../../../../../server/sim/profiles.mjs';
import { planDayEvents, activeEventAtMs } from '../../../../../../../server/sim/episodes.mjs';
import { buildHistoryPoints, buildCurrentObservation, buildBedRuntimeFlags } from '../../../../../../../server/sim/series.mjs';
import { shDayKey, shMinutesOfDay, shDayStartMs } from '../../../../../../../server/sim/time.mjs';

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${detail ?? ''}`);
}

async function withServer(nowMs, fn) {
  const server = createHallApiServer({ now: () => nowMs, enableDemoScenarios: true });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((r) => server.close(r));
  }
}

function parseBp(bp) {
  if (typeof bp !== 'string') return { sys: null, dia: null };
  const m = /^(\d{2,3})\/(\d{2,3})$/.exec(bp);
  if (!m) return { sys: null, dia: null };
  return { sys: Number(m[1]), dia: Number(m[2]) };
}

/** NA-03 异常视觉阈值（SPEC §3.3 明示，独立内置判定，不引用实施侧组件）。 */
function na03Abnormal(p) {
  return {
    heartRate: p.heartRate !== null && (p.heartRate < 60 || p.heartRate > 100),
    bloodOxygen: p.bloodOxygen !== null && p.bloodOxygen < 95,
    temperature: p.temperature !== null && (p.temperature < 36.0 || p.temperature > 37.5),
    bloodPressure: (() => {
      const bp = parseBp(p.bloodPressure);
      if (bp.sys === null || bp.dia === null) return false;
      return bp.sys < 90 || bp.sys > 140 || bp.dia < 60 || bp.dia > 90;
    })(),
  };
}

const FIXED_NOW = Date.parse('2026-10-15T14:00:00+08:00');

// ============ SIM-003 昼夜节律与确定性 ============
{
  // 选择一个 24h 窗口内无事件的常规引擎住户（纯函数级核对，避免事件覆盖污染钳制断言）
  function pickCleanRegular() {
    const days = [shDayKey(FIXED_NOW - 24 * 60 * 60 * 1000), shDayKey(FIXED_NOW)];
    for (const pid of REGULAR_ENGINE_PATIENT_IDS) {
      const hasEvent = days.some((d) => planDayEvents(DEFAULT_SEED, d).some((e) => e.patientId === pid));
      if (!hasEvent) return pid;
    }
    return null;
  }
  const clean = pickCleanRegular();
  check('SIM-003 存在 24h 窗口无事件的常规住户', clean !== null, `clean=${clean}`);

  if (clean) {
    const pts = buildHistoryPoints({ seed: DEFAULT_SEED, patientId: clean, nowMs: FIXED_NOW, rangeMs: 24 * 60 * 60 * 1000 });
    check('SIM-003 24h 历史恰 48 点', pts.length === 48, `n=${pts.length}`);

    const night = pts.filter((p) => { const m = shMinutesOfDay(Date.parse(p.observationTime)); return m >= 120 && m < 300; });
    const morning = pts.filter((p) => { const m = shMinutesOfDay(Date.parse(p.observationTime)); return m >= 420 && m < 540; });
    const nightMean = night.length ? night.reduce((s, p) => s + p.heartRate, 0) / night.length : NaN;
    const morningMean = morning.length ? morning.reduce((s, p) => s + p.heartRate, 0) / morning.length : NaN;
    check('SIM-003 凌晨窗(02-05)心率均值 < 晨间窗(07-09)均值 −3',
      night.length >= 4 && morning.length >= 3 && nightMean < morningMean - 3,
      `night=${night.length}(mean ${nightMean.toFixed?.(1) ?? nightMean}) morning=${morning.length}(mean ${morningMean.toFixed?.(1) ?? morningMean}) Δ=${(morningMean - nightMean).toFixed?.(1)}`);

    let clampOk = true;
    for (const p of pts) {
      if (p.heartRate < 50 || p.heartRate > 130 || p.bloodOxygen < 90 || p.bloodOxygen > 99 ||
          p.temperature < 35.8 || p.temperature > 37.4) clampOk = false;
      const bp = parseBp(p.bloodPressure);
      if (bp.sys === null || bp.dia === null || bp.sys < 95 || bp.sys > 175 || bp.dia < 55 || bp.dia > 105) clampOk = false;
      if (!Number.isFinite(p.heartRate) || !Number.isFinite(p.bloodOxygen) || !Number.isFinite(p.temperature) || p.heartRate < 0) clampOk = false;
    }
    check('SIM-003 全部值在 §3.3 钳制内且非 NaN/负值', clampOk, `points=${pts.length}`);

    // 同一 (seed, now) 两次逐字节一致（纯函数）
    const a = buildHistoryPoints({ seed: DEFAULT_SEED, patientId: clean, nowMs: FIXED_NOW, rangeMs: 24 * 60 * 60 * 1000 });
    const b = buildHistoryPoints({ seed: DEFAULT_SEED, patientId: clean, nowMs: FIXED_NOW, rangeMs: 24 * 60 * 60 * 1000 });
    check('SIM-003 同参两次逐字节一致（纯函数）', JSON.stringify(a) === JSON.stringify(b), 'stably equal');

    // HTTP 两次逐字节
    await withServer(FIXED_NOW, async (base) => {
      const url = `${base}/api/nurse/patient/${clean}/observation-history?space=demo&range=24h`;
      const [r1, r2] = await Promise.all([fetch(url), fetch(url)]);
      const t1 = await r1.text();
      const t2 = await r2.text();
      check('SIM-003 HTTP 同一 (seed,now) 两次请求逐字节一致', t1 === t2, `bytes=${t1.length}`);
    });

    // 换种子：至少半数点不同
    const other = buildHistoryPoints({ seed: 'AQ-DEMO-OTHER-SEED', patientId: clean, nowMs: FIXED_NOW, rangeMs: 24 * 60 * 60 * 1000 });
    const diff = a.filter((p, i) => p.heartRate !== other[i].heartRate).length;
    check('SIM-003 换 DASH_DEMO_SEED 后心率序列至少半数点不同', diff >= 24, `diff=${diff}/48`);
  }

  // P001 八时刻不变量
  const P001_TIMES = ['03:00', '06:30', '09:00', '12:00', '15:00', '18:00', '21:00', '23:30'].map(
    (h) => Date.parse(`2026-10-15T${h}:00+08:00`)
  );
  let p001ok = true;
  let spans = [];
  for (const t of P001_TIMES) {
    const pts = buildHistoryPoints({ seed: DEFAULT_SEED, patientId: 'DEMO-P001', nowMs: t, rangeMs: 24 * 60 * 60 * 1000 });
    if (pts.length !== 48) { p001ok = false; continue; }
    const sysV = [];
    const diaV = [];
    for (const p of pts) {
      if (p.dataQuality !== 'normal') p001ok = false;
      const flags = na03Abnormal(p);
      if (flags.heartRate || flags.bloodOxygen || flags.temperature || flags.bloodPressure) p001ok = false;
      const bp = parseBp(p.bloodPressure);
      if (bp.sys === null || bp.dia === null) p001ok = false;
      else { sysV.push(bp.sys); diaV.push(bp.dia); }
    }
    const sysSpan = Math.max(...sysV) - Math.min(...sysV);
    const diaSpan = Math.max(...diaV) - Math.min(...diaV);
    if (sysSpan < 10 || diaSpan > 6) p001ok = false;
    spans.push(`${new Date(t).toISOString().slice(11, 16)}Z:sysSpan=${sysSpan}/diaSpan=${diaSpan}`);
  }
  check('SIM-003 P001 八时刻：无 NA-03 标记/dataQuality=normal/血压可解析/收缩≥10/舒张≤6', p001ok, spans.join(' '));
}

// ============ SIM-004 采样与一致性 ============
{
  let sampleOk = true;
  let consistencyOk = true;
  let missingOk = true;
  let details = [];
  for (const pid of ENGINE_PATIENT_IDS) {
    for (const [range, expected] of [['6h', 12], ['24h', 48], ['72h', 144]]) {
      const pts = buildHistoryPoints({ seed: DEFAULT_SEED, patientId: pid, nowMs: FIXED_NOW, rangeMs: { '6h': 6, '24h': 24, '72h': 72 }[range] * 60 * 60 * 1000 });
      if (pts.length !== expected) { sampleOk = false; details.push(`${pid} ${range}=${pts.length}`); continue; }
      // 倒序且全部 ≤ now
      for (let i = 0; i < pts.length; i += 1) {
        const t = Date.parse(pts[i].observationTime);
        if (t > FIXED_NOW) { sampleOk = false; }
        if (i > 0 && Date.parse(pts[i - 1].observationTime) <= t) { sampleOk = false; }
      }
    }
    // 当前观察 = 最新历史点逐字段一致
    const obs = buildCurrentObservation({ seed: DEFAULT_SEED, patientId: pid, nowMs: FIXED_NOW });
    const hist = buildHistoryPoints({ seed: DEFAULT_SEED, patientId: pid, nowMs: FIXED_NOW, rangeMs: 24 * 60 * 60 * 1000 });
    const latest = hist[0];
    if (obs.heartRate !== latest.heartRate || obs.bloodOxygen !== latest.bloodOxygen ||
        obs.temperature !== latest.temperature || obs.bloodPressure !== latest.bloodPressure ||
        obs.dataQuality !== latest.dataQuality || obs.observationTime !== latest.observationTime) {
      consistencyOk = false;
      details.push(`${pid} current!=latest`);
    }
    if (Number(obs.minutesAgo) >= 30 || obs.isExpired !== false || obs.deviceStatus !== 'sampling' || obs.bound !== true) {
      consistencyOk = false;
      details.push(`${pid} expiry/status`);
    }
    // missing 点
    const h72 = buildHistoryPoints({ seed: DEFAULT_SEED, patientId: pid, nowMs: FIXED_NOW, rangeMs: 72 * 60 * 60 * 1000 });
    const missing = h72.filter((p) => p.dataQuality === 'missing');
    if (pid.startsWith('DEMO-P02')) {
      if (missing.length > 2) { missingOk = false; details.push(`${pid} missing=${missing.length}`); }
      for (const m of missing) {
        if (m.heartRate !== null || m.bloodOxygen !== null || m.temperature !== null || m.bloodPressure !== null) {
          missingOk = false;
          details.push(`${pid} missing point has values`);
        }
      }
    } else if (missing.length !== 0) {
      missingOk = false;
      details.push(`${pid} unexpected missing=${missing.length}`);
    }
  }
  check('SIM-004 6h/24h/72h = 12/48/144 且时间倒序全部 ≤ generatedAt', sampleOk, details.join('|') || '17×3 全对');
  check('SIM-004 当前观察=最新历史点逐字段一致 + minutesAgo<30/isExpired=false/sampling/bound=true', consistencyOk, details.join('|') || '17 名全对');
  check('SIM-004 P021-P025 missing≤2 且缺失点全 null；P001-P017 无 missing', missingOk, details.join('|') || '全对');

  // HTTP 级抽验（任意 2 名住户）
  await withServer(FIXED_NOW, async (base) => {
    for (const pid of ['DEMO-P001', 'DEMO-P025']) {
      const r = await fetch(`${base}/api/nurse/patient/${pid}/observation-history?space=demo&range=72h`);
      const d = await r.json();
      check(`SIM-004 HTTP ${pid} 72h=144`, d.points?.length === 144, `n=${d.points?.length}`);
    }
  });
}

// ============ SIM-005 事件与告警 ============
{
  const dayKey = shDayKey(FIXED_NOW);
  const dayStart = shDayStartMs(dayKey);

  // 计划器纯函数枚举
  const days = [shDayKey(FIXED_NOW - 72 * 60 * 60 * 1000), shDayKey(FIXED_NOW - 48 * 60 * 60 * 1000), shDayKey(FIXED_NOW - 24 * 60 * 60 * 1000), dayKey];
  const allEvents = days.flatMap((d) => planDayEvents(DEFAULT_SEED, d));
  let notP001 = true;
  for (const e of allEvents) {
    if (e.patientId === 'DEMO-P001' || FIXTURE_PATIENT_IDS.includes(e.patientId) || !REGULAR_ENGINE_PATIENT_IDS.includes(e.patientId)) notP001 = false;
  }
  check('SIM-005 P001 与 7 名夹具从不进事件表', notP001, `events=${allEvents.length}`);

  let dailyOk = true;
  for (const d of days) {
    const de = planDayEvents(DEFAULT_SEED, d);
    if (de.length < 1 || de.length > 6) dailyOk = false;
    const perPatient = new Set(de.map((e) => e.patientId));
    if (perPatient.size !== de.length) dailyOk = false;
  }
  check('SIM-005 每日事件实例 ∈[1,6] 且每住户每日至多 1 个', dailyOk, days.map((d) => `${d}:${planDayEvents(DEFAULT_SEED, d).length}`).join(' '));

  let concurrentOk = true;
  let maxActive = 0;
  for (let t = FIXED_NOW - 72 * 60 * 60 * 1000; t <= FIXED_NOW; t += 30 * 60000) {
    const d = shDayKey(t);
    const m = shMinutesOfDay(t);
    const active = planDayEvents(DEFAULT_SEED, d).filter((e) => m >= e.startMinute && m < e.startMinute + e.durationMinute).length;
    maxActive = Math.max(maxActive, active);
    if (active > 2) concurrentOk = false;
  }
  check('SIM-005 72h 窗口任意时刻并发活动事件 ≤2', concurrentOk, `maxActive=${maxActive}`);

  // 告警点亮/清除（HTTP 实测）
  const events = planDayEvents(DEFAULT_SEED, dayKey);
  if (events.length >= 1) {
    let chosen = events[0];
    for (const e of events) {
      if (e.durationMinute < 120) continue;
      const afterMs = dayStart + (e.startMinute + e.durationMinute + 30) * 60000;
      const d = shDayKey(afterMs);
      const m = shMinutesOfDay(afterMs);
      const conflict = planDayEvents(DEFAULT_SEED, d).some((x) => x.patientId === e.patientId && m >= x.startMinute && m < x.startMinute + x.durationMinute);
      if (!conflict) { chosen = e; break; }
    }
    const alertNow = dayStart + (chosen.startMinute + 90) * 60000;
    await withServer(alertNow, async (base) => {
      const bedRes = await fetch(`${base}/api/nurse/bed-list?space=demo`);
      const bedData = await bedRes.json();
      const bed = bedData.beds.find((b) => b.patientId === chosen.patientId);
      check('SIM-005 事件中床位 hasAlert=true/alertCount=1', bed?.hasAlert === true && bed?.alertCount === 1, `${chosen.patientId} ${chosen.type} start=${chosen.startMinute}`);

      const obsRes = await fetch(`${base}/api/nurse/patient/${chosen.patientId}/observations?space=demo`);
      const obs = await obsRes.json();
      const msg = String(obs.alertMessage ?? '');
      const fmtOk = (() => {
        switch (chosen.type) {
          case '心率偏高': case '心率偏低': return /^心率(偏高|偏低) \(\d{2,3} bpm\)$/.test(msg);
          case '血氧偏低': return /^血氧偏低 \(\d{1,2}%\)$/.test(msg);
          case '体温偏高': return /^体温偏高 \d{2}\.\d°C$/.test(msg);
          default: return false;
        }
      })();
      check('SIM-005 观察 hasAlert=true + §3.4 格式 alertMessage', obs.hasAlert === true && fmtOk, `${chosen.type} msg="${msg}"`);
    });

    const afterNow = dayStart + (chosen.startMinute + chosen.durationMinute + 30) * 60000;
    await withServer(afterNow, async (base) => {
      const bedRes = await fetch(`${base}/api/nurse/bed-list?space=demo`);
      const bedData = await bedRes.json();
      const bed = bedData.beds.find((b) => b.patientId === chosen.patientId);
      const obsRes = await fetch(`${base}/api/nurse/patient/${chosen.patientId}/observations?space=demo`);
      const obs = await obsRes.json();
      check('SIM-005 事件结束后床位旗标全部清除', bed?.hasAlert === false && bed?.alertCount === 0 && obs.hasAlert === undefined && obs.alertMessage === undefined,
        `${chosen.patientId} after=${chosen.startMinute + chosen.durationMinute + 30}`);
    });
  }

  // 全院任意时刻无告警在住床位 ≥10
  let freeOk = true;
  let minFree = Infinity;
  const probeTimes = [FIXED_NOW, dayStart + (events[0]?.startMinute ?? 90 + 90) * 60000];
  for (const t of probeTimes) {
    await withServer(t, async (base) => {
      const bedRes = await fetch(`${base}/api/nurse/bed-list?space=demo`);
      const bedData = await bedRes.json();
      const occupied = bedData.beds.filter((b) => b.status === 'occupied');
      const free = occupied.filter((b) => b.hasAlert === false).length;
      minFree = Math.min(minFree, free);
      if (free < 10) freeOk = false;
    });
  }
  check('SIM-005 任意时刻无告警在住床位 ≥10', freeOk, `minFree=${minFree}/24 occupied`);
}

// ============ SIM-006 隔离 ============
{
  await withServer(FIXED_NOW, async (base) => {
    // space=real → 503 无业务字段
    let realOk = true;
    for (const url of [
      `${base}/api/nurse/bed-list?space=real`,
      `${base}/api/nurse/patient/DEMO-P001/observations?space=real`,
      `${base}/api/nurse/patient/DEMO-P021/observation-history?space=real&range=24h`,
    ]) {
      const r = await fetch(url);
      const d = await r.json();
      if (r.status !== 503 || d.code !== 'REAL_SOURCE_NOT_CONNECTED' || d.kind !== 'not-connected') realOk = false;
      if ('heartRate' in d || 'points' in d || 'patientId' in d || 'beds' in d) realOk = false;
    }
    check('SIM-006 space=real → 503 REAL_SOURCE_NOT_CONNECTED 无业务字段', realOk, '3 endpoints × demo engine ids');

    // scenario=error → 503 SERVICE_UNAVAILABLE
    let errOk = true;
    for (const url of [
      `${base}/api/nurse/bed-list?space=demo&scenario=error`,
      `${base}/api/nurse/patient/DEMO-P001/observations?space=demo&scenario=error`,
      `${base}/api/nurse/patient/DEMO-P025/observation-history?space=demo&scenario=error&range=24h`,
    ]) {
      const r = await fetch(url);
      const d = await r.json();
      if (r.status !== 503 || d.code !== 'SERVICE_UNAVAILABLE' || d.kind !== 'error') errOk = false;
    }
    check('SIM-006 scenario=error → 503 SERVICE_UNAVAILABLE', errOk, '3 endpoints');

    // 404
    let notFoundOk = true;
    for (const pid of ['DEMO-VACANT-227', 'DEMO-NOT-EXIST']) {
      for (const url of [
        `${base}/api/nurse/patient/${pid}?space=demo`,
        `${base}/api/nurse/patient/${pid}/observations?space=demo`,
        `${base}/api/nurse/patient/${pid}/observation-history?space=demo&range=24h`,
      ]) {
        const r = await fetch(url);
        const d = await r.json();
        if (r.status !== 404 || d.code !== 'PATIENT_NOT_FOUND') notFoundOk = false;
      }
    }
    check('SIM-006 不存在对象 → 404 PATIENT_NOT_FOUND', notFoundOk, '2 ids × 3 endpoints');

    // 引擎住户恒 space=demo / isDemo=true
    let demoConstOk = true;
    for (const pid of ENGINE_PATIENT_IDS) {
      const obs = buildCurrentObservation({ seed: DEFAULT_SEED, patientId: pid, nowMs: FIXED_NOW });
      if (obs.isDemo !== true) demoConstOk = false;
      const r = await fetch(`${base}/api/nurse/patient/${pid}/observations?space=demo`);
      const d = await r.json();
      if (d.space !== 'demo' || d.isDemo !== true) demoConstOk = false;
    }
    check('SIM-006 引擎住户响应恒 space=demo/isDemo=true（纯函数+HTTP）', demoConstOk, `${ENGINE_PATIENT_IDS.length} ids`);
  });

  // 种子解析
  check('SIM-006 resolveSeed 默认 AQ-DEMO-2026 / 环境变量覆盖', resolveSeed({}) === 'AQ-DEMO-2026' && resolveSeed({ DASH_DEMO_SEED: 'X' }) === 'X', 'resolveSeed');
  // fnv1a 确定性
  check('SIM-006 fnv1a 可复现', fnv1a('AQ-DEMO-2026|DEMO-P001|slot:1') === fnv1a('AQ-DEMO-2026|DEMO-P001|slot:1'), 'fnv1a');
}

console.log(`\nSUMMARY sim-2: ${results.filter((r) => r.ok).length}/${results.length} pass`);
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
