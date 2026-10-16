# DASH-HALL-ROOMS-001 实施交付报告（房间情况页）

- 任务包：`docs/engineering/task-packages/DASH-HALL-ROOMS-001.md`
- 包版本：**DASH-HALL-ROOMS-2026-10-16-v1.0**（派发即冻结）
- 口径源：`docs/spec/hall-cruise.md` v1.0 §四（hall-rooms/1）；行为边界：institution-boards v1.2 / error-protocol / data-isolation-model / demo-institution-simulation v1.1 / ui-design-language v1.1
- 交付 run-id：`20261016-122206`（上海时区）
- 日期：2026-10-16

## 一、实际执行模型

**deepseek-v4.1-flash（goai 路由，DSH harness 执行子代理会话）**。全程未更换；本次可用，未发生阻塞。报告如实注明实际执行模型，供架构方核对实施执行者与独立审计分离。

本交付声明为 `implemented`，不自签为 `independently-accepted` 或 `production-ready`。

## 二、前置检查与假设

1. 已先读取 `AGENTS.md`，遵循真相层级（冻结 SPEC > 已接受 ADR/glossary > 行为测试 > 代码）、证据状态契约和禁改区规则。
2. 已通读任务包全文（DASH-HALL-ROOMS-2026-10-16-v1.0），冻结验收 DASH-HALL-ROOMS-001~004、允许编辑面、四门禁、浏览器验证与交付产物要求均按本文执行。
3. 假设：`DASH-HALL-CRUISE-001` 已交付，既有巡航容器/序列/占位页位为本包派发基线；房间页默认演示空间，真实空间按冻结契约恒 `503 REAL_SOURCE_NOT_CONNECTED`。
4. 房间页的场景走查测试入口为 `?roomsSpace=demo|real`、`?roomsScenario=standard|error|invalid`；这些参数只用于程序化验证，页面不提供手动切页/切组控件。产品巡航 dwell 仍为既有 30 秒，浏览器用 `?cruiseDwell=1300` 缩短等待。
5. 未引入小样本保护或 5 人阈值逻辑；床位占用/感知计数按任务包备注处理。

## 三、哈希核对

### 3.1 派发前核对

- `DASH-HALL-ROOMS-001.inputs.json` 的 **frozenInputs 7/7** SHA-256 全部与执行时派发值一致：hall-cruise.md、institution-boards.md、error-protocol.md、data-isolation-model.md、demo-institution-simulation.md、ui-design-language.md、AGENTS.md。
- `baselineWorktree 44/44` SHA-256 在实施前全部与派发值一致。
- 前置核对原始命令输出见本目录交付记录；未发现输入漂移，因此未触发阻塞停工。

### 3.2 实施后核对

允许编辑锚点实施后哈希：

| 文件 | 实施后 SHA-256 | 说明 |
| --- | --- | --- |
| `server/hall-api.mjs` | `F3854BF5EEDE4C6D915DD558A427867CB690DFDF00743DFD56580E15D5CB631C` | 仅新增 hall-rooms 路由分发 |
| `server/hall-api.d.mts` | `202C21048E82FD881FF45075449F75BCE5E9FAB2D84A812E09C608F87FA91C11` | 仅补 hall-rooms 路由类型契约声明 |
| `src/features/hall-cruise/HallCruiseContainer.vue` | `C93D1CBA1E070BB8F92110A5768918B48134ADD831A0304A7F0D29ECD4770C1B` | 仅 hall-rooms 页位映射：占位→真实页面 |

其余 **41 个 baselineWorktree 文件**保持派发哈希逐字节一致，包括：序列常量、巡航控制器、注册表、占位组件、既有视图、护士台、既有测试、demo-beds/devices/patients、server/sim、scripts、package.json、progress.json 等。

新增 `server/routes/hall-rooms.d.mts` 是新建 `hall-rooms.mjs` 的 TypeScript 伴随声明文件，遵循仓库既有 `.mjs + .d.mts` 导入模式，未改变运行时与业务规则；已在执行时复核副本中登记。

执行时复核副本：`inputs.json`。

## 四、编辑清单

### 4.1 新增

