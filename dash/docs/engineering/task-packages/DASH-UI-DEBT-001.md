# DASH-UI-DEBT-001 实施任务包（UI 技术债清理）

版本：DASH-UI-DEBT-2026-10-16-v1.0。日期：2026-10-16。责任方：实施执行模型由架构按自主决策授权指定（报告注明实际执行模型；不可用即报告阻塞，中途不换）。任务类型：实施（技术债清理）。

本包同时是本切片的冻结契约：验收编号 DASH-UI-DEBT-001~004 以本文为准，派发即冻结。前置依赖：DASH-HALL-PROFILE-001 已交付（巡航链收口）；本包 inputs.json 由架构方于派发前按巡航链交付后基线生成，未生成前不得派发。**排程约束：必须在巡航链（ROOMS/GEO/PROFILE）全部交付后派发**——本包触及的 base.css/App.vue/运营视图/巡航占位文件均为巡航链各包基线锚点，并行会互相阻塞。

## 背景与依据（三项债均为审计/接收留档项）

1. ≤700px 垂直滚动以组件 scoped 样式（`.hall-stage-viewport` 视口高滚动容器）临时实现（DASH-UI-SIGNAL-RAIL-001），根因链（html/body/#app 高度锁定）在 `src/styles/base.css`/`src/App.vue`（当时禁改）；根因修复后回收组件层方案。
2. `server/routes/nurse-api.d.mts` 引擎分支类型声明缺口（DASH-DEMO-SIM-001 审计发现：实施报告陈述失实、行为正确但类型未落 .d.mts）。
3. 既有 loading 骨架 `skeleton-sweep` 动画未纳入 `prefers-reduced-motion` 归零覆盖（DASH-UI-SIGNAL-RAIL-AUDIT-001 观察）；及 `HallCruisePlaceholderPage.vue` 8 条 lint 风格警告（DASH-HALL-CRUISE-001 留档）。

## 验收范围

### DASH-UI-DEBT-001
移动滚动根因修复与方案回收：base.css/App.vue 高度语义修正后全站 ≤700px 自然流可垂直滚动，组件层滚动容器方案回收，多视口版式不回归。

**Given** 巡航链已交付、本地前端运行；
**When** 修正 base.css/App.vue 的高度锁定语义并回收 `.hall-stage-viewport` 组件层滚动容器，然后在 390×844/360×640 检查滚动与在 1920×1080/1280×720/1536×864/1366×768 检查版式；
**Then** ≤700px 自然流（.hall-stage static、transform none、宽度贴合视口）、无横向裁切、垂直可完整滚动；1920/1280/1536/1366 舞台视觉盒中心偏差 ≤1px、全部既有元素完整可见无重叠；回收后不残留死样式；大厅/护士台既有测试零回退。

### DASH-UI-DEBT-002
护士台路由类型声明补齐：nurse-api.d.mts 补引擎分支与既有新函数类型，类型面完整。

**Given** 当前 `server/routes/nurse-api.mjs` 实际导出与内部函数（loadDemoObservationHistory、handleNurseObservationHistory 及引擎分支）；
**When** 审查并补齐 `server/routes/nurse-api.d.mts` 声明；
**Then** .d.mts 覆盖 nurse-api.mjs 的公共/内部声明面（与 hall-api.d.mts 惯例一致）；vue-tsc --noEmit 0 错误；npm run build 成功；nurse 既有测试（station/history/trend/bp-trend/demo-sim）零回退；.mjs 行为零改动（哈希前后一致）。

### DASH-UI-DEBT-003
skeleton-sweep 动效合规：纳入 prefers-reduced-motion 归零覆盖，正常态行为不变。

**Given** `src/views/HallOperationsPerspective.vue` 既有 loading 骨架 skeleton-sweep（1.8s linear infinite）与 reduced-motion 归零块；
**When** 把 skeleton-sweep 纳入 prefers-reduced-motion: reduce 覆盖（归零块扩展至该动画）；
**Then** reduced-motion 下运行期 computed `animation-name=none`（含 loading 态实测）；正常态（无 reduced-motion）skeleton-sweep 行为不变；SignalRail 样式零改动（既有断言零回退）；ui-design-language v1.1 §2.3 动效预算其余条款不触碰。

### DASH-UI-DEBT-004
lint 清零与门禁回归。

**Given** 本切片实现完成；
**When** 对本包触及文件执行 eslint（必要时 --fix 仅限本包允许文件）并复跑全部工程门禁；
**Then** npm run lint 0 errors 且触及文件范围内 0 warnings；npm test 全绿（既有套件零回退）；npm run build 成功；node scripts/progress.mjs --no-open 退出码 0。

## 允许编辑范围

**可修改**：
- `src/styles/base.css`、`src/App.vue`（仅 ≤700px 高度/滚动语义修正；不触碰其余样式规则语义）
- `src/views/HallOperationsPerspective.vue`（仅：回收 `.hall-stage-viewport` 组件层滚动容器样式块、扩展 reduced-motion 归零块至 skeleton-sweep；SignalRail 样式与既有断言零改动）
- `src/views/HallDevicePerspective.vue`（仅同类滚动容器样式回收，如存在）
- `server/routes/nurse-api.d.mts`（仅补类型声明）
- `src/features/hall-cruise/HallCruisePlaceholderPage.vue`（仅 lint 风格修正，不改渲染语义）
- 新增 `tests/ui-debt.test.ts`（承载本包全部新断言）

**不得修改**：
- `server/routes/nurse-api.mjs`（行为零改动，哈希前后一致）、`server/**` 其余、`src/features/hall-cruise/**` 其余（占位页渲染语义不动）、`src/components/nurse/**`、`NurseStation.vue`、`src/features/hall-rooms/**`、`src/features/hall-plan/**`、`src/features/hall-profile/**`（巡航链交付物）
- `docs/**`、`scripts/**`、`docs/traceability/progress.json`、`package.json`（零新依赖）、全部既有测试文件

## 执行要求

1. 读适用 AGENTS.md；SHA-256 核对本包 inputs.json（派发时生成）；不一致即停止报告阻塞。声明假设、编辑范围与实际执行模型。
2. 测试先行（DEBT-001 多视口断言、DEBT-002 类型面断言、DEBT-003 reduced-motion 断言、DEBT-004 lint 扫描断言），保存失败输出。
3. 最小实现转绿；四门禁全绿（日志含命令＋时间戳＋退出码＋结论行）。
4. 浏览器验证：1920×1080/1280×720 版式不回归＋390×844/360×640 滚走＋loading 态 reduced-motion 实测；程序化断言＋截图落盘。

## 必交产物

`docs/reference/handoffs/DASH-UI-DEBT-001/<run-id>/`：`report.md`、`evidence/`（test-initial-failure.log、test-output.txt、lint-output.txt、build-output.txt、progress-output.txt、浏览器断言记录与截图）、`inputs.json`（执行时复核）、`receipt.md`（声明 implemented 不自签）。

## 完成条件

必交文件齐备非空；四项验收逐项覆盖；四门禁退出码 0；既有套件零回退；声明 implemented 待独立审计。

## 备注

- 与巡航链四包合并一次独立审计（审计关注：版式多视口不回归、.mjs 行为零改动哈希比对、SignalRail 断言保持）。
- 若 DEBT-001 根因修复引发更深的布局问题，如实报告并仅回收已验证部分，不强行扩大编辑面。
