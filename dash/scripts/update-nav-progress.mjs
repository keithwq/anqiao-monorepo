import fs from 'fs';

const p = JSON.parse(fs.readFileSync('docs/traceability/progress.json', 'utf8'));

// Update frozen spec for hall-cruise to v1.3
p.frozenSpecs['docs/spec/hall-cruise.md'] = 'DASH-HALL-CRUISE-2026-10-16-v1.3';

// Add NAV package to specPaths and frozenSpecs
p.specPaths['DASH-HALL-NAV-2026-10-16-v1.0'] = 'docs/engineering/task-packages/DASH-HALL-NAV-001.md';
p.frozenSpecs['docs/engineering/task-packages/DASH-HALL-NAV-001.md'] = 'DASH-HALL-NAV-2026-10-16-v1.0';

// Register 6 acceptance states as planned
for (let i = 1; i <= 6; i++) {
  const id = `DASH-HALL-NAV-${String(i).padStart(3, '0')}`;
  p.acceptanceStates[id] = {
    status: 'planned',
    spec: 'DASH-HALL-NAV-2026-10-16-v1.0',
    note: '大厅底部导航栏与巡航开关（v1.3新增）'
  };
}

// Add labels
p.acceptanceLabels['DASH-HALL-NAV-001'] = '导航结构与高亮';
p.acceptanceLabels['DASH-HALL-NAV-002'] = '巡航开关';
p.acceptanceLabels['DASH-HALL-NAV-003'] = '导航点选直达并关闭巡航';
p.acceptanceLabels['DASH-HALL-NAV-004'] = '不保留关闭状态与无持久化';
p.acceptanceLabels['DASH-HALL-NAV-005'] = '版式与可点击性';
p.acceptanceLabels['DASH-HALL-NAV-006'] = '门禁与回归';

// Add history entry
p.history.push({
  date: '2026-10-16T21:10:00+08:00',
  event: 'DASH-HALL-NAV-001 任务包已冻结（大厅底部导航栏＋巡航开关）',
  details: 'hall-cruise.md 升级 v1.3（新增 §3.1）；导航项可点击直达，点击即关闭巡航；开关位于导航栏右端；不显示倒计时或暂停时长；维度切换不保留关闭状态；大厅可操作；第三项标签随维度显示。验收编号 DASH-HALL-NAV-001~006 登记 planned，inputs.json 已生成。前置条件：DASH-UI-DEBT-001 若在其他会话执行会改写同批文件，执行时哈希校验失败即阻塞。'
});

// Update timestamp
p.updatedAt = '2026-10-16T21:10:00+08:00';

fs.writeFileSync('docs/traceability/progress.json', JSON.stringify(p, null, 2) + '\n', 'utf8');
console.log('✅ progress.json 已更新：hall-cruise v1.3 + NAV-001~006 planned');
