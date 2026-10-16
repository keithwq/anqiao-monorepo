/**
 * 独立审计重放脚本 1/2 —— SIM-001 床位对齐 + SIM-002 人口画像（反例导向，独立断言）。
 * 不依赖实施测试文件；直接导入 server/sim 与 nurse-api 纯函数，并以 createHallApiServer 实测 HTTP。
 * 审计会话：deepseek-v4.1-flash（goai 路由）run 20261016-102956
 */
import { createHallApiServer } from '../../../../../../../server/hall-api.mjs';
import { loadDemoBeds, loadDemoPatients } from '../../../../../../../server/routes/nurse-api.mjs';
import { RESIDENT_REGISTRY, ENGINE_PATIENT_IDS, FIXTURE_PATIENT_IDS } from '../../../../../../../server/sim/profiles.mjs';
import { planDayEvents } from '../../../../../../../server/sim/episodes.mjs';
import { DEFAULT_SEED } from '../../../../../../../server/sim/rng.mjs';
import { shDayKey, shMinutesOfDay } from '../../../../../../../server/sim/time.mjs';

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

const FIXED_NOW = Date.parse('2026-10-15T14:00:00+08:00');

// ---- 找一个「无任何引擎住户活动事件」的固定时刻（保证引擎床位旗标确定性核对）----
function findCleanNow() {
  for (let step = 0; step < 48; step += 1) {
    const now = FIXED_NOW - step * 30 * 60000;
    const day = shDayKey(now);
    const m = shMinutesOfDay(now);
    const active = planDayEvents(DEFAULT_SEED, day).some((e) => m >= e.startMinute && m < e.startMinute + e.durationMinute);
    if (!active) return now;
  }
  return FIXED_NOW;
}
const CLEAN_NOW = findCleanNow();

// ============ SIM-001 床位对齐 ============
await withServer(CLEAN_NOW, async (base) => {
  const bedRes = await fetch(`${base}/api/nurse/bed-list?space=demo`);
  const bedData = await bedRes.json();
  check('SIM-001 bed-list 200', bedRes.status === 200, `status=${bedRes.status}`);
  check('SIM-001 恰 40 床', Array.isArray(bedData.beds) && bedData.beds.length === 40, `beds=${bedData?.beds?.length}`);
  check('SIM-001 space=demo & isDemo', bedData.space === 'demo' && bedData.isDemo === true, `space=${bedData.space} isDemo=${bedData.isDemo}`);

  const counts = { occupied: 0, vacant: 0, reserved: 0 };
  for (const b of bedData.beds) {
    if (b.status === 'occupied') counts.occupied += 1;
    if (b.status === 'vacant') counts.vacant += 1;
    if (b.status === 'reserved') counts.reserved += 1;
  }

  const hallRes = await fetch(`${base}/api/dash/hall-overview?space=demo`);
  const hallData = await hallRes.json();
  const hallBeds = hallData?.snapshot?.beds;
  check('SIM-001 hall standard 快照 40/24/12/4', hallBeds && hallBeds.totalBeds === 40 && hallBeds.occupied === 24 && hallBeds.vacant === 12 && hallBeds.reserved === 4,
    JSON.stringify(hallBeds));
  check('SIM-001 四数与大厅逐项相等', counts.occupied === hallBeds?.occupied && counts.vacant === hallBeds?.vacant && counts.reserved === hallBeds?.reserved && bedData.beds.length === hallBeds?.totalBeds,
    `beds=${counts.occupied}/${counts.vacant}/${counts.reserved} vs hall=${hallBeds?.occupied}/${hallBeds?.vacant}/${hallBeds?.reserved}`);

  // isDemo / floor / area 全量
  const allDemo = bedData.beds.every((b) => b.isDemo === true && b.floor === '2F' && b.area === '东区');
  check('SIM-001 全部 isDemo/2F/东区', allDemo, `beds=${bedData.beds.length}`);

  // 222-240 分配
  const byNum = new Map(bedData.beds.map((b) => [String(b.bedNumber), b]));
  const expP = ['DEMO-P021', 'DEMO-P022', 'DEMO-P023', 'DEMO-P024', 'DEMO-P025'];
  let p222ok = true;
  for (let i = 0; i < 5; i += 1) {
    const b = byNum.get(String(222 + i));
    if (!(b && b.status === 'occupied' && b.patientId === expP[i])) p222ok = false;
  }
  let p227ok = true;
  for (let i = 0; i < 10; i += 1) {
    const b = byNum.get(String(227 + i));
    if (!(b && b.status === 'vacant' && b.patientId === null && b.patientName === null)) p227ok = false;
  }
  let p237ok = true;
  for (let i = 0; i < 4; i += 1) {
    const b = byNum.get(String(237 + i));
    if (!(b && b.status === 'reserved' && b.patientId === null)) p237ok = false;
  }
  check('SIM-001 222-226 在住 P021-P025', p222ok, '222-226 occupied P021-P025');
  check('SIM-001 227-236 空床', p227ok, '227-236 vacant ×10');
  check('SIM-001 237-240 预留', p237ok, '237-240 reserved ×4');

  // 基线 21 床（201-221）：身份字段与静态旗标（基于数据文件核对，床 204/205/218 恒告警属夹具静态）
  const bedRows = loadDemoBeds();
  const base21 = bedRows.filter((b) => { const n = Number(b.bedNumber); return n >= 201 && n <= 221; });
  check('SIM-001 数据文件 201-221 保留 21 条', base21.length === 21, `rows=${base21.length}`);
  const baseOk = base21.every((b) => b.bedNumber && b.area === '东区' && b.floor === '2F' && b.isDemo === true);
  check('SIM-001 数据文件 201-221 身份字段原样', baseOk, 'area/floor/isDemo 一致');
});

