# DASH-NURSE-PHASE2-001 实施任务包

版本：DASH-NURSE-PHASE2-001-2026-10-14-v1.1。日期：2026-10-14。责任方：实施执行模型由用户按次选择（2026-10-14 v1.1 更新：Antigravity 渠道退出，不固定品牌/型号；本包为低风险只读切片，适合执行模型在本仓库的首个任务；用户批准的并行泳道安排）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-NURSE-HIST-001~006 以 [nurse-station-phase2.md](../../spec/nurse-station-phase2.md) v1.0 为准，派发即冻结。

## 派发前置条件（硬）

**派发前置已满足（2026-10-14）**：DASH-HALL-OPS-SMP-001 已交回（GLM，run 20261014-091104，implemented 待独立审计），本包 inputs.json 已按落盘后基线生成。前置原因：本包须修改 `server/hall-api.mjs` 注册历史路由，与 SMP-001 允许编辑文件交集，同树并行会撞文件；基线哈希必须在 SMP-001 落盘后取，并复核路由区无冲突残留。

## 任务目标

按冻结 SPEC 实现护士台历史观察回查（NA-008 观察历史部分）：激活 Phase 1 工作区的灰色「历史观察」占位为可用页签，接入新后台端点 `/api/nurse/patient/{patientId}/observation-history`。

## 冻结输入

- 行为契约：[nurse-station-phase2.md](../../spec/nurse-station-phase2.md) v1.0（验收 001~006、演示数据要求、状态表）
- 回归边界：[nurse-station-phase1.md](../../spec/nurse-station-phase1.md) v1.0（DASH-NURSE-001~008 不得回退）
- 协议：[error-protocol.md](../../spec/error-protocol.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)、[device-lifecycle.md](../../spec/device-lifecycle.md)、[operations-metrics-dictionary.md](../../spec/operations-metrics-dictionary.md)（快照契约）
- 输入清单与 SHA-256：`DASH-NURSE-PHASE2-001.inputs.json`（**派发时由架构方生成**，执行者以 SHA-256 核对）

## 允许编辑范围

**可修改**：
- `server/routes/nurse-api.mjs`（新增 `handleNurseObservationHistory` 处理器与演示历史数据加载）
- `server/hall-api.mjs`（**仅新增**历史路由注册行与 import；不得改动既有路由、场景与任何行为路径）
- `server/data/`（**仅新增**演示历史数据文件，如 `demo-observation-history.json`；不得改动既有数据文件）
- `src/components/nurse/`（**仅新增** `HistoryPanel.vue` 等新组件）
- `src/components/nurse/PatientWorkspace.vue`（激活历史页签；保持既有工作区行为）
- `tests/`（**仅新增** `nurse-history.test.ts`；不得改动既有测试文件）

**不得修改**：
- `docs/` 下任何文件、`scripts/`、`src/features/`、大厅相关视图与组件、其他既有测试
- Phase 1 已验收语义与既有端点行为

## 执行要求

1. **前置检查**：读适用 AGENTS.md；以 SHA-256 核对 inputs.json；声明假设、编辑范围与实际执行模型。
2. **测试先行**：先写失败测试——001（端点供数＋页签渲染 48 点倒序）、002（三档范围过滤＋非法 range 400）、003（未绑定/无采样空态）、004（503 与 space=real）、005（演示隔离）；保存失败输出与退出码。
3. **最小实现**转绿：端点、演示历史数据（确定性固定种子）、HistoryPanel 页签。
4. **回归**：`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全部通过，保存原始日志；复跑 Phase 1 护士台测试确认不回退。
5. **浏览器验证**（1920×1080）：历史页签正常/三档范围/空态/故障/过期标注截图。

## 必交产物

`docs/reference/handoffs/DASH-NURSE-PHASE2-001/<run-id>/`：

1. `report.md`（包版本、执行模型、哈希核对、编辑清单、六项验收逐项说明、限制）
2. `evidence/`：`test-initial-failure.log`、`test-output.txt`、`lint-output.txt`、`build-output.txt`、`progress-output.txt`、截图（正常/范围切换/空态/故障）
3. `inputs.json`（执行时输入哈希复核）
4. `receipt.md`（摘要、证据索引、声明 implemented 不自签）

## 完成条件

必交文件齐备非空；六项验收逐项覆盖；测试全绿、lint/build/progress 退出码 0；Phase 1 回归不回退；声明 implemented 待独立审计。

## 交回方式

```text
DASH-NURSE-PHASE2-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-NURSE-PHASE2-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 交付后独立审计按审计克制原则（2026-10-14）由架构方决定时机与范围，可与 SMP-001 审计（DASH-HALL-OPS-SMP-AUDIT-001）合并一次执行；视觉按常设裁定以程序化证据为准。
- 本包为只读、无写操作、无真实接入依赖的低风险切片，适合执行模型在本仓库的首个任务；审计时架构方对独立性核对加严。