| 文件 | 内容 |
| --- | --- |
| `server/data/demo-floor-plan.json` | 2F 东区房间台账：1 层、10 房、40 床成员、房间几何；不含设备点位/个人字段 |
| `server/routes/hall-rooms.mjs` | hall-rooms/1 构建、确定性感知、守恒/结构校验、请求参数/场景/隔离处理；纯函数导出 |
| `server/routes/hall-rooms.d.mts` | 上述 route mjs 的 TypeScript 伴随声明 |
| `src/features/hall-rooms/index.ts` | 前端类型、校验器、状态机、HTTP/demo/real provider |
| `src/features/hall-rooms/HallRoomsPage.vue` | 房间卡、床锚点、楼层计数条、loading/error/not-connected/invalid-data/expired 状态与快照元 |
| `tests/hall-rooms.test.ts` | 本包新增 19 项测试，覆盖四项验收与非法快照/隔离/确定性 |

### 4.2 修改

| 文件 | 限定改动 |
| --- | --- |
| `server/hall-api.mjs` | 仅新增 `/api/dash/hall-rooms` GET 分发；既有路由逻辑/错误语义未改 |
| `server/hall-api.d.mts` | 仅新增 `HallRoomsRouteContract` 类型声明 |
| `src/features/hall-cruise/HallCruiseContainer.vue` | 仅在 hall-rooms 页位渲染 `HallRoomsPage`；序列常量、控制器、注册表不改 |

### 4.3 禁改区结果

`demo-beds.json` 仅只读派生，未修改；`demo-devices.json`、`demo-patients.json`、`server/sim/**`、护士台/护士组件、既有测试、docs/spec、scripts、progress.json、package.json 均未修改。

## 五、四项验收逐项说明

### DASH-HALL-ROOMS-001：房间投影契约与守恒 —— 通过

- `GET /api/dash/hall-rooms?space=demo` 返回 `hall-rooms/1`，恰 1 层 `2F 东区`、10 房 `2F-01…2F-10`。
- 每房 4 床连续床号：201–204、205–208、…、237–240；恰 40 床、床号全局唯一、每床恰归一房。
- standard 全层 totals 与房间 occupancy 求和逐项一致，并与同一固定时刻 `/api/dash/hall-overview?space=demo` 的 40/24/12/4 一致。
- 原始响应 JSON 脱敏扫描对 patientId、patientName、patient、姓名、年龄、性别、护理等级、个体体征/证件等禁字段零命中。
- 单测证据：`tests/hall-rooms.test.ts` DASH-HALL-ROOMS-001 组；门禁原始日志：`evidence/test-output.txt`。

### DASH-HALL-ROOMS-002：感知状态与脱敏 —— 通过

- sensing 仅由床位行 `deviceStatus` 同源派生：sampling→`sampling`，suspended/offline→`other`，null→`none`。
- 仅在住且 sampling 床位由 `f(seed, bedNumber, 30 分钟槽)` 给出 `in-bed|out-of-bed`；其余在住床位为 null（页面显示「无感知」）；空床/预留无 presence。
- 使用既有 `server/sim/rng.mjs` 的纯函数原语（未修改 server/sim），种子沿用 `DASH_DEMO_SEED`/默认 `AQ-DEMO-2026` 约定；同参同槽稳定。snapshotId 按 seed/槽确定，固定 now 的重复响应逐字节一致。
- 单测证据：`tests/hall-rooms.test.ts` DASH-HALL-ROOMS-002 组；浏览器 ready 截图与断言见 `evidence/browser-rooms-ready.png`、`evidence/browser-assertions.json`。

### DASH-HALL-ROOMS-003：页面集成与状态机 —— 通过

- hall-rooms 页位从占位映射为真实 `HallRoomsPage`，序列常量与巡航引擎未改。
- 进入页位 onMounted 拉取，离开页位 onUnmounted dispose；每次重新进入重新拉取。
- 页面包含房间卡、床锚点和楼层计数条；房间号/床号仅作空间锚点，不展示个人身份或个体体征；快照时间、有效期、演示标识常驻。
- `scenario=error`（启用 `--demo-scenarios`）→ 503 `SERVICE_UNAVAILABLE` → 数据加载失败态；`space=real` → 503 `REAL_SOURCE_NOT_CONNECTED` → 真实未接入且不回退；非法快照 → invalid-data 清数值。
- 浏览器程序化断言：**18/18 PASS，退出码 0**。原始日志：`evidence/browser-verify-run.log`；逐项结果：`evidence/browser-assertions.json`；截图：
  - `browser-rooms-ready.png`
  - `browser-rooms-ready-2nd.png`
  - `browser-rooms-error.png`
  - `browser-rooms-real-notconnected.png`
  - `browser-rooms-invalid.png`
  - `browser-rooms-device-shared.png`

