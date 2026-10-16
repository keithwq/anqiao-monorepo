# DASH-DEMO-SIM-001 实施任务包

版本：DASH-DEMO-SIM-2026-10-15-v1.0。日期：2026-10-15。责任方：实施执行模型由用户按次选择（派发时指定，报告注明实际执行模型；不可用即报告阻塞，中途不换）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-DEMO-SIM-001~006 以本文为准，派发即冻结。口径源：[demo-institution-simulation.md](../../spec/demo-institution-simulation.md) v1.1（frozen；v1.1 补正仅涉 §四 共同库部分，不影响本切片 §一~§三 与六项验收语义）。

## 任务目标

演示数据真实化（本地部分）：以确定性仿真引擎（`server/sim/`）为 17 名引擎住户生成随昼夜节律变化、带种子化随机性的一日 24 小时（72h 回看窗口）体征数据，修复当前观察与历史最新点的自相矛盾，并把护士台床位列表对齐到与大厅四数逐项相等（40 床 / 24 在住 / 12 空床 / 4 预留）。7 名特征夹具住户与全部已验收行为零改动。

范围限定（防蔓延）：

- 只做护士台数据域（床位列表、对象详情、当前观察、观察历史）与新增引擎模块；
- 不改大厅运营快照/趋势、设备台账与设备维度、`space=real`、错误协议、既有 scenario 语义；
- 不写共同 MySQL（属切片 B，任务包另发）、不接 saas、不改 src/**。

## 冻结输入

- 口径源：[demo-institution-simulation.md](../../spec/demo-institution-simulation.md) v1.1
- 行为边界：[nurse-station-phase1.md](../../spec/nurse-station-phase1.md) v1.0、[nurse-station-phase2.md](../../spec/nurse-station-phase2.md) v1.0、[error-protocol.md](../../spec/error-protocol.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)、[nurse-vital-trend.md](../../spec/nurse-vital-trend.md) v1.0、[nurse-bp-trend.md](../../spec/nurse-bp-trend.md) v1.0、[device-lifecycle.md](../../spec/device-lifecycle.md)
- 输入清单与 SHA-256：`DASH-DEMO-SIM-001.inputs.json`（本包同级目录，派发时已生成）

## 验收范围

### DASH-DEMO-SIM-001
床位对齐：40 床且四数 24/12/4 与大厅快照逐项相等。

**Given** 本地供数服务与 `space=demo` 请求；`demo-beds.json` 已按 SPEC §2.1 扩展；
**When** GET `/api/nurse/bed-list`；
**Then** 返回恰 40 床且四数 24/12/4 与 hall-overview standard 快照（40/24/12/4）逐项相等；全部 `isDemo=true`、楼层 2F、区域东区；既有 21 床（201–221）的身份字段与旗标与基线逐字段一致；新增床位 222–240 按 SPEC 分配（222–226 在住 P021–P025，227–236 空床，237–240 预留）。

### DASH-DEMO-SIM-002
人口画像：P021–P025 档案与 24 人名册双向一致。

**Given** `server/sim/profiles.mjs` 的住户 registry；
**When** 导入 registry 并逐字段断言；
**Then** P021–P025 满足 SPEC §2.3（姓名 `/^[一-龥]XX$/` 且姓氏为何/曹/严/金/谢、年龄 71–90、性别 3 女 2 男、护理等级 一级×2/二级×2/三级×1、入住日期 2023–2026 分布、设备号 DEV-DEMO-021~025、SIM-DEMO-021~025、床位 222–226）；24 名住户名册与 `demo-beds.json`/`demo-patients.json` 双向一致（无孤儿床位/住户）；7 名特征夹具的原档案字段与基线一致。

### DASH-DEMO-SIM-003
昼夜节律与确定性。

**Given** `createHallApiServer({ now: () => 固定时刻 })`，固定时刻取 SH 14:00（使 24h 窗口覆盖前夜与晨间）；
**When** GET 任一常规画像引擎住户 `/observation-history?range=24h`；
**Then** 48 点；凌晨窗（02:00–05:00 SH）心率均值 < 晨间窗（07:00–09:00 SH）心率均值 −3；全部值在 SPEC §3.3 钳制内且非 NaN/负值；同一 `(seed, now)` 两次请求逐字节一致；换 `DASH_DEMO_SEED` 后同一时刻心率序列至少半数点不同（噪声敏感）；P001 在 8 个跨日固定时刻（03:00/06:30/09:00/12:00/15:00/18:00/21:00/23:30 SH）各取 24h 历史时，任意点不触发 NA-03 任一异常标记、全部 `dataQuality='normal'`、血压串全部非空可解析、收缩压跨度 ≥10、舒张压跨度 ≤6。

### DASH-DEMO-SIM-004
采样与当前观察一致性。

**Given** 引擎住户（P001、P006–P009、P011–P017、P021–P025）与固定时刻服务器；
**When** 分别请求 `range=6h/24h/72h` 观察历史与当前观察；
**Then** 历史点数恰为 12/48/144，时间倒序且全部 ≤ generatedAt；当前观察的 `heartRate/bloodOxygen/temperature/bloodPressure/dataQuality` 与最新历史点逐字段一致，`observationTime` 相同；`minutesAgo < 30` 且 `isExpired=false`；`deviceStatus='sampling'`、`bound=true`；P021–P025 每住户 72h 内 `missing` 点 ≤2 且缺失点四指标全 null（P001–P017 无 missing 点）。

### DASH-DEMO-SIM-005
事件与告警。

**Given** 默认种子下事件计划器（导出纯函数）枚举的某日期事件表；
**When** 在某事件发生 ≥2 个采样点后的时刻请求该住户床位行与当前观察；
**Then** 床位 `hasAlert=true`、`alertCount=1`，观察含 `hasAlert=true` 与 SPEC §3.4 格式的 `alertMessage`；事件结束后的固定时刻请求同一住户，旗标全部清除；计划器枚举 72h 窗口时任意时刻并发事件 ≤2、每日事件实例 ∈[1,6]、P001 与 7 名夹具住户从未出现在事件表中；全院任意时刻无告警在住床位 ≥10。

### DASH-DEMO-SIM-006
隔离与回归。

**Given** 本切片实现完成；
**When** 复跑隔离反例与全部工程门禁；
**Then** 引擎住户 `space=real` 请求 503 `REAL_SOURCE_NOT_CONNECTED` 且无业务字段；`scenario=error` 503 `SERVICE_UNAVAILABLE`；不存在的对象 404 `PATIENT_NOT_FOUND`；引擎住户响应恒 `space='demo'`、`isDemo=true`；既有全部测试套件零回退，`npm test` 全绿、`npm run lint` 0 错误、`npm run build` 成功、`node scripts/progress.mjs --no-open` 退出码 0。

## 允许编辑范围

**可修改/新增**：
- `server/sim/`（新增模块：rng/profiles/vitals/episodes/series 等，命名自定，须导出 JSDoc 类型与纯函数）
- `server/routes/nurse-api.mjs`、`server/routes/nurse-api.d.mts`（registry 分支与引擎接入）
- `server/data/demo-beds.json`（扩至 40 条）、`server/data/demo-patients.json`（新增 5 条）、`server/data/demo-observations.json`、`server/data/demo-observation-history.json`（缩编为夹具专用，`_meta` 注记更新）
- `tests/nurse-demo-sim.test.ts`（新增，承载本包全部新断言）

**不得修改**：
- `server/hall-api.mjs`、`server/routes/device-perspective.mjs`、`server/routes/switch-perspective.mjs`、`server/data/demo-devices.json`、`server/data/demo-device-alerts.json`
- `src/**`、`docs/**`、`scripts/**`、`package.json`（本切片零新依赖）、全部既有测试文件（新断言一律写入新测试文件）
- 7 名特征夹具住户的任何数据行与其钉死行为

## 执行要求

1. **前置检查**：读适用 AGENTS.md；以 SHA-256 核对 `DASH-DEMO-SIM-001.inputs.json`（PowerShell `Get-FileHash` 或 Node `crypto`）；若与工作树不一致，停止并报告阻塞（树上可能有其他在途切片交付）。声明假设、编辑范围与实际执行模型。先跑 `npm test` 记录基线通过数。
2. **测试先行**：按六项验收先写失败测试（固定时刻注入用 `createHallApiServer({ now })`；事件断言先经计划器枚举再选时刻），保存失败输出与退出码。
3. **最小实现转绿**：引擎模块 + registry 分支 + 数据文件调整；重构后复跑门禁。
4. **回归**：`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全绿，保存原始日志。
5. **浏览器验证**（1920×1080，本地 `npm run dev` + `npm run dev:api`）：护士台 40 床列表渲染、任一引擎住户 24h 趋势呈昼夜形态（夜间低、晨间高）、当前观察卡与图表最新点一致；截图落盘。

## 必交产物

`docs/reference/handoffs/DASH-DEMO-SIM-001/<run-id>/`：

1. `report.md`（包版本、执行模型、哈希核对、编辑清单、六项验收逐项说明、引擎参数与种子说明、限制）
2. `evidence/`：`test-initial-failure.log`、`test-output.txt`、`lint-output.txt`、`build-output.txt`、`progress-output.txt`、浏览器截图与断言记录
3. `inputs.json`（执行时输入哈希复核）
4. `receipt.md`（摘要、证据索引、声明 implemented 不自签）

## 完成条件

必交文件齐备非空；六项验收逐项覆盖；测试全绿、lint/build/progress 退出码 0；既有套件零回退；声明 implemented 待独立审计。

## 交回方式

```
DASH-DEMO-SIM-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-DEMO-SIM-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 审计按克制原则备妥待命，不自动派发；可与在途待审切片合并。
- 血压串格式与收缩/舒张跨度约束（SIM-003）来自已冻结的 DASH-NURSE-BP-TREND-001 钉死断言，实施时不得放宽。
- 切片 B（DASH-DEMO-CLOUD-001，共同 MySQL 演示空间写入）依赖本包交付后的引擎模块；其 inputs.json 将在 B 派发时按交付后基线另行生成。
- 2026-10-15 接收期机械补正（架构方，验收语义零变化）：六项验收标题原为「### 编号 名称」格式，进度工具仅识别「### 编号」独占标题行，导致编号未被登记；补正为编号独占行＋名称入正文首行。Given/When/Then 与允许编辑范围逐字未动，任务包版本不变（本包即冻结契约，无哈希锚点受影响）。
