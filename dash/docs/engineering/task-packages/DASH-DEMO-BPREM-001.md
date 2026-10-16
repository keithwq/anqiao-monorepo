# DASH-DEMO-BPREM-001 实施任务包（血压与血氧移出演示数据）

版本：DASH-DEMO-BPREM-2026-10-16-v1.1。日期：2026-10-16。责任方：实施执行模型由架构按自主决策授权指定（报告注明实际执行模型；不可用即报告阻塞，中途不换）。任务类型：实施（口径变更承接）。

v1.1 变更（派发前升版）：依用户 2026-10-16 扩展裁定（「血糖、血氧等 IoT 设备采集的数据是『无数据』，表示我们可以接，但我们没设备，所以没数据」），**血氧并入移出范围**；事件类型删「血氧偏低」；`episodes.mjs` 与 `tests/nurse-trend.test.ts` 纳入允许编辑面；受影响已验收子句清单扩充（SIM-003 SpO2 值域、SIM-005 血氧事件、NT1 血氧小图、NA-003 血氧阈值/显示、HIST 血氧列、NURSE-TREND 血氧图、CLOUD-002 sim_vitals 血氧列）。

本包同时是本切片的冻结契约：验收编号 DASH-DEMO-BPREM-001~004 以本文为准，派发即冻结。口径源：[demo-institution-simulation.md](../../spec/demo-institution-simulation.md) **v1.3**（§2.2/§3.3/§3.4/§3.5/§4.2 血压血氧移出条款）。前置依赖：**DASH-HALL-ROOMS-001 已交付**（其交付物为本包禁改锚点）；本包 inputs.json 由架构方按 ROOMS-001 交付后基线生成。**排程：ROOMS 之后、GEO 之前串行**（与 GEO/PROFILE/DEBT 共享或锚定彼此基线文件，禁止并行）。

## 任务目标

演示数据血压与血氧清零：引擎与夹具的 `bloodPressure`/`bloodOxygen` 恒 `null`；事件类型收缩（删血氧偏低）；共同库 `sim_vitals` 不再含血压/血氧列；前端空态渲染正确（不显示字面 null、不显示合成值）；血压/血氧解析、异常规则、图表能力保留（经注入夹具验证）。

## 验收范围

### DASH-DEMO-BPREM-001
数据清零（引擎与夹具）。

**Given** 任意固定时刻、任意对象（17 名引擎住户＋7 名夹具）、任意范围（当前观察与 6h/24h/72h 历史）；
**When** 请求护士台观察与历史端点；
**Then** 全部 `bloodPressure` 与 `bloodOxygen` 恒 `null`；`demo-observations.json`/`demo-observation-history.json` 无任何血压/血氧值；P001 其余不变量保持（无 NA-03 异常、HR∈[62,92]、体温一位小数）；确定性不变（同参两次逐字节一致、换 `DASH_DEMO_SEED` 敏感）；missing 点语义不变（全部指标 null＋`dataQuality='missing'`）；事件类型恰为 {心率偏高、心率偏低、体温偏高}（`episodes.mjs` 不再产生血氧偏低，告警文案集合对应收缩）。

### DASH-DEMO-BPREM-002
展示与协议语义。

