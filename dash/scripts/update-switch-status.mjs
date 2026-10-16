#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'fs';

const progressPath = 'docs/traceability/progress.json';
const json = JSON.parse(readFileSync(progressPath, 'utf8'));

// 更新 DASH-SWITCH-002~011
const switchIds = Array.from({ length: 10 }, (_, i) => `DASH-SWITCH-${String(i + 2).padStart(3, '0')}`);

let updated = 0;
for (const item of json.acceptanceStates) {
  if (switchIds.includes(item.id)) {
    item.status = 'implemented';
    item.tags = ['mock-backend', 'phase-1'];
    item.note = 'Mock 实现已验收（回执 20261017-010041），真实后端待 S2 阶段联调';
    item.implementationEvidence = [
      'docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/report.md',
      'docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/receipt.md',
      'docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/evidence/test-output.txt'
    ];
    updated++;
  }
}

// 更新 updatedAt
json.updatedAt = new Date().toISOString().replace('Z', '+08:00');

// 更新 summary
json.summary += '。Mock 后端 Phase 1（2026-10-17 01:08）：DASH-SWITCH-002~011（维度切换密码流）已实施并架构签收（回执 20261017-010041，deepseek-flash），状态 implemented + tags mock-backend，等待 S2 真实后端替换';

writeFileSync(progressPath, JSON.stringify(json, null, 2) + '\n', 'utf8');

console.log(`✅ 已更新 ${updated} 项 DASH-SWITCH-002~011 状态为 implemented + mock-backend`);
