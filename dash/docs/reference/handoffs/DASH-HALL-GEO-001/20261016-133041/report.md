# DASH-HALL-GEO-001 实施交付报告（地理位置/设备分布页）

- 任务包：`docs/engineering/task-packages/DASH-HALL-GEO-001.md`
- 包版本：**DASH-HALL-GEO-2026-10-16-v1.0**（派发即冻结）
- 口径源：`docs/spec/hall-cruise.md` v1.2 §五（hall-plan/1）；行为边界：institution-boards v1.2 / hall-device-perspective v1.1 / device-lifecycle / error-protocol / data-isolation-model / ui-design-language v1.1
- 交付 run-id：`20261016-133041`（上海时区）
- 日期：2026-10-16

## 一、实际执行模型

**deepseek-v4.1-flash（goai 路由，DSH harness 执行子代理会话）**。全程未更换；本次可用，未发生阻塞。报告如实注明实际执行模型，供架构方核对实施执行者与独立审计分离。

本交付声明为 `implemented`，不自签为 `independently-accepted` 或 `production-ready`。

## 二、前置检查与假设

1. 已先读取 `AGENTS.md`，遵循真相层级（冻结 SPEC > 已接受 ADR/glossary > 行为测试 > 代码）、证据状态契约和禁改区规则。
2. 已通读任务包全文（DASH-HALL-GEO-2026-10-16-v1.0），冻结验收 DASH-HALL-GEO-001~004、允许编辑面、四门禁、浏览器验证与交付产物要求均按本文执行。
3. 假设：`DASH-HALL-CRUISE-001` 与 `DASH-HALL-ROOMS-001` 已交付（巡航容器/序列/房间台账与几何在位）；房间页与平面页默认演示空间；真实空间按冻结契约恒 `503 REAL_SOURCE_NOT_CONNECTED`。
4. 浏览器程序化测试入口：`?planSpace=demo|real`、`?planScenario=standard|error|invalid`、`?planPerspective=operations|device`（仅程序化走查；页面无手动切组/切变体控件；产品巡航 dwell 仍为 30 秒，浏览器用 `?cruiseDwell=` 缩短等待）。
5. 受控并行：DASH-DEMO-BPREM-001 并行在途（护士台/仿真面/血压血氧清零）。本包不编辑、不核对 `server/sim/**`、`nurse-api.mjs`、`demo-observations*.json`、nurse 系测试；其禁改由架构方按 BPREM 归属甄别。全量门禁的失败点若仅属 BPREM 文件，复跑一次并如实标注；本包回归结论以隔离运行 hall 系测试＋自有新测试为准。

## 三、哈希核对

### 3.1 派发前核对

- `DASH-HALL-GEO-001.inputs.json` 的 **frozenInputs 8/8** SHA-256 全部与派发值一致（hall-cruise.md、institution-boards.md、hall-device-perspective.md、device-lifecycle.md、error-protocol.md、data-isolation-model.md、ui-design-language.md、AGENTS.md）。
- `baselineWorktree 34/34` SHA-256 在实施前全部与派发值一致（0 mismatch、0 missing）。
- 前置核对原始输出见本目录交付记录；未发现输入漂移，因此未触发阻塞停工。

### 3.2 实施后核对

预期变更文件实施后哈希：

| 文件 | 实施后 SHA-256 | 说明 |
| --- | --- | --- |
| `server/hall-api.mjs` | `01DA5F64C225052F55221B506531C0EE3143B8B0D4C88CBF941CB9D697E3DB2E` | 仅新增 `/api/dash/hall-plan` 路由分发 |
| `server/hall-api.d.mts` | `E84477993AD9A05E975A76AFD2C39F5DFC8A037C596455963D0683853D5AE22F` | 仅补 `HallPlanRouteContract` 类型声明 |
| `server/data/demo-floor-plan.json` | `5D665531A00CA9E7E4F4D16F7EB25B02998527FB4CDF459830940EB185239E0F` | 仅追加 `floors[0].devicePoints`（13 台点位映射）；ROOMS-001 冻结的楼层/房间/床成员与几何字段零改动 |
| `src/features/hall-cruise/HallCruiseContainer.vue` | `09EE2A880A67F0BD5BB67130117371A6E5BA2B9585000D52527EBF0FF38F6101` | 仅 hall-plan/hall-device-plan 两处页位映射：占位→真实 HallPlanPage（运营/设备变体）；序列常量与引擎不动 |
| `src/features/hall-cruise/registry.ts` | 保持派发哈希 `F24D09EB2792680EB7E0007C24AAA57B45291AA910710F12F86D7A4CC9716A15` | 预期变更文件但本包未改：页位映射采用容器硬编码（与 ROOMS-001 的 hall-rooms 页位同模式），注册表 kind 语义零改动 |