// ============ SIM-002 人口画像 ============
{
  const p2125 = RESIDENT_REGISTRY.filter((r) => /^DEMO-P02[1-5]$/.test(r.patientId));
  check('SIM-002 P021-P025 5 名在 registry', p2125.length === 5, `count=${p2125.length}`);

  const surnames = ['何', '曹', '严', '金', '谢'];
  let nameOk = true;
  for (const r of p2125) {
    if (!/^[\u4e00-\u9fa5]XX$/.test(r.patientName)) nameOk = false;
    if (!surnames.includes(r.patientName.slice(0, 1))) nameOk = false;
  }
  check('SIM-002 姓名 /^[一-龥]XX$/ 且姓氏何/曹/严/金/谢', nameOk, p2125.map((r) => `${r.patientId}:${r.patientName}`).join(','));

  let ageOk = true;
  for (const r of p2125) { if (r.age < 71 || r.age > 90) ageOk = false; }
  check('SIM-002 年龄 71-90', ageOk, p2125.map((r) => `${r.patientId}:${r.age}`).join(','));

  const female = p2125.filter((r) => r.gender === '女').length;
  check('SIM-002 性别 3 女 2 男', female === 3 && p2125.length - female === 2, `女=${female} 男=${p2125.length - female}`);

  const levels = {};
  for (const r of p2125) levels[r.nursingLevel] = (levels[r.nursingLevel] ?? 0) + 1;
  check('SIM-002 护理等级 一级×2/二级×2/三级×1', levels['一级'] === 2 && levels['二级'] === 2 && levels['三级'] === 1, JSON.stringify(levels));

  let admOk = true;
  for (const r of p2125) {
    const y = Number(r.admissionDate.slice(0, 4));
    if (y < 2023 || y > 2026) admOk = false;
  }
  check('SIM-002 入住日期 2023-2026 分布', admOk, p2125.map((r) => `${r.patientId}:${r.admissionDate}`).join(','));

  let devOk = true;
  for (let i = 0; i < 5; i += 1) {
    const r = p2125[i];
    if (r.deviceId !== `DEV-DEMO-0${21 + i}` || r.deviceSIM !== `SIM-DEMO-0${21 + i}`) devOk = false;
  }
  check('SIM-002 设备号 DEV-DEMO-021~025 / SIM-DEMO-021~025', devOk, p2125.map((r) => `${r.deviceId}/${r.deviceSIM}`).join(','));

  let bedOk = true;
  for (let i = 0; i < 5; i += 1) { if (p2125[i].bedNumber !== String(222 + i)) bedOk = false; }
  check('SIM-002 床位 222-226', bedOk, p2125.map((r) => r.bedNumber).join(','));

  // 24 名名册双向一致
  const beds = loadDemoBeds();
  const patients = loadDemoPatients();
  const occupiedIds = beds.filter((b) => b.status === 'occupied').map((b) => b.patientId);
  const patientIds = patients.map((p) => p.patientId);
  const registryIds = new Set(RESIDENT_REGISTRY.map((r) => r.patientId));
  check('SIM-002 名册 24 名 + occupied 床位 24 + patients 24',
    RESIDENT_REGISTRY.length === 24 && occupiedIds.length === 24 && patientIds.length === 24,
    `registry=${RESIDENT_REGISTRY.length} occupied=${occupiedIds.length} patients=${patientIds.length}`);

  let noOrphan = true;
  for (const r of RESIDENT_REGISTRY) {
    const p = patients.find((x) => x.patientId === r.patientId);
    if (!p || p.bedNumber !== r.bedNumber || p.deviceId !== r.deviceId || p.isDemo !== true) noOrphan = false;
  }
  for (const p of patients) { if (!registryIds.has(p.patientId)) noOrphan = false; }
  for (const pid of occupiedIds) { if (!registryIds.has(pid)) noOrphan = false; }
  for (const r of RESIDENT_REGISTRY) {
    const b = beds.find((x) => x.bedNumber === r.bedNumber);
    if (!b || b.status !== 'occupied' || b.patientId !== r.patientId) noOrphan = false;
  }
  check('SIM-002 双向一致（无孤儿床位/住户）', noOrphan, 'registry↔patients↔occupied beds');

  // 7 名夹具档案与数据文件一致
  const fixtureEntries = RESIDENT_REGISTRY.filter((r) => FIXTURE_PATIENT_IDS.includes(r.patientId));
  let fixtureOk = fixtureEntries.length === 7;
  for (const f of fixtureEntries) {
    const p = patients.find((x) => x.patientId === f.patientId);
    if (!p) { fixtureOk = false; continue; }
    if (p.patientName !== f.patientName || p.gender !== f.gender || p.age !== f.age ||
        p.admissionDate !== f.admissionDate || p.nursingLevel !== f.nursingLevel ||
        p.bedNumber !== f.bedNumber || p.deviceId !== f.deviceId || p.isDemo !== true) fixtureOk = false;
  }
  check('SIM-002 7 名夹具档案原样（与 patients 文件逐字段一致）', fixtureOk, `fixtures=${fixtureEntries.length}`);

  // 夹具在观察/历史文件中保留、引擎不落静态
  const { loadDemoObservations, loadDemoObservationHistory } = await import('../../../../../../../server/routes/nurse-api.mjs');
  const obs = loadDemoObservations();
  const hist = loadDemoObservationHistory();
  const obsKeys = Object.keys(obs).filter((k) => k !== '_meta');
  const histKeys = Object.keys(hist).filter((k) => k !== '_meta');
  const obsFixtureOnly = obsKeys.every((k) => FIXTURE_PATIENT_IDS.includes(k)) && obsKeys.length === 7;
  const histFixtureOnly = histKeys.every((k) => FIXTURE_PATIENT_IDS.includes(k)) && histKeys.length === 7;
  const engineInStatic = obsKeys.some((k) => ENGINE_PATIENT_IDS.includes(k)) || histKeys.some((k) => ENGINE_PATIENT_IDS.includes(k));
  check('SIM-002 观察/历史文件缩编为 7 名夹具专用且无引擎条目', obsFixtureOnly && histFixtureOnly && !engineInStatic,
    `obs=[${obsKeys.join(',')}] hist=[${histKeys.join(',')}]`);
}

console.log(`\nSUMMARY sim-1: ${results.filter((r) => r.ok).length}/${results.length} pass`);
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
