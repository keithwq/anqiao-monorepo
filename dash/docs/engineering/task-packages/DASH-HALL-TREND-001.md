# DASH-HALL-TREND-001 实施任务包

版本：DASH-HALL-TREND-2026-10-14-v1.0。日期：2026-10-14。任务类型：实施。执行者：用户派发时选择的执行会话（不固定品牌/型号；执行会话在报告/回执中注明实际执行模型，中途不换、不可用即报告阻塞）。

本包同时是本切片的冻结契约：验收编号 DASH-HALL-TREND-001~004 以本文为准，派发即冻结。口径源：[operations-trends.md](../../spec/operations-trends.md) v1.0（frozen）。

## 任务目标

大厅机构运营维度「近 7 日入住趋势」面板由占位转为**真实口径的确定性演示供数**：趋势数据随运营快照返回（日级 7 点入住人数＋入住率序列），页面按 [operations-trends.md](operations-trends.md) 渲染折线，遵守小样本保护（T3）、快照/过期/故障/隔离契约。**不启用 KPI 迷你趋势线/环比（T4 禁止）**；真实投影不做（T5 限制）。

## 冻结输入

- 口径源：[operations-trends.md](../../spec/operations-trends.md) v1.0（T1~T5）
- 行为边界：[hall-operations-overview.md](../../spec/hall-operations-overview.md) v1.0、[operations-metrics-dictionary.md](../../spec/operations-metrics-dictionary.md) v1.0（公式/小样本/快照）、[error-protocol.md](../../spec/error-protocol.md) v1.0（含 2026-10-14 补登 `SERVICE_UNAVAILABLE`）、[institution-boards.md](../../spec/institution-boards.md)（大厅投影约束）、[data-isolation-model.md](../../spec/data-isolation-model.md)、[ui-design-language.md](../../spec/ui-design-language.md)（迷你趋势线启用条件）
- 输入清单与 SHA-256：`DASH-HALL-TREND-001.inputs.json`（本包同级，派发时生成）

## 验收范围

### DASH-HALL-TREND-001

**DASH-HALL-TREND-001（趋势数据与快照契约）**

**Given** 标准演示快照（beds=40，近 7 日在住人数序列）；
**When** Controller 计算运营页并携带趋势；
**Then** `trend.window='7d'`、`points` 恰 7 点、每点 `{date, occupied, occupancyRate}` 且与在住人数/总床位数按字典公式一致（`occupied/40`）、`generatedAt/validUntil` 满足快照契约（validUntil − generatedAt = 300s）；页面渲染折线含窗口标签「近 7 日」；**无任何 KPI 卡出现迷你趋势线或环比数值**（T4）。

### DASH-HALL-TREND-002

**DASH-HALL-TREND-002（小样本保护）**

**Given** 某日在住人数 = 3（0 < 3 < 5）；
**When** 渲染该日趋势点；
**Then** 该点入住率展示 "—" 并带小样本提示（沿用字典 §4.4 文案）；在住人数=0 的完整日 → 显示 0.0%（字典 §1.4.2）；整条序列无有效点 → 面板占位「暂无趋势数据」。

### DASH-HALL-TREND-003

**DASH-HALL-TREND-003（隔离与故障契约）**

**Given** `space=real`、供数故障、快照过期；
**When** 请求/渲染趋势；
**Then** `space=real` → 503 `REAL_SOURCE_NOT_CONNECTED`；供数故障 → 503 `SERVICE_UNAVAILABLE`；两者均无趋势业务数据（无 `points`）；快照过期 → 面板保留已读数据并标注「快照已过期」，不静默清空/刷新。

### DASH-HALL-TREND-004

**DASH-HALL-TREND-004（回归与工程门禁）**

**Given** 本切片实现完成；
**When** 复跑测试与门禁；
**Then** 既有行为不回退（SMP 小样本保护 0<occupied<5 入住率 "—"；totalBeds=0 空态；入住率 60.0% 等锚点）；`npm test` 全绿、`npm run lint` 0 错误、`npm run build` 成功、`node scripts/progress.mjs --no-open` 退出码 0。

## 允许编辑范围

**可修改**：
- `server/hall-api.mjs`（**仅新增**趋势演示场景分支或快照字段；不得改动既有路由、场景与任何行为路径）
- `src/features/hall-overview/index.ts`（趋势计算与状态字段）
- `src/views/HallOperationsPerspective.vue`（趋势面板渲染、小样本/过期标注、验证场景按钮）
- `tests/hall-overview.test.ts`、`tests/hall-api-feed.test.ts`（新增失败测试）

**不得修改**：
- `docs/` 下任何文件、`scripts/`、`server/routes/`、`server/data/`、其他 src 文件（含 `PatientWorkspace.vue` 等护士台文件）
- 既有数值口径与守恒不变量（`occupied + vacant + reserved === totalBeds`）；SMP 小样本保护既有行为

## 执行要求

1. **前置检查**：读适用 AGENTS.md；以 SHA-256 核对 inputs.json；声明假设、编辑范围与实际执行模型。
2. **测试先行**：先写失败测试——001（趋势数据＋快照契约＋页面渲染＋T4 无 sparkline）、002（小样本 3 人脱敏/0 人 0.0%/全空占位）、003（space=real 503、故障 503、过期标注）、004（SMP 回归锚点）；保存失败输出与退出码。
3. **最小实现转绿**：趋势计算与演示数据、页面折线、保护/过期/故障标注；新增页脚验证场景按钮（如「7 日趋势」）供浏览器核验。
4. **回归**：`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全部通过，保存原始日志。
5. **浏览器验证**（1920×1080）：趋势折线渲染（7 点＋窗口标签）、小样本日 "—"＋提示、过期标注、正常场景不回退截图。

## 必交产物

`docs/reference/handoffs/DASH-HALL-TREND-001/<run-id>/`：

1. `report.md`（包版本、执行模型、哈希核对、编辑清单、四项验收逐项说明、限制）
2. `evidence/`：`test-initial-failure.log`、`test-output.txt`、`lint-output.txt`、`build-output.txt`、`progress-output.txt`、截图（趋势正常/小样本/过期）
3. `inputs.json`（执行时输入哈希复核）
4. `receipt.md`（摘要、证据索引、声明 implemented 不自签）

## 完成条件

必交文件齐备非空；四项验收逐项覆盖；测试全绿、lint/build/progress 退出码 0；SMP 小样本保护等既有行为不回退；声明 implemented 待独立审计。

## 交回方式

```text
DASH-HALL-TREND-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-HALL-TREND-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 审计派发克制（用户 2026-10-14）：本包交付后**不自动派发独立审计**，由架构方按需决定。
- 视觉按常设裁定以程序化证据为准；截图落盘供最终统一人工核验。
- 真实投影（T5）与迟到修正（T2）不在本包；护士台/设备维度趋势不在本包。