其余 **29 个 baselineWorktree 禁改锚点**保持派发哈希逐字节一致，包括：demo-devices.json、demo-beds.json、device-perspective.mjs、switch-perspective.mjs、hall-rooms.mjs/.d.mts、NurseStation.vue、PerspectiveSwitcher.vue、既有视图/样式/App、docs/design/tokens.css、package.json、scripts、hall-cruise 控制器/常量/占位组件、全部既有测试。frozenInputs 8/8 实施后仍逐字节一致。

新增文件：`server/routes/hall-plan.mjs`、`src/features/hall-plan/index.ts`、`src/features/hall-plan/HallPlanPage.vue`、`tests/hall-plan.test.ts`（均在允许新增面内）。执行时复核副本：`inputs.json`。

## 四、编辑清单

### 4.1 新增

| 文件 | 内容 |
| --- | --- |
| `server/routes/hall-plan.mjs` | hall-plan/1 双变体构建（operations/device 共用同一楼层几何）、设备在线判定（与 device-perspective 同口径）、结构/守恒/台账校验、请求参数/场景/隔离处理；纯函数导出（buildHallPlanSnapshot / validateHallPlanSnapshot / deviceIsOnline / handleHallPlanRequest） |
| `src/features/hall-plan/index.ts` | 前端类型、校验器（invalid-data 权威，含设备点位 13 台钉死口径）、状态机（loading/ready/empty/not-connected/invalid-data/error/expired）、HTTP/demo/real provider |
| `src/features/hall-plan/HallPlanPage.vue` | SVG 楼层平面页：运营变体（房间矩形＋床位状态锚点语义色＋文字）、设备变体（同一平面＋13 设备点位在线/离线着色＋文字）、快照元常驻、error/not-connected/invalid-data/expired 态、进入拉取/离开清理 |
| `tests/hall-plan.test.ts` | 本包新增 19 项测试，覆盖四项验收与非法平面/隔离/确定性/双向对账 |

### 4.2 修改

| 文件 | 限定改动 |
| --- | --- |
| `server/hall-api.mjs` | 仅新增 `/api/dash/hall-plan` GET 分发（import ＋ 路由块）；既有路由逻辑/错误语义未改 |
| `server/hall-api.d.mts` | 仅新增 `HallPlanRouteContract` 类型声明 |
| `server/data/demo-floor-plan.json` | 仅追加 `floors[0].devicePoints`（13 台设备点位坐标，合成值仅表达分布形态）；楼层/房间/床成员与几何字段零改动 |
| `src/features/hall-cruise/HallCruiseContainer.vue` | 仅 hall-plan/hall-device-plan 两处页位：占位→`<HallPlanPage perspective="operations|device">`；占位排除扩展至 PLAN/DEVICE_PLAN；序列常量、巡航控制器、注册表未改 |

### 4.3 禁改区结果

`demo-devices.json`（13 台钉死台账）与 `device-perspective.mjs` 聚合逻辑零改动（仅只读复用 loadDemoDevices/aggregate 口径）；`demo-beds.json`、`hall-rooms.mjs` 既有投影语义、`nurse-api.mjs`、`switch-perspective.mjs`、`server/sim/**`、NurseStation/nurse 组件、既有测试、docs/spec、scripts、progress.json、package.json 均未修改。并行在途 BPREM 文件（`server/sim/**`、`nurse-api.mjs`、`demo-observations*.json`、nurse 系测试、`tests/demo-bprem.test.ts`）未编辑、未核对其哈希（架构方按 BPREM 归属甄别）。

