// 独立审计：演示/真实混合隔离反例（DASH-HALL-DEVICE-006）
// 1) 向 demo-devices.json 临时注入 3 台 isDemo=false 的 sampling 真实设备
//    -> 验证 GET /api/device-perspective?space=demo 统计仍为 12/10/9（真实设备不混入演示汇总）
// 2) 独立调用 aggregateDeviceMetrics 于混合数据集 space=real -> 演示设备不进入真实汇总
// 运行：node evidence/raw/audit-isolation.mjs

import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { loadDemoDevices, loadDemoAlerts, aggregateDeviceMetrics } from '../../../../../../../server/routes/device-perspective.mjs';

const DEVICE_JSON = 'D:/Project/中科安樵/dash/server/data/demo-devices.json';
const BACKUP = 'D:/Project/中科安樵/dash/server/data/demo-devices.json.audit-bak2';
const BASE = 'http://127.0.0.1:3100';
const OUT = { auditSession: '20261013-140500-glm-5.3-independent-audit', ranAt: new Date().toISOString(), checks: [] };
let failures = 0;
function record(name, ok, detail) { OUT.checks.push({ name, ok, detail }); if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)}`); }

const now = Date.now();

// ---- 1) demo 聚合不混入 real 设备 ----
copyFileSync(DEVICE_JSON, BACKUP);
const original = JSON.parse(readFileSync(DEVICE_JSON, 'utf-8'));
const realDevices = [1, 2, 3].map((i) => ({
  id: `REAL-AUDIT-${i}`,
  name: `真实设备-审计注入-${i}`,
  deviceStatus: 'sampling',
  isDemo: false,
  simId: 'SIM-REAL-900' + i,
  institutionId: 'KAJIAN-REAL-001',
  lastHeartbeat: new Date(now - 60_000).toISOString(),
  lastObservationAt: new Date(now - 120_000).toISOString(),
}));
const mixed = [...original, ...realDevices];
writeFileSync(DEVICE_JSON, JSON.stringify(mixed, null, 2), 'utf-8');

try {
  const res = await fetch(`${BASE}/api/device-perspective?space=demo`);
  const data = await res.json();
  record('ISO-demo-status-200', res.status === 200, res.status);
  record('ISO-demo-no-mix', data.coverage?.registered === 12 && data.coverage?.bound === 10 && data.coverage?.sampling === 9, data.coverage);
  record('ISO-demo-breakdown-no-real', data.statusBreakdown?.sampling === 9, data.statusBreakdown);
} finally {
  copyFileSync(BACKUP, DEVICE_JSON);
}

// ---- 2) real 空间聚合不含演示设备（独立单元级验证） ----
const alerts = loadDemoAlerts();
const mixedForReal = [...realDevices, ...original.filter((d) => d.isDemo === true)];
const realSummary = aggregateDeviceMetrics(mixedForReal, alerts, { space: 'real', now });
record('ISO-real-registered', realSummary.coverage.registered === 3, realSummary.coverage);
record('ISO-real-sampling', realSummary.coverage.sampling === 3, realSummary.coverage.sampling);
record('ISO-real-no-demo', realSummary.statusBreakdown.sampling === 3 && realSummary.statusBreakdown.planned === 0 && realSummary.statusBreakdown.registered === 0, realSummary.statusBreakdown);

// 空数据聚合：分母 0 -> '-'
const emptySummary = aggregateDeviceMetrics([], [], { space: 'demo', now });
record('ISO-empty-coverage-dash', emptySummary.coverage.coverageRateFormatted === '-' && emptySummary.coverage.coverageRate === null, emptySummary.coverage);
record('ISO-empty-online-dash', emptySummary.runtime.onlineRateFormatted === '-' && emptySummary.runtime.onlineRate === null, emptySummary.runtime);

const fs = await import('node:fs');
fs.writeFileSync(new URL('./audit-isolation.out.json', import.meta.url), JSON.stringify(OUT, null, 2));
console.log(`\nSUMMARY: ${OUT.checks.length - failures}/${OUT.checks.length} passed, ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);