# DASH-HALL-OPS-SMP-001 实施任务包

版本：DASH-HALL-OPS-SMP-2026-10-14-v1.0。日期：2026-10-14。责任方：GLM（用户 2026-10-14 指定承担业务实现与测试，本轮派发以此为准；原默认 Gemini 3.8 Flash 不再适用）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-HALL-OPS-SMP-001~004 以本文为准，派发即冻结。

## 任务目标

关闭 GAP-OPS-01：大厅运营页对齐 [operations-metrics-dictionary.md](../../spec/operations-metrics-dictionary.md) v1.0（frozen）的小样本保护规则（5 人阈值，用户 2026-10-13 裁定）。缺口事实：Controller（`src/features/hall-overview/index.ts`）对 `0 < occupied < 5` 仍返回百分比（登记于 [DASH-UI-RESKIN-001-quality-check.md](../reviews/DASH-UI-RESKIN-001-quality-check.md) 裁定 4）。

范围限定（防蔓延）：

- **只做 OPS-01（入住率）与 OPS-04（床位构成）的小样本显示层保护**；
- OPS-02/03（照护任务完成率、事件处置率）当前页面无实值指标（占位面板，真实来源挂 OPEN-02），其小样本规则随真实接入切片实施，本包不做；
- 不改既有边界行为（分母 0 空态、校验失败熔断、过期机制、真实未接入 503）——它们是回归对象。

## 冻结输入

- 规则源：[operations-metrics-dictionary.md](../../spec/operations-metrics-dictionary.md) v1.0（§1.4/§1.5/§4.2/§4.4、TC-OCC-01~05）
- 行为边界：[hall-operations-overview.md](../../spec/hall-operations-overview.md) v1.0、[hall-api-feed.md](../../spec/hall-api-feed.md) v1.0、[error-protocol.md](../../spec/error-protocol.md)、[institution-boards.md](../../spec/institution-boards.md)（大厅字段投影约束表）
- 输入清单与 SHA-256：`DASH-HALL-OPS-SMP-001.inputs.json`（本包同级目录，派发时已生成）

## 验收范围

### DASH-HALL-OPS-SMP-001

**Given** 演示快照 beds = 40/3/35/2（0 < occupied < 5，字典 TC-OCC-04 算例）；
**When** Controller 计算并渲染运营页入住率；
**Then** Controller 输出 `occupancyRate = null` 且携带 `isProtected: true`、`protectionReason: "small-sample"`（字典 §4.4 契约）；页面入住率显示 `"—"` 并附辅助提示「人数不足 5 人，暂不公开展示」（§1.5 文案）；页面任何可见文本与 aria 属性不出现精确在住人数推导的百分比；状态保持 `ready`（受限），不转为 empty/invalid-data。

### DASH-HALL-OPS-SMP-002

**Given** 边界算例；
**When** occupied = 0（totalBeds = 40）或 occupied = 5（totalBeds = 40）；
**Then** occupied = 0 → 入住率正常显示 `0.0%`，不触发保护（§1.4.2）；occupied = 5 → 正常显示 `12.5%`，不触发保护；`totalBeds`、`vacant` 数值正常展示（§4.2 豁免项）；`totalBeds = 0` 的空态 `"—"` 行为不回退（TC-OCC-03）。

### DASH-HALL-OPS-SMP-003

**Given** 与 001 相同的小样本快照；
**When** 渲染床位构成（OPS-04）；
**Then** 触发保护时：`occupied` 与 `reserved` 明细数值脱敏为 `"—"`（防止经 totalBeds − vacant − reserved 反推）；构成条不再渲染可反推的分段比例，以中性占位样式呈现并标注小样本保护；`totalBeds`、`vacant` 正常显示（豁免）；页面可见文本与 aria 属性不出现 occupied 精确值。

### DASH-HALL-OPS-SMP-004

**Given** 本切片实现完成；
**When** 复跑测试与工程门禁；
**Then** 字典 TC-OCC-01~05 全部按期望通过（01/02/03/05 属既有行为，不得回退）；`npm test` 全绿、`npm run lint` 0 错误、`npm run build` 成功、`node scripts/progress.mjs --no-open` 退出码 0；已验收行为不回退（快照过期转 expired、校验失败 invalid-data、`space=real` 503、供数故障）；**expired 状态下保护同样生效**（过期不脱敏回显百分比）。

## 允许编辑范围

**可修改**：
- `src/features/hall-overview/index.ts`（保护逻辑与状态字段）
- `src/views/HallOperationsPerspective.vue`（`"—"` 与提示文案、构成条脱敏、验证场景按钮）
- `server/hall-api.mjs`（**仅新增**演示场景 `small-sample` 返回 40/3/35/2 合法快照；不得改动既有场景与任何行为路径）
- `tests/hall-overview.test.ts`、`tests/hall-api-feed.test.ts`（新增失败测试）

**不得修改**：
- `docs/` 下任何文件、`scripts/`、`server/routes/`、`server/data/`、其他 src 文件
- 既有数值口径与守恒不变量（`occupied + vacant + reserved === totalBeds`）

## 执行要求

1. **前置检查**：读适用 AGENTS.md；以 SHA-256 核对 inputs.json（PowerShell `Get-FileHash` 或 Node `crypto` 自行计算比对）；声明假设、编辑范围与实际执行模型。
2. **测试先行**：先写失败测试——001（controller 保护输出 + 页面渲染）、002（0 与 5 两个边界）、003（构成脱敏）、004（expired 保护一致性）；保存失败输出与退出码。
3. **最小实现**转绿；新增 server 演示场景 `small-sample`（40/3/35/2）与页脚验证场景按钮供浏览器核验。
4. **回归**：`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全部通过，保存原始日志。
5. **浏览器验证**（1920×1080）：触发 `small-sample` 场景截图（入住率 `"—"`＋提示、构成脱敏占位）；正常场景截图（60.0% 不回退）。

## 必交产物

`docs/reference/handoffs/DASH-HALL-OPS-SMP-001/<run-id>/`：

1. `report.md`（包版本、执行模型、哈希核对、编辑清单、四项验收逐项说明、限制）
2. `evidence/`：`test-initial-failure.log`、`test-output.txt`、`lint-output.txt`、`build-output.txt`、`progress-output.txt`、截图（small-sample 场景 + 正常场景）
3. `inputs.json`（执行时输入哈希复核）
4. `receipt.md`（摘要、证据索引、声明 implemented 不自签）

## 完成条件

必交文件齐备非空；四项验收逐项覆盖；测试全绿、lint/build/progress 退出码 0；声明 implemented 待独立审计。

## 交回方式

```
DASH-HALL-OPS-SMP-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-HALL-OPS-SMP-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 执行模型默认 Gemini 3.8 Flash；若用户另行指定（如 GLM 5.3），以派发指令为准并在报告中注明。
- 本切片交付后派发独立审计（模型由用户按次选择）；视觉按常设裁定以程序化证据为准。