## 五、四项验收逐项说明

### DASH-HALL-GEO-001：平面投影契约（双变体）—— 通过

- `GET /api/dash/hall-plan?space=demo&perspective=operations` 返回 `hall-plan/1`：恰 1 层 `2F 东区`、10 房间矩形（x/y/w/h 与 demo-floor-plan.json 台账逐项一致、SVG 视口内非负不越界）、房间状态计数（occupancy）＋床锚点（床号＋平面坐标，每房 4 床、40 床全局唯一）。
- `?perspective=device` 返回同一 floor 几何＋恰 13 个设备点位（deviceId、simId（SIM-DEMO-1001…1013）、名称、坐标、deviceStatus、online），点位数与 demo-devices.json 台账一致（13 台钉死口径）。
- 两变体共用同一楼层几何：`floor/rooms.geometry` 两变体逐项相等且与台账同源。
- 两变体响应 JSON 全文脱敏扫描对 patientId/patientName/姓名/年龄/性别/护理等级/个体体征（心率/血压/血氧/体温/呼吸率）/证件/身份证零命中；且不输出 bedId/residentId/wardId（点位不绑定住户/床号）。
- 参数校验：perspective 缺省/非法/重复、space 缺省/非法、未知参数 → 400 INVALID_REQUEST；非 GET → 405；real 带 scenario → 400。
- 单测证据：`tests/hall-plan.test.ts` DASH-HALL-GEO-001 组；门禁原始日志：`evidence/test-output.txt`。

### DASH-HALL-GEO-002：与钉死口径逐项一致 —— 通过

- 同一固定时刻（`now` 注入）对比 `/api/dash/hall-plan?perspective=device` 与 `/api/device-perspective?space=demo`：
  - 点位状态分布 === device-perspective `statusBreakdown` 逐项相等（gifted 1 / pending_install 1 / installed_unverified 1 / verified 1 / sampling 9 / suspended 0 / decommissioned 0）；
  - `deviceCounts` = { total 13, online 10, offline 2 } === `runtime.online/offline` 逐项相等；点位 online=true 数 === 10。
- operations 变体房间四状态计数与同时刻 `/api/dash/hall-rooms` 逐项相等：每房间 occupancy、床 assignment 与 hall-rooms 同快照一致（构建复用 buildHallRoomsSnapshot 同源派生）；全层求和 === hall-rooms totals（40/24/12/4）。
- 床/房与 40 床台账一致：10 房、每房 4 床、床号 201–240 恰覆盖 40 床且全局唯一。
- 确定性：同 now 两次请求 device 变体整响应逐字节一致（快照 ID `SIM-SNAPSHOT-HALL-PLAN-{槽}` 亦确定性）。
- 单测证据：`tests/hall-plan.test.ts` DASH-HALL-GEO-002 组。

### DASH-HALL-GEO-003：页面集成与形态约束 —— 通过

- hall-plan（运营）与 hall-device-plan（设备）两处页位从占位映射为真实 `HallPlanPage`（perspective prop 区分变体）；序列常量与巡航引擎未改。
- 进入页位 onMounted 拉取 `/api/dash/hall-plan?perspective=...`，离开页位 onUnmounted dispose；每次重新进入重新拉取。
- SVG 室内楼层平面（非 2D 地理地图）：运营变体房间矩形＋床位状态锚点着色（occupied/vacant/reserved 语义色＋床号与状态文字）；设备变体同一平面＋13 设备点位在线/离线着色（状态点形状＋颜色＋文字同现）。页面源码无 leaflet/mapbox/openstreetmap/google.maps/amap/baidu/高德/百度地图/经度/纬度/longitude/latitude。
- 快照元（快照时间/有效期/演示标识）常驻，包括错误/未接入/校验失败态。
- `scenario=error` → 503 SERVICE_UNAVAILABLE → 数据加载失败态；`space=real` → 503 REAL_SOURCE_NOT_CONNECTED → 真实未接入且不回退演示；非法平面 → invalid-data 清数值。
- 浏览器程序化断言：**21/21 PASS，退出码 0**。原始日志：`evidence/browser-verify-run.log`；逐项结果：`evidence/browser-assertions.json`；截图：
  - `browser-plan-ops-ready.png`（运营变体 ready：10 房间矩形、40 床锚点、三态 24/12/4）
  - `browser-plan-dev-ready.png`（设备变体 ready：同一几何、13 点位、在线 10/离线 3 着色，图例「在线 10 · 离线 2 · 共 13」）
  - `browser-plan-error.png`、`browser-plan-real-notconnected.png`、`browser-plan-invalid.png`（运营）、`browser-plan-invalid-dev.png`（设备）

