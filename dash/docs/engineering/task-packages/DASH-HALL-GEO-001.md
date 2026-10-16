# DASH-HALL-GEO-001 实施任务包（地理位置/设备分布页）

版本：DASH-HALL-GEO-2026-10-16-v1.0。日期：2026-10-16。责任方：实施执行模型由用户按次选择（派发时指定，报告注明实际执行模型；不可用即报告阻塞，中途不换）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-HALL-GEO-001~004 以本文为准，派发即冻结。口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.0 §五。前置依赖：DASH-HALL-CRUISE-001 与 DASH-HALL-ROOMS-001 已交付（巡航容器、平面台账与床成员/几何在位）；本包 inputs.json 由架构方于派发前按 ROOMS-001 交付后基线生成，未生成前不得派发。

## 任务目标

地理位置/设备分布页：新增只读投影端点 `GET /api/dash/hall-plan`（hall-plan/1，operations/device 两变体共用同一楼层几何），在平面台账追加 13 台设备的点位映射（设备状态读取既有台账，`demo-devices.json` 与设备聚合逻辑零改动），并把巡航序列中 `hall-plan`（运营）与 `hall-device-plan`（设备）两个占位页位替换为真实页面（SVG 楼层平面，运营变体＝房间床位状态锚点，设备变体＝设备点位在线/离线）。

范围限定（防蔓延）：

- 只做平面两变体页与其投影；不做个人画像、不做设备历史趋势下钻；
- 不使用 2D 地理地图、不引入外网地图服务、不使用真实地理坐标；
- 不改 device-perspective 聚合口径（13 台钉死值不动，OPEN-17 不重开）。

## 冻结输入

- 口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.0 §五；行为边界：[institution-boards.md](../../spec/institution-boards.md) v1.2、[hall-device-perspective.md](../../spec/hall-device-perspective.md) v1.1、[device-lifecycle.md](../../spec/device-lifecycle.md)、[error-protocol.md](../../spec/error-protocol.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)、[ui-design-language.md](../../spec/ui-design-language.md) v1.1
- 输入清单与 SHA-256：`DASH-HALL-GEO-001.inputs.json`（派发前由架构方生成）

## 验收范围

### DASH-HALL-GEO-001

平面投影契约（双变体）。

**Given** `createHallApiServer({ now: 固定时刻 })`、`space=demo`；
**When** 分别 `GET /api/dash/hall-plan?perspective=operations` 与 `?perspective=device`（缺省或非法 perspective → `400 INVALID_REQUEST`）；
**Then** 返回 `hall-plan/1`：两变体共用同一楼层几何（恰 1 层 2F 东区、10 房间矩形坐标一致，与 demo-floor-plan 台账一致）；operations 变体含房间状态计数与床锚点（床号）；device 变体含恰 13 个设备点位（deviceId、SIM 标识、名称、坐标、deviceStatus、online）；两变体响应 JSON 全文均不含姓名/patientId/patientName/年龄/性别/个体体征数值字段。

### DASH-HALL-GEO-002

与钉死口径逐项一致。

**Given** 同一固定时刻请求 `/api/dash/hall-plan?perspective=device` 与 `/api/device-perspective?space=demo`；
**When** 对比设备状态分布与在线/离线计数；
**Then** 设备点位状态分布、在线数、离线数与 device-perspective 快照聚合逐项相等（演示参考值：应在线 12、在线 10、离线 2、sampling 9、verified 1、pending_install 1、installed_unverified 1、gifted 1——以 device-perspective 实际返回为准逐项断言相等）；operations 变体房间四状态计数与同时刻 `/api/dash/hall-rooms` 逐项相等；床/房间数量与 40 床台账一致。

### DASH-HALL-GEO-003

页面集成与形态约束。

