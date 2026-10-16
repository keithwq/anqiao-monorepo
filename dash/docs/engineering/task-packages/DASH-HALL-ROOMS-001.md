# DASH-HALL-ROOMS-001 实施任务包（房间情况页）

版本：DASH-HALL-ROOMS-2026-10-16-v1.0。日期：2026-10-16。责任方：实施执行模型由用户按次选择（派发时指定，报告注明实际执行模型；不可用即报告阻塞，中途不换）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-HALL-ROOMS-001~004 以本文为准，派发即冻结。口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.0 §四。前置依赖：DASH-HALL-CRUISE-001 已交付（巡航容器与 `hall-rooms` 占位页位在位）；本包 inputs.json 由架构方于派发前按 CRUISE-001 交付后基线生成，未生成前不得派发。

## 任务目标

房间情况页：新增大厅专用只读投影端点 `GET /api/dash/hall-rooms`（hall-rooms/1）与房间平面台账 `server/data/demo-floor-plan.json`（楼层/房间/床成员与几何），并把巡航序列中的 `hall-rooms` 占位页替换为真实页面。床位数据从既有 `demo-beds.json` 只读派生，`demo-beds.json` 零改动。

范围限定（防蔓延）：

- 只做房间情况页与其投影；不做地理位置/设备分布（hall-plan，属 DASH-HALL-GEO-001）、不做个人画像；
- 感知覆盖与护士台床位列表同源（床位行 `deviceStatus`），不引用设备维度 13 台聚合（OPEN-17 不重开）；
- 不改既有端点行为、错误协议语义、护士台与设备维度页面。

## 冻结输入

- 口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.0 §四；行为边界：[institution-boards.md](../../spec/institution-boards.md) v1.2（床号/房间号条件放行）、[error-protocol.md](../../spec/error-protocol.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)、[demo-institution-simulation.md](../../spec/demo-institution-simulation.md) v1.1、[ui-design-language.md](../../spec/ui-design-language.md) v1.1
- 输入清单与 SHA-256：`DASH-HALL-ROOMS-001.inputs.json`（派发前由架构方生成）

## 验收范围

### DASH-HALL-ROOMS-001

房间投影契约与守恒。

**Given** `createHallApiServer({ now: 固定时刻 })`、`space=demo`、standard 场景；
**When** `GET /api/dash/hall-rooms`；
**Then** 返回 `hall-rooms/1` 快照：恰 1 层（2F 东区）、10 个房间（2F-01…2F-10，每房 4 张连续床号 201–204/…/237–240）、恰 40 床且每床恰属一房间；全层 totals 与各房间 occupancy 求和逐项相等，且与同时刻 `/api/dash/hall-overview` standard 快照（40/24/12/4）逐项相等；响应 JSON 全文不含 `patientId`/`patientName`/姓名/年龄/性别/护理等级/个体体征数值字段（扫描零命中）。

### DASH-HALL-ROOMS-002

感知状态与脱敏。

**Given** 同上固定时刻服务器；
**When** 逐床断言 sensing 与 presence；
**Then** `deviceStatus='sampling'` 床位 `sensing='sampling'` 且 `presence ∈ {in-bed, out-of-bed}`（由确定性函数 `f(seed, bedNumber, 30 分钟槽)` 生成，种子沿用 `DASH_DEMO_SEED` 约定，同参同值；同槽重复请求逐字节一致）；其余在住床位 `presence=null`（界面显示「无感知」）；空床/预留床位无 presence；sensing 与床位行 `deviceStatus` 同源一致。

### DASH-HALL-ROOMS-003

页面集成与状态机。

**Given** DASH-HALL-CRUISE-001 已交付、本地前端与供数服务运行；
**When** 巡航进入 `hall-rooms` 页位；
**Then** 占位替换为房间情况页（房间卡＋床锚点＋楼层计数条；房间号/床号为空间锚点，无姓名与个体体征）；状态机按错误协议：`scenario=error` → `503 SERVICE_UNAVAILABLE` 显示数据加载失败、`space=real` → `503 REAL_SOURCE_NOT_CONNECTED` 显示真实未接入且不回退演示、非法快照 → invalid-data 清数值；快照元（生成时间/有效期/演示标识）常驻；页面数据随每次进入该页位重新拉取，离开即清理组件数据。