### DASH-HALL-GEO-004：平面切片校验与门禁 —— 通过

- 前端校验拒绝：坐标越界/负值、床不属于房（beds.length ≠ bedCount/床号重复）、床锚点越出房间矩形、房间计数与 hall-rooms 不一致（totals 不守恒）、occupancy 负值、未知字段、perspective 非法、设备点位数与台账不符（14 台）、设备坐标越界/负值、deviceStatus 非法、online 非布尔、deviceCounts 与点位不一致、设备点位含 bedId 绑定字段 → 全部 invalid-data 且清空 snapshot/业务数字（无数字冒充）。
- 演示响应恒 `space='demo'`、`isDemo=true`；真实 503 响应无 snapshot/floor/devices 业务字段；scenario=invalid（运营/设备两变体）服务器返回被破坏快照 → 前端校验 invalid-data。
- 门禁结果（详细见 §七）：隔离 hall 系测试全绿；本面 lint/build 隔离验证通过；progress 退出码 0。

## 六、对账要点（GEO-002 实施口径）

1. **设备口径逐项相等**：hall-plan device 变体的点位状态分布/在线/离线计数与同一时刻 `/api/device-perspective?space=demo` 聚合逐项相等（测试逐项断言；在线判定与 device-perspective 同口径：应在线集合（pending_install/installed_unverified/verified/sampling/suspended）＋最近 5 分钟心跳）。实测：online 10 / offline 2（应在线集合 12 台内），共 13 台点位（gifted 1 台不在应在线集合，点位 online=false 但不计入 deviceCounts.offline——与 device-perspective runtime 口径一致，页面图例「在线 10 · 离线 2 · 共 13」）。
2. **房间四状态逐项相等**：operations 变体房间 occupancy/床 assignment 与同时刻 `/api/dash/hall-rooms` 逐项相等（同构建函数同源派生），全层 totals 40/24/12/4。
3. **床/房与 40 床台账一致**：10 房、40 床、床号 201–240。
4. **脱敏零命中**：两变体响应 JSON 全文不含姓名/patientId/patientName/年龄/性别/个体体征数值字段（扫描零命中）；点位不得反查住户或床号绑定（不输出 bedId/residentId/wardId）。
5. **13 台钉死口径**：demo-devices.json 与 device-perspective 聚合逻辑零改动（OPEN-17 不重开）；点位坐标仅为平面台账合成值，只表达分布形态。

## 七、门禁

### 基线（实施前实测，2026-10-16 13:28）

`npm test` 全量：**13 文件 / 255 测试，全部通过**（启动时实测基线，与 ROOMS-001 派发基线一致）。

### 实施后四门禁

