# DASH-UI-SIGNAL-RAIL-001 交付任务包

版本：DASH-UI-SIGNAL-RAIL-2026-10-15-v1.0。日期：2026-10-15。任务类型：视觉构件复活（合规版）。状态：ready-to-send。

## 背景与依据

- 运行信号轨（CARE OS / LIVE SNAPSHOT）曾以含持续动画（`signal-flow` 无限循环）的形式在 DASH-UI-RESKIN-001 审计完成后被引入，违反 [ui-design-language](../spec/ui-design-language.md) §2.3 动效预算与 VIS-07（大厅无操作期间无持续动画），作为审计后漂移移除（漂移存档：`.artifacts/drift/HallOperationsPerspective.20261014-post-audit-drift.vue`，过程记录见 progress.json 事件）。
- 用户 2026-10-15 裁定：按合规口径重新引入，仅复活信号轨这一个方向（趋势图钻取等不做）。
- 冻结依据：[ui-design-language v1.1](../spec/ui-design-language.md) §3 `SignalRail` 构件规格与 §4.1 插入规则。漂移存档仅作版式参考；其无条件"数据校验通过"文案与动画部分**不得继承**。
- 对标依据：[cockpit-comparison-2026](../reference/cockpit-comparison-2026.md) P0/P1（信息节奏偏平、缺"运行中的系统"层）。

## 目标

在大厅运营维度页（`src/views/HallOperationsPerspective.vue`）的 HallChrome 页眉与主内容区之间实现合规 SignalRail：表达已存在的 controller 状态字段，不生成新业务数值，无任何持续动画。

## 允许修改

- `src/views/HallOperationsPerspective.vue`（模板 + 组件内样式；同时清理 §6.3 媒体查询块中遗留的 `.signal-rail/.signal-label/.signal-code` 三行残留 CSS，当前约 1923–1925 行）
- 新增测试文件（建议 `tests/hall-signal-rail.test.ts`）
- 交付证据目录 `docs/reference/handoffs/DASH-UI-SIGNAL-RAIL-001/<run-id>/`

禁止修改：SPEC/ADR/追踪文件（含 progress.json）、`docs/design/tokens.css`、其他视图与组件、server/**、接口与业务口径。发现规格缺口交回架构方，不暗改。

## 执行要求

1. 先读 AGENTS.md、ui-design-language v1.1（重点 §3 SignalRail 映射表、§4.1 插入规则、§2.3 动效预算）、hall-operations-overview v1.0（controller state 七态）。以 SHA-256 核对同级 inputs.json，不一致即停止报阻塞。
2. 测试先行：先写失败测试再实现。
3. 四门禁全绿：`npm test`、`npm run lint`、`npm run build`、`npm run progress -- --no-open`。
4. 浏览器验证（真实 Chrome，参考 DASH-UI-LAYOUT-FIX-001 的多视口验证方式）：1920×1080 与 1280×720 下七个状态（ready/empty/expired/loading/invalid-data/not-connected/error，用既有演示场景与供数故障手段触发）逐态截图。
5. 执行模型由用户派发时指定；报告/回执注明实际执行模型，中途不换。

## 验收范围

### DASH-UI-SIGNAL-RAIL-001
渲染与字段来源：ready+demo 下信号轨五项齐备且字段全部来自 controller state。

**Given** 大厅运营维度 `demo` 空间、controller 状态为 `ready`；
**When** 渲染 HallOperationsPerspective；
**Then** HallChrome 与主内容区之间出现 SignalRail，含 `CARE OS / LIVE SNAPSHOT` 标签、来源隔离/数据校验/快照窗口三个状态项、右端等宽 `SNAP://<snapshotId>`；来源项显示「演示空间隔离」；全部文案与数值来自 `state.status`、`state.space`、`state.snapshot?.snapshotId`（`snapshotId` 缺失时显示 `SNAP://PENDING`）；无任何硬编码业务数值。

### DASH-UI-SIGNAL-RAIL-002
七态映射：七个 `state.status` 值逐项渲染与 ui-design-language v1.1 §3 映射表一致。

**Given** 依次触发 `ready` / `empty` / `expired` / `loading` / `invalid-data` / `not-connected` / `error` 七种状态（既有演示场景与供数故障手段）；
**When** 检查信号轨三状态项文案与点色；
**Then** 与映射表逐格一致（如 `invalid-data` 校验项为红点「数据校验失败」且不出现「校验通过」字样、`expired` 窗口项为琥珀点「窗口已过期」、`space=real` 来源项为蓝点「真实来源」）；状态点颜色与文字语义同现。

### DASH-UI-SIGNAL-RAIL-003
无持续动画：组件样式无无限循环动画，对齐 §2.3 动效预算与 VIS-07。

**Given** SignalRail 样式与运行期 DOM；
**When** 机械扫描样式定义并观察渲染；
**Then** 无 `infinite` / 无限循环 keyframes、无位移循环；`prefers-reduced-motion` 下零动画；hover 反馈 ≤200ms ease-out。

### DASH-UI-SIGNAL-RAIL-004
版式不回归：既有版式在冻结视口下完整可见、无重叠。

**Given** 真实 Chrome 多视口；
**When** 测量 HallOperationsPerspective 舞台视觉盒与既有元素位置；
**Then** 1920×1080 全部既有元素在舞台内完整可见、无重叠；1280×720、1536×864、1366×768 舞台视觉盒中心偏差 ≤1px；≤700px 移动自然流不横向裁切且可滚动；§6.3 缩放行为不变。

### DASH-UI-SIGNAL-RAIL-005
门禁与令牌：不新增硬编码十六进制色，残留 CSS 清理，四门禁全绿。

**Given** 实施完成后工作树；
**When** 运行 `npm test`、`npm run lint`、`npm run build`、`npm run progress -- --no-open` 并扫描样式；
**Then** 四门禁退出码 0；SignalRail 样式只用 tokens.css 令牌（含 color-mix 派生），零新增硬编码十六进制色；`.signal-rail/.signal-label/.signal-code` 三行媒体查询残留 CSS 已清理；其他业务文件零改动。

## 必交产物（落 docs/reference/handoffs/DASH-UI-SIGNAL-RAIL-001/<run-id>/）

- `report.md`：inputs.json 哈希核对结果、实际执行模型、变更清单、五项验收逐项说明、限制
- `receipt.md`：声明 implemented（待独立审计，不自签）
- `inputs.json`：执行时输入哈希复核
- `evidence/`：test-output.txt、lint-output.txt、build-output.txt、progress-output.txt、七态浏览器截图、多视口验证脚本与输出

## 交回方式

完成后返回：交付目录绝对路径、五项验收逐项结果、四门禁退出码、实际执行模型。遇阻塞如实写 report.md 并交回，不伪造通过。