**Given** DASH-HALL-CRUISE-001 已交付、本地前端与供数服务运行；
**When** 巡航分别进入 `hall-plan`（运营）与 `hall-device-plan`（设备）页位；
**Then** 占位替换为 SVG 楼层平面页：运营变体房间矩形＋床位状态锚点着色（occupied/vacant/reserved 状态语义色＋文字），设备变体同一平面＋设备点位在线/离线着色（状态点形状+颜色+文字同现）；无 2D 地理地图、无外网地图服务、无真实地理坐标；状态机按错误协议（`scenario=error` 503、`space=real` 503 不回退演示、非法平面 invalid-data）；快照元常驻；离开页位即清理组件数据。

### DASH-HALL-GEO-004

平面切片校验与门禁。

**Given** 非法平面输入（坐标越界/负值、床不属于房、设备点位数与台账不符、房间计数与 hall-rooms 不一致）与本切片实现完成；
**When** 注入非法快照并复跑全部工程门禁；
**Then** invalid-data（无数字冒充）；隔离断言（演示恒 space='demo'，real 503 无业务字段）；`npm test` / `npm run lint` / `npm run build` / `node scripts/progress.mjs --no-open` 全绿，既有套件零回退。

## 允许编辑范围

**可新增**：
- `server/routes/hall-plan.mjs`（hall-plan/1 两变体构建与校验，纯函数可导入）
- `src/features/hall-plan/`（页面控制器与组件；组件亦可置于 `src/components/hall/`）
- `tests/hall-plan.test.ts`（新增，承载本包全部新断言）

**可修改**：
- `server/data/demo-floor-plan.json`（仅追加设备点位映射与必要的几何标注；ROOMS-001 已冻结的楼层/房间/床成员与几何字段零改动）
- `server/hall-api.mjs`（仅新增 hall-plan 路由分发）、`server/hall-api.d.mts`（仅补类型）
- `src/features/hall-cruise/`（仅 `hall-plan`、`hall-device-plan` 两处页位：占位→真实页面）

**不得修改**：
- `server/data/demo-devices.json`、`server/routes/device-perspective.mjs`（13 台台账与聚合口径钉死）、`server/data/demo-beds.json`、`server/routes/nurse-api.mjs`、`server/routes/switch-perspective.mjs`、`server/sim/**`、`server/routes/hall-rooms.mjs` 的既有投影语义
- `src/views/NurseStation.vue`、`src/components/nurse/**`
- `docs/**`、`scripts/**`、`docs/traceability/progress.json`、`package.json`（零新依赖）
- 全部既有测试文件

## 执行要求

1. **前置检查**：读适用 AGENTS.md；SHA-256 核对本包 inputs.json；不一致即停止报告阻塞。声明假设、编辑范围与实际执行模型。先跑 `npm test` 记录基线。
2. **测试先行**：按四项验收先写失败测试（含与 device-perspective/hall-rooms 双向对账、形态约束断言），保存失败输出与退出码。
3. **最小实现转绿**：点位映射＋路由＋两变体页面＋页位替换；重构后复跑门禁。
4. **回归**：四门禁全绿，保存原始日志。
5. **浏览器验证**：1920×1080 巡航走查两变体页（含错误/真实未接入/校验失败态），截图落盘。

## 必交产物

`docs/reference/handoffs/DASH-HALL-GEO-001/<run-id>/`：`report.md`、`evidence/`（test-initial-failure.log、test-output.txt、lint-output.txt、build-output.txt、progress-output.txt、浏览器断言记录与截图）、`inputs.json`（执行时复核）、`receipt.md`（声明 implemented 不自签）。

## 完成条件

必交文件齐备非空；四项验收逐项覆盖；四门禁退出码 0；既有套件零回退；声明 implemented 待独立审计。

## 交回方式

```text
DASH-HALL-GEO-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-HALL-GEO-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 设备点位坐标为平面台账合成值，仅表达分布形态；不得在页面上以点位反查住户或床号绑定（设备变体只标设备标识与状态）。
- 审计按克制原则备妥待命，可与 PROFILE 或相邻切片合并执行。
