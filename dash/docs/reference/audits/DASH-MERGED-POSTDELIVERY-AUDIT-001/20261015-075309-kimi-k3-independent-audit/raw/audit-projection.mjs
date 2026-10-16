/**
 * DASH-MERGED-POSTDELIVERY-AUDIT-001 独立投影探针（审计会话 20261015-075309-kimi-k3-independent-audit）
 * 直接导入 src/features/hall-overview/project-saas-room-state.ts（Node 24 --experimental-strip-types），
 * 独立复现 ADMISSION-001~003 纯函数契约；输出 audit-projection.out.json。
 * 运行：node --experimental-strip-types audit-projection.mjs
 */
import { projectSaasRoomState } from '../../../../../../src/features/hall-overview/project-saas-room-state.ts';
import { createHallOverviewController } from '../../../../../../src/features/hall-overview/index.ts';
import { writeFileSync } from 'node:fs';

const BASE_TIME = 1776000000000;
const results = { meta: { executedAt: new Date().toISOString() }, checks: [] };
function record(id, description, passed, details) {
  results.checks.push({ id, description, passed: Boolean(passed), details: details ?? null });
  console.log(`${passed ? 'PASS' : 'FAIL'} [${id}] ${description}`);
  if (!passed) process.exitCode = 1;
}

function roomStateBody(beds, occupancyRate, extras) {
  return {
    ok: true,
    ...(extras?.top ?? {}),
    data: {
      ...beds,
      occupancyRate,
      floors: [{ floorId: 'floor-1', ...beds, occupancyRate }],
      ...(extras?.data ?? {}),
    },
  };
}

function assertNoLeaked(value) {
  const json = JSON.stringify(value);
  for (const token of ['occupancyRate', 'floors', 'floorId', 'profileId', 'displayName', 'displayNumber', 'bedId', 'occupiedBy', 'isDemo']) {
    if (json.includes(token)) return { ok: false, token };
  }
  return { ok: true };
}

async function loadProjection(payload) {
  const projected = projectSaasRoomState(payload, { now: () => BASE_TIME });
  if (!projected.ok) throw new Error('projection failed unexpectedly');
  const controller = createHallOverviewController({
    loadOverview: async () => ({ kind: 'snapshot', snapshot: projected.snapshot }),
    now: () => BASE_TIME,
  });
  await controller.load('demo');
  const state = controller.getState();
  controller.dispose();
  return { projected, state };
}