### DASH-HALL-ROOMS-004

房间切片校验与门禁。

**Given** 非法输入（房间计数不守恒、负值、未知字段、床不属于任何房间）与本切片实现完成；
**When** 注入非法快照并复跑全部工程门禁；
**Then** 前端 invalid-data（无数字冒充有效数据）；隔离断言：演示响应恒 `space='demo'`、`isDemo=true`（如契约含该字段则恒真），`space=real` 503 无业务字段；`npm test` / `npm run lint` / `npm run build` / `node scripts/progress.mjs --no-open` 全绿，既有套件零回退。

## 允许编辑范围

**可新增**：
- `server/data/demo-floor-plan.json`（楼层/房间/床成员与房间几何；不含设备点位——设备点位属 DASH-HALL-GEO-001）
- `server/routes/hall-rooms.mjs`（hall-rooms/1 构建与校验，纯函数可导入）
- `src/features/hall-rooms/`（页面控制器与组件；组件亦可置于 `src/components/hall/` 新目录）
- `tests/hall-rooms.test.ts`（新增，承载本包全部新断言）

**可修改**：
- `server/hall-api.mjs`（仅新增 hall-rooms 路由分发，不改既有路由逻辑与错误语义）
- `server/hall-api.d.mts`（仅补类型声明）
- `src/features/hall-cruise/`（仅 `hall-rooms` 页位：占位→真实页面的一处映射改动）

**不得修改**：
- `server/data/demo-beds.json`、`server/data/demo-devices.json`、`server/data/demo-patients.json`、`server/routes/nurse-api.mjs`、`server/routes/device-perspective.mjs`、`server/routes/switch-perspective.mjs`、`server/sim/**`
- `src/views/NurseStation.vue`、`src/components/nurse/**`、既有页面语义
- `docs/**`、`scripts/**`、`docs/traceability/progress.json`、`package.json`（零新依赖）
- 全部既有测试文件；7 名特征夹具住户的任何数据行与钉死行为

## 执行要求

1. **前置检查**：读适用 AGENTS.md；以 SHA-256 核对本包 inputs.json（派发时已生成）；不一致即停止并报告阻塞。声明假设、编辑范围与实际执行模型。先跑 `npm test` 记录基线。
2. **测试先行**：按四项验收先写失败测试（含与 hall-overview 同快照对账、扫描脱敏、非法快照用例），保存失败输出与退出码。
3. **最小实现转绿**：台账＋路由＋页面＋页位替换；重构后复跑门禁。
4. **回归**：四门禁全绿，保存原始日志。
5. **浏览器验证**：1920×1080 巡航走查进入房间情况页（含错误/真实未接入/校验失败态），截图落盘。

## 必交产物

`docs/reference/handoffs/DASH-HALL-ROOMS-001/<run-id>/`：`report.md`、`evidence/`（test-initial-failure.log、test-output.txt、lint-output.txt、build-output.txt、progress-output.txt、浏览器断言记录与截图）、`inputs.json`（执行时复核）、`receipt.md`（声明 implemented 不自签）。

## 完成条件

必交文件齐备非空；四项验收逐项覆盖；四门禁退出码 0；既有套件零回退；声明 implemented 待独立审计。

## 交回方式

```text
DASH-HALL-ROOMS-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-HALL-ROOMS-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 台账几何（房间 x/y/w/h）在本包一次成型，供后续 hall-plan 页复用；DASH-HALL-GEO-001 仅追加设备点位。
- 小样本保护不适用于床位占用/感知计数（hall-cruise.md §4.3）；不要在页面引入 5 人阈值逻辑。
- 审计按克制原则备妥待命，可与 GEO/PROFILE 或相邻切片合并执行。
