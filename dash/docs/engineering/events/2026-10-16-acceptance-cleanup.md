# 验收项清理与补录（2026-10-16）

## 执行时间
2026-10-16 23:45 ~ 23:55

## 执行人
架构方自主推进（用户授权）

## 背景
- 用户授权架构方按 SPEC 规范自主推进
- 发现两次派发失误（DASH-NURSE-PHASE1-001、DASH-HALL-CRUISE-001）
- 发现 16 项已冻结但未录入的验收项

## 执行动作

### 1. 升级 DASH-HALL-OVERVIEW-006 状态
- **验收项**：DASH-HALL-OVERVIEW-006（ARIA 可及性 open）
- **原状态**：`implemented`
- **新状态**：`independently-accepted`
- **依据**：架构方签收决议 `docs/engineering/reviews/DASH-HALL-OVERVIEW-AUDIT-acceptance.md`
- **结果**：conditional-pass，附带遗留项 `DASH-UI-LAYOUT-FIX-001`

### 2. 补录 16 项已冻结验收项
新增验收项全部标记为 `planned`，等待前置条件满足：

#### DASH-SWITCH-002~011（10 项）
- **SPEC**：`docs/spec/perspective-switch.md` v1.2
- **内容**：维度切换密码流程
- **阻塞原因**：等待后台密码校验接口实现

#### DASH-NURSE-OP-001/002（2 项）
- **SPEC**：`docs/spec/institution-boards.md` v1.2
- **内容**：护士台运营维度
- **阻塞原因**：等待与 saas 业务契约对齐

#### DASH-SCOPE-001, DASH-SPACE-001, DASH-DATA-002（3 项）
- **SPEC**：`docs/spec/institution-boards.md` v1.2
- **内容**：机构看板设计基线
- **阻塞原因**：等待 MySQL 表/字段映射、权限有效期冻结

#### DASH-BIND-001（1 项）
- **SPEC**：`docs/spec/device-lifecycle.md` v1.1
- **内容**：设备绑定分母定义
- **性质**：设计验收

### 3. 记录废弃派发
- **DASH-NURSE-PHASE1-001**：已在 2026-10-13 以不同路径交付（`src/views/NurseStation.vue`），验收项 DASH-NURSE-001~008 已 independently-accepted
- **DASH-HALL-CRUISE-001**：已在之前的切片中交付，树上已是 v1.3，包含 ROOMS/GEO/PROFILE/NAV 等后续切片
- **根本原因**：架构方未核对 progress.json，直接读取 task-packages.md 中的旧任务包
- **改进措施**：下次派发前必须优先读取 progress.json，验证 inputs.json 基线哈希与当前树匹配

## 最终状态
- **总计**：125 项验收
- **independently-accepted**：109 项（87.2%）
- **implemented**：0 项
- **planned**：16 项（12.8%）

## 产物
- ✅ `docs/traceability/progress.json` 更新（125 项验收）
- ✅ `scripts/add-acceptance-items.mjs` 新建（批量添加验收项工具）
- ✅ 两个 BLOCKED 派发记录（deepseek-flash 执行者判断正确）

## 参考
- 架构方签收决议：`docs/engineering/reviews/DASH-HALL-OVERVIEW-AUDIT-acceptance.md`
- BLOCKED 报告：`docs/reference/handoffs/DASH-NURSE-PHASE1-001/20261016-nursephase1-v1/blocker-report.md`
- BLOCKED 报告：`docs/reference/handoffs/DASH-HALL-CRUISE-001/20261016-233654/report.md`