async function main() {
  // ---- ADMISSION-001 ----
  const r1 = projectSaasRoomState(roomStateBody({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }, 0.3333333333333333), { now: () => BASE_TIME });
  record('ADM-001-projection-ok', '3/1/1/1 投影成功且四数同值、守恒', r1.ok === true && r1.snapshot.beds.totalBeds === 3 && r1.snapshot.beds.occupied === 1 && r1.snapshot.beds.vacant === 1 && r1.snapshot.beds.reserved === 1 && r1.snapshot.beds.occupied + r1.snapshot.beds.vacant + r1.snapshot.beds.reserved === r1.snapshot.beds.totalBeds, r1.ok ? r1.snapshot.beds : null);
  record('ADM-001-snapshot-shape', '快照为 hall-ops/1：space=demo、institutionLabel=示例养老机构、300s 有效期', r1.ok && r1.snapshot.schemaVersion === 'hall-ops/1' && r1.snapshot.space === 'demo' && r1.snapshot.institutionLabel === '示例养老机构' && new Date(r1.snapshot.validUntil).getTime() - new Date(r1.snapshot.generatedAt).getTime() === 5 * 60 * 1000, r1.ok ? { schemaVersion: r1.snapshot.schemaVersion, space: r1.snapshot.space, institutionLabel: r1.snapshot.institutionLabel, validity: new Date(r1.snapshot.validUntil).getTime() - new Date(r1.snapshot.generatedAt).getTime() } : null);
  const leak1 = assertNoLeaked(r1.ok ? r1.snapshot : {});
  record('ADM-001-no-leak', '快照不含 occupancyRate/floors/床号/档案标识/姓名/isDemo', leak1.ok, leak1.ok ? null : { leakedToken: leak1.token });

  // ---- ADMISSION-002 ----
  const { projected: p2, state: s2 } = await loadProjection(roomStateBody({ totalBeds: 4, occupied: 1, vacant: 2, reserved: 1 }, 0.25));
  record('ADM-002-4/1/2/1', '4/1/2/1 投影保留；controller 判 ready、occupancyRate=null、isProtected=small-sample（不展示 0.25）', p2.snapshot.beds.totalBeds === 4 && s2.status === 'ready' && s2.occupancyRate === null && s2.isProtected === true && s2.protectionReason === 'small-sample' && s2.occupancyRate !== 0.25, { beds: p2.snapshot.beds, status: s2.status, occupancyRate: s2.occupancyRate, isProtected: s2.isProtected });
  const { projected: p3, state: s3 } = await loadProjection(roomStateBody({ totalBeds: 0, occupied: 0, vacant: 0, reserved: 0 }, null));
  record('ADM-002-0/0/0/0', '0/0/0/0 投影保留；controller 判 empty、occupancyRate=null', p3.snapshot.beds.totalBeds === 0 && s3.status === 'empty' && s3.occupancyRate === null, { beds: p3.snapshot.beds, status: s3.status });

  // ---- ADMISSION-003 ----
  const invalid = [
    ['缺字段', { ok: true, data: { totalBeds: 3, occupied: 1, vacant: 1, occupancyRate: 1 / 3 } }],
    ['负数', roomStateBody({ totalBeds: 3, occupied: -1, vacant: 3, reserved: 1 }, null)],
    ['非整数', roomStateBody({ totalBeds: 3, occupied: 1.5, vacant: 0.5, reserved: 1 }, 0.5)],
    ['四数不守恒', roomStateBody({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 0 }, 1 / 3)],
    ['isDemo 在 data', roomStateBody({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }, 1 / 3, { data: { isDemo: false } })],
    ['space 在 top', roomStateBody({ totalBeds: 3, occupied: 1, vacant: 1, reserved: 1 }, 1 / 3, { top: { space: 'real' } })],
    ['saas 错误信封', { ok: false, error: { code: 'UNAUTHENTICATED', message: '会话无效或已过期', retryable: false } }],
    ['beds 明细数组', { ok: true, data: [{ bedId: 'bed-occ', displayNumber: '1-01', occupiedByProfileId: 'profile-1', displayName: '探针长者甲' }] }],
  ];
  let allInvalidPassed = true;
  const invalidDetails = [];
  for (const [name, payload] of invalid) {
    const r = projectSaasRoomState(payload, { now: () => BASE_TIME });
    const pass = r.ok === false && !('snapshot' in r);
    if (!pass) allInvalidPassed = false;
    invalidDetails.push({ name, pass });
  }
  record('ADM-003-invalid-inputs', '8 类非法输入全部失败且无床位快照', allInvalidPassed, invalidDetails);
  const demoProvider = (await import('../../../../../../src/features/hall-overview/index.ts')).createDemoHallOverviewProvider({ now: () => BASE_TIME });
  const demo = await demoProvider('demo');
  record('ADM-003-demo-40/24/12/4', '既有演示 provider 仍返回 40/24/12/4（不回退）', demo.kind === 'snapshot' && demo.snapshot.beds.totalBeds === 40 && demo.snapshot.beds.occupied === 24 && demo.snapshot.beds.vacant === 12 && demo.snapshot.beds.reserved === 4, demo.snapshot?.beds);
  const real = await (await import('../../../../../../src/features/hall-overview/index.ts')).createRealHallOverviewProvider()('real');
  record('ADM-003-real-not-connected', '既有 real provider 仍返回 not-connected（不回退）', real.kind === 'not-connected', real);

  const failed = results.checks.filter((c) => !c.passed);
  results.meta.summary = `${results.checks.length - failed.length}/${results.checks.length} 通过`;
  console.log(`\n${results.meta.summary}`);
  writeFileSync(new URL('audit-projection.out.json', import.meta.url), JSON.stringify(results, null, 2), 'utf8');
}

main().catch((err) => { console.error('Projection probe failed:', err); process.exitCode = 1; });