**Given** 本地前端与供数服务运行（1920×1080）；
**When** 查看当前观察卡、历史观察列表、体征趋势图与血压趋势图区域；
**Then** 观察卡血压/血氧显示无数据语义（「—」或既有空态，无字面 null、无合成值）；历史列表血压/血氧列空态；体征趋势血氧小图与血压双值图空态（无序列、不伪造）；响应字段集合不变（`bloodPressure`/`bloodOxygen` 字段仍在、恒 null——契约向后兼容）；NA-03 异常标记不含血压/血氧项。**src/** 零改动；若浏览器实测发现前端 null 渲染缺陷，如实交回架构方裁决，不越界修改。

### DASH-DEMO-BPREM-003
能力保留（未来客户自备血压计/血氧仪可接入）。

**Given** 测试内合成含血压/血氧值的注入 payload（不依赖演示数据）；
**When** 经 `parseBloodPressure`/`resolveVitalAbnormalFlags`/血压双序列与血氧序列渲染路径验证；
**Then** 解析文法、异常阈值、序列渲染、跳点不连线仍按 nurse-bp-trend v1.0（BP1~BP5）、nurse-vital-trend v1.0（NT1）与 NA-03 规格工作（相关测试以注入夹具承载，演示数据断言改为恒 null＋空态）。

### DASH-DEMO-BPREM-004
共同库与门禁回归。

**Given** 本切片实现完成；
**When** 生成 dry-run 产物并复跑全部工程门禁；
**Then** `serialize.mjs` 的 `sim_vitals` DDL 不含 systolic/diastolic/blood_oxygen、行集零血压/血氧值；dry-run.sql 零血压/血氧数值与列名；网格行数守恒；`--purge`/`--apply` 流程可用（云侧重写按 CLOUD 授权模式：用户开隧道供凭据或自行执行后交回行数证据；本地 dry-run 构成 implemented 证据，云侧不阻塞）；`npm test`/`npm run lint`/`npm run build`/`node scripts/progress.mjs --no-open` 全绿，受影响既有测试对位更新后全绿、其余零回退。

## 允许编辑范围

**可修改**：
- `server/sim/vitals.mjs`、`server/sim/series.mjs`（移除血压/血氧生成；心率/体温节律与噪声流同参输出不变）
- `server/sim/profiles.mjs`（仅移除血压/血氧基线与慢病血压区间参数；其余档案字段逐字段不变）
- `server/sim/episodes.mjs`（仅移除「血氧偏低」事件类型与相关文案；计划器纯函数结构不变）
- `server/sim/serialize.mjs`（sim_vitals DDL 与行集移除血压/血氧列；对账逻辑同步）
- `server/routes/nurse-api.mjs`（引擎分支 bloodPressure/bloodOxygen 恒 null）
- `server/data/demo-observations.json`、`server/data/demo-observation-history.json`（血压/血氧值清零为 null；其余字段与既有钉死行为不变；`_meta` 注记更新）
- 既有测试**仅限血压/血氧相关断言的对位更新**：`tests/nurse-demo-sim.test.ts`、`tests/nurse-history.test.ts`、`tests/nurse-station.test.ts`、`tests/nurse-bp-trend.test.ts`、`tests/nurse-trend.test.ts`、`tests/demo-cloud-writer.test.ts`
- 新增 `tests/demo-bprem.test.ts`（承载本包全部新断言）

**不得修改**：
- `src/**`（前端零改动）、`server/sim/rng.mjs`/`time.mjs`、`server/hall-api.mjs`/`hall-api.d.mts`、`server/routes/hall-rooms.mjs`/`hall-rooms.d.mts`/`device-perspective.mjs`/`switch-perspective.mjs`、`server/data/demo-beds.json`/`demo-patients.json`/`demo-devices.json`/`demo-floor-plan.json`、`src/features/**`、`docs/**`（除本包交付目录）、`scripts/**`、`package.json`、`docs/traceability/progress.json`、7 名夹具住户除血压/血氧外的任何数据行与钉死行为

## 执行要求

1. 读适用 AGENTS.md 与口径源 v1.3 血压/血氧条款；SHA-256 核对本包 inputs.json；不一致即停止报告阻塞（区分：架构侧规格演进会致 frozenInputs 与派发清单不同——本包 inputs 以派发时实际树为准生成，无需与旧包对齐）。声明假设、编辑范围与实际执行模型。
2. 测试先行（BPREM 断言先红），保存失败输出。
3. 最小实现转绿；四门禁全绿（日志含命令＋时间戳＋退出码＋结论行）。
4. 浏览器验证：1920×1080 观察卡/历史列表/趋势图空态实测＋P001 无异常回归；截图落盘。

## 必交产物

`docs/reference/handoffs/DASH-DEMO-BPREM-001/<run-id>/`：`report.md`（含受影响既有断言的对位更新清单）、`evidence/`（test-initial-failure.log、test-output.txt、lint-output.txt、build-output.txt、progress-output.txt、dry-run.sql、浏览器断言与截图）、`inputs.json`（执行时复核）、`receipt.md`（声明 implemented 不自签）。

## 完成条件

必交文件齐备非空；四项验收逐项覆盖；四门禁退出码 0；全量测试零回退；声明 implemented 待独立审计。

## 备注

- **对位收口**：受影响已验收子句（SIM-003 血压/血氧不变量、SIM-004 一致性、SIM-005 事件类型四类与血氧告警、CLOUD-002 sim_vitals 血压/血氧列、BP-TREND/NT1/HIST/NA-003 的演示数据基础）不回退状态——各切片按交付时冻结口径验收成立；本切片交付后由合并审计按 v1.3 口径对位复核（巡航链＋BPREM＋DEBT 一次审计覆盖），审计记录须注明口径版本 v1.3。
- 演示库现有 sim_vitals 含血压/血氧值：云侧 `--purge`＋`--apply`（新 DDL 无血压/血氧列）完成清零；凭据零落盘。
- 血糖：无冻结显示契约，本包不新增显示槽位；「可接入未提供的 IoT 指标显示无数据」原则已登记，如需展示血糖槽位另立裁定。
- 血压/血氧 UI/解析能力删除即越界：仅数据清零与空态，能力保留是验收项（BPREM-003）。