| 门禁 | 命令 | 结果 | 日志 |
| --- | --- | --- | --- |
| 测试（隔离 hall 系） | `npm test -- <8 个 hall 系文件>` | **8 文件 / 173 测试全部通过**（7 个既有 hall 文件 154 + hall-plan 19） | `evidence/test-output.txt` |
| 测试（全量，两轮） | `npm test` | 第一轮/第二轮均 **282 通过 / 11 失败**；失败 11 项 100% 落在 `tests/demo-bprem.test.ts`（并行在途 BPREM 文件，本包禁改、不在清单锚点；启动时基线无此文件）。既有套件零回退：13 个基线文件 255 测试全部仍通过。 | `evidence/test-output.txt` |
| Lint | `npm run lint` | vue-tsc 全量被 demo-bprem.test.ts 的 9 个 TS 错误阻塞（exit 2，两轮一致、错误点全部属 BPREM 文件）；**本面隔离 eslint：0 error / 21 warning（模板风格，与既有页面同类基线）／退出码 0** | `evidence/lint-output.txt` |
| Build | `npm run build` | vue-tsc 全量同被 demo-bprem.test.ts 阻塞（同一批 9 个错误）；**`npx vite build` 本面产物生成成功（59 modules，exit 0）** | `evidence/build-output.txt` |
| 进度 | `node scripts/progress.mjs --no-open` | **退出码 0**（121 总验收，implemented 86） | `evidence/progress-output.txt` |

测试先行红阶段证据：`evidence/test-initial-failure.log`（exit 1，新增模块尚未实现时的 Cannot find module）。

## 八、浏览器验证（最后一步，1920×1080）

- 并行会话占用了 5173/3100（`node server/start.mjs --demo-scenarios` 与 vite，创建于 2026-10-16 13:04，早于本实现启动——3100 实测 `/api/dash/hall-plan` 返回 404 证明其服务旧代码）。按任务包**不得 kill 他人进程**，等待释放不现实（BPREM 会话在途），如实记录后改用**隔离端口**验证：`DASH_LOCAL_API_PORT=3111 node server/start.mjs --demo-scenarios` ＋ `npm run dev -- --port 5176 --strictPort`（vite proxy 指向 3111）。验证完成后已关闭自启进程（未触碰他人 5173/3100）。
- 断言面：巡航进入 hall-plan（运营）与 hall-device-plan（设备）两页位走查；error/real/invalid 三态；快照元常驻；离开页位即卸载。
- 结果：**21/21 PASS，退出码 0**；截图与断言落盘 `evidence/`（见 §五 GEO-003）。

## 九、限制与交回架构方事项

1. 本切片真实源按冻结契约恒 `503 REAL_SOURCE_NOT_CONNECTED`，未伪造真实平面/设备点位数据；真实接口与授权模型留待 OPEN-02/03/后续接入切片。
2. `src/features/hall-cruise/registry.ts` 为预期变更文件但本包未改：页位→组件映射采用容器硬编码（与 ROOMS-001 的 hall-rooms 页位同模式），注册表 kind（overview/placeholder）语义零改动；如架构方偏好 registry 驱动，可作为后续扩展点。
3. `?planSpace/planScenario/planPerspective` 为程序化测试入口，默认 demo/standard；页面无手动切组/切变体控件。真实来源接入时是否把当前空间通过宿主 prop/context 注入，应由架构方决定，不在本包越界修改巡航引擎。
4. 全量 lint/build 退出码受并行在途 BPREM 文件 `tests/demo-bprem.test.ts` 阻塞（9 个 TS 错误），两轮复跑错误点稳定且全部属 BPREM 归属；本面隔离门禁已证明 0 错误。架构方应在 BPREM 收尾后全量复跑确认。
5. `401 SWITCH_CONTEXT_EXPIRED` 的真实端到端触发仍不在本包（与 CRUISE-001 限制一致）。
6. 尚未发生独立审计；本报告/回执仅声明 `implemented`，由架构方按风险与证据密度安排独立审计和后续状态裁决。
7. 未修改 SPEC/ADR/追踪签收状态；未发现需暗改规格的缺口。

## 十、交回

DASH-HALL-GEO-001 已完成实施。

报告路径：`docs/reference/handoffs/DASH-HALL-GEO-001/20261016-133041/report.md`
测试结果：**隔离 hall 系 173/173 通过，0 失败**；Lint/Build/progress：本面通过（全量受 BPREM 在途文件阻塞，已如实标注）；浏览器：**21/21 通过**
状态：**implemented（等待独立审计）**