### DASH-HALL-ROOMS-004：房间切片校验与门禁 —— 通过

- 前端校验拒绝：计数不守恒、负值、未知字段、床成员计数/归属不一致、重复床号、presence 结构违规；状态进入 invalid-data 且清空 snapshot/业务数字。
- 演示响应恒 `space='demo'`、`isDemo=true`；真实 503 响应不含 snapshot/floors/床业务字段。
- 四门禁全部退出码 0：

| 门禁 | 命令 | 结果 | 日志 |
| --- | --- | --- | --- |
| 测试 | `npm test` | **255/255 通过，0 失败**（236 既有 + 19 新增，13 文件） | `evidence/test-output.txt` |
| Lint | `npm run lint` | **0 错误**（28 条既有/模板风格 warning，退出码 0） | `evidence/lint-output.txt` |
| Build | `npm run build` | **成功** | `evidence/build-output.txt` |
| 进度 | `node scripts/progress.mjs --no-open` | **退出码 0** | `evidence/progress-output.txt` |

测试先行红阶段证据：`evidence/test-initial-failure.log`（exit 1，新增 route 模块尚未实现时的 Cannot find module）。

## 六、floor-plan 台账与几何说明

`server/data/demo-floor-plan.json` 是本切片一次成型的房间平面台账，供后续 GEO 复用；本切片不做设备点位。

- 楼层：`2F`，标签 `2F 东区`，视口 `1000 × 600`。
- 房间：10 个矩形，2 行 × 5 列；每房 `w=160`、`h=140`，列间距 20；x 坐标 `50/230/410/590/770`；上排 y=60，下排 y=380。
- 房间台账：`2F-01`…`2F-05` 上排，`2F-06`…`2F-10` 下排；床成员分别为 201–204、205–208、…、237–240。
- 几何范围：所有 x/y/w/h 非负且不越出 1000×600 视口；台账不包含设备点位、姓名、个体画像或体征数值。
- demo-beds.json 未被复制/修改；运行时按 bedNumber 只读查找 assignment/deviceStatus，房间归属只来自 floor-plan 台账。

## 七、限制与交回架构方事项

1. 本切片真实源按冻结契约恒 `503 REAL_SOURCE_NOT_CONNECTED`，未伪造真实房间/床位数据；真实接口与授权模型留待 OPEN-02/03/后续接入切片。
2. 巡航容器本身只持有 perspective，不持有宿主来源选择状态；为满足本包错误/真实未接入浏览器验收，房间页采用 `roomsSpace/roomsScenario` 程序化测试入口，默认 demo/standard。真实来源接入时应由架构方决定是否把当前空间通过宿主 prop/context 注入，而不在本包越界修改巡航引擎或总览来源控件。
3. `401 SWITCH_CONTEXT_EXPIRED` 的真实端到端触发仍不在本包（与 CRUISE-001 限制一致）；既有巡航恢复原语未改。
4. Lint 输出含 28 条 Vue 模板风格 warning、0 error，命令退出码 0；未以 warning 冒充失败或通过门禁。
5. 尚未发生独立审计；本报告/回执仅声明 `implemented`，由架构方按风险与证据密度安排独立审计和后续状态裁决。
6. 未修改 SPEC/ADR/追踪签收状态；未发现需暗改规格的缺口。上述空间注入选择及真实接入边界交回架构方记录。

## 八、交回

DASH-HALL-ROOMS-001 已完成实施。

报告路径：`docs/reference/handoffs/DASH-HALL-ROOMS-001/20261016-122206/report.md`
测试结果：**255/255 通过，0 失败**；Lint/Build/progress：通过；浏览器：**18/18 通过**
状态：**implemented（等待独立审计）**
