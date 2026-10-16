# DASH-DEMO-CLOUD-001 实施任务包

版本：DASH-DEMO-CLOUD-2026-10-15-v1.1。日期：2026-10-15。责任方：实施执行模型由用户按次选择（派发时指定，报告注明实际执行模型；不可用即报告阻塞，中途不换）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-DEMO-CLOUD-001~006 以本文为准，派发即冻结。口径源：[demo-institution-simulation.md](../../spec/demo-institution-simulation.md) **v1.1** §四。**前置依赖：DASH-DEMO-SIM-001 已交回 implemented（引擎模块在树上可用）；本包 inputs.json 在派发时按 SIM-001 交付后基线生成。**

## 任务目标

把演示机构全量数据（24 名住户＋3 名演示工作人员＋40 床台账中的 24 张设备域绑定床＋绑定设备映射＋窗口内 30 分钟网格雷达量/体温行＋事件告警行＋血氧血压演示行）写入共同 MySQL（aqkj @1.94.51.126:3306）用户预建的演示隔离库 **`api_health_track_demo`**（43 张空结构克隆表，实测见 [demo-cloud-runtime-2026-10-15.md](../reference/demo-cloud-runtime-2026-10-15.md)），并提供结构核验、dry-run、幂等写入与清理路径。真实库 `api_health_track` 任何表零写入（写入账号实测无权读真实库，物理不可达）。

范围限定（防蔓延）：

- 只新增写入器脚本与序列化器，不改 `server/` 运行路径、不改前端、不改任何既有测试；
- 只写 SPEC §4.2 冻结的 7 张真实形表＋新建 2 张 `sim_` 演示表；`health_warning_data`/`abnormal_records`/`fall_alarm_records`/`user_alarm_config`/`emergency_contacts`/`fall_*` 系列等其余 34 张表不写（后续富化候选）；
- 不做 dash 供数改造（本地演示链路继续由引擎直供；「演示读云库」为后续可选切片）。

## 用户授权与安全边界（2026-10-15，实施者必读）

用户已裁定演示数据落点为**直接写入共同 MySQL 演示隔离库**，并预建 `api_health_track_demo`、开通 `demo_writer` 专用账号（仅该库 DML/DDL 权限）与 SSH 隧道路径（本地 3307→远端 3306，隧道窗口人工开启保持）。用户原话授权：演示库内建表删表均可、演后整库删除、不影响生产。该授权的边界为：

1. 只写 `api_health_track_demo`（L1 物理分区）；对真实库任何表的写意图 = 越权，必须阻塞；
2. 凭据只经环境变量 `DASH_DB_HOST/DASH_DB_PORT/DASH_DB_USER/DASH_DB_PASSWORD` 注入（隧道路径下 HOST=127.0.0.1、PORT=3307），禁止写入任何文件、报告、日志（日志脱敏）；凭据缺失时 `--introspect/--dry-run` 之外的模式一律阻塞，不虚构连接；
3. 首次 `--apply` 前必须已有 `--introspect` 核验记录与 `--dry-run` SQL 产物落盘供核对；
4. 凭据由用户在派发时提供到执行会话（或用户自行执行 `--apply`）；无论何种方式，报告与证据中不得出现凭据值。

## 冻结输入

- 口径源：[demo-institution-simulation.md](../../spec/demo-institution-simulation.md) v1.1 §四
- 事实输入：[demo-cloud-runtime-2026-10-15.md](../reference/demo-cloud-runtime-2026-10-15.md)（实测拓扑/授权/43 表清单/关键 DDL——架构方 2026-10-15 探测落盘，零凭据）、[DASH-BACKEND-RECON-001 核查报告](../reference/handoffs/DASH-BACKEND-RECON-001/20261013-120000/recon-report.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)、[error-protocol.md](../../spec/error-protocol.md)
- 引擎基线：DASH-DEMO-SIM-001 交付后的 `server/sim/**`（以本包 inputs.json 哈希为准）
- 输入清单与 SHA-256：`DASH-DEMO-CLOUD-001.inputs.json`（派发时生成）

## 验收范围

### DASH-DEMO-CLOUD-001
结构核验：7 张真实形表逐一 SHOW CREATE TABLE。

**Given** 隧道开启、演示库凭据可用（或用户已代跑 `--introspect` 并交回快照）；
**When** 执行 `node scripts/demo-cloud-writer.mjs --introspect`；
**Then** 对 SPEC §4.2 的 7 张真实形表逐一 `SHOW CREATE TABLE` 核验：全部存在、列名/类型与 [demo-cloud-runtime-2026-10-15.md](../reference/demo-cloud-runtime-2026-10-15.md) 附录一致；任何列缺失/类型不符 → `probe_error` 落盘并阻塞后续模式，不静默适配；快照文件不含任何数据行值；无法连库时如实 `probe_error`（附命令＋时间戳＋结论行日志），不虚构核验结果。

### DASH-DEMO-CLOUD-002
SQL 生成与对账：dry-run 产物与引擎同参输出逐行等值。

**Given** 引擎与夹具数据源（SIM-001 交付后基线）与结构核验通过；
**When** 执行 `--dry-run --days 3`；
**Then** 生成 SQL 文件（落 run 目录），内容为：`sim_institution` 档案行、3 名工作人员 users 行、24 名住户 users 行（nursing_home_id=900001、role='INDIVIDUAL'、account=`SIM-P0xx`）、devices/map 行、24 张绑定床 beds 行（status 取引擎在床状态、user_name 为脱敏姓名）、窗口内 30 分钟网格 `health_monitor_data` 行（心率/呼吸/HRV/睡眠分期/体动/RSSI 等）、`health_data` 行（含 temperature）、`alarm_logs` 行（活动=triggered、已处置=handled 且 handle_time>trigger_time、handled_by_user_id=演示工作人员）、`sim_vitals` 行（血氧/收缩压/舒张压/质量）；写入前 serializer 自校验「SQL 行 = 引擎同参输出逐行等值」，不一致即阻塞；外键写入顺序 devices→users→beds→map→monitor_data/health_data→alarm_logs。

### DASH-DEMO-CLOUD-003
隔离不变量：零越权 schema、零凭据落盘。

**Given** dry-run SQL 产物与（若有）apply 执行证据；
**When** 机械核查产物；
**Then** 全部写语句 schema 限定 `` `api_health_track_demo`. ``（grep 零命中其他 schema 的写语句）；行内标识 SIM- 前缀＋nursing_home_id=900001（grep 可验）；产物与日志零凭据值（凭据形态 grep 零命中，证据留痕）；apply 模式须留演示库写前/写后行数证据（真实库不可达，不做真实库查询）。

### DASH-DEMO-CLOUD-004
幂等与清理。

**Given** 同一窗口两次生成/写入；
**When** 重跑 `--dry-run`/`--apply`，及执行 `--purge`（dry-run 形式）；
**Then** 同窗口 SQL 为「事务内按外键反序 delete + 正序 insert」且两次产物行集等值、无重复键；delete 条件带 SIM 标识/窗口边界（语句文本可核验，窗口外行不受影响）；`--purge` 产物仅清演示行并 DROP 两张 `sim_` 表（不 DROP 预建结构、不建库不删库）。

### DASH-DEMO-CLOUD-005
本地可测与无凭据阻断。

**Given** 无任何云凭据、无隧道的本地环境；
**When** 运行写入器单元/集成测试（mock 连接捕获 SQL 文本）与无凭据模式；
**Then** 全部测试绿：SQL 文本断言（schema 限定、SIM 标识、900001 锚定、外键顺序、窗口边界、幂等结构）经 mock 连接验证；缺凭据时非 dry-run 模式以明确错误阻塞（命令＋时间戳＋结论行日志落盘，不留空文件）；不虚构任何连接成功或行数。

### DASH-DEMO-CLOUD-006
回归。

**Given** 本切片实现完成；
**When** 复跑工程门禁；
**Then** `server/` 运行路径零改动（写入器仅 `scripts/` 与 `server/sim/serialize.mjs` 新增，不改既有 sim 模块行为）；既有测试零回退；`npm test`/`npm run lint`/`npm run build`/`node scripts/progress.mjs --no-open` 退出码 0。

## 允许编辑范围

**可修改/新增**：
- `scripts/demo-cloud-writer.mjs`（新增，CLI：--introspect/--dry-run/--apply/--purge/--days/--seed）
- `server/sim/serialize.mjs`（新增：引擎+夹具 → 行集序列化与对账）
- `scripts/` 下配套校验脚本、`package.json`（仅允许新增 `mysql2` 依赖与一个 `demo:cloud` npm script；SSH 隧道由人工窗口承担，**不加 ssh 依赖**）
- `tests/demo-cloud-writer.test.ts`（新增）

**不得修改**：
- `server/hall-api.mjs`、`server/routes/**`、`server/data/**`、`src/**`、`docs/**`（除本包必交产物目录）、全部既有测试文件、`server/sim/` 既有模块（serialize.mjs 除外）
- MySQL 真实库 `api_health_track`（写入账号实测不可达；任何对其的连接尝试属越权）

## 执行要求

1. **前置检查**：读适用 AGENTS.md 与本包「用户授权与安全边界」；SHA-256 核对 inputs.json；确认 DASH-DEMO-SIM-001 交付物在树；声明假设、编辑范围与实际执行模型。
2. **测试先行**：先写失败测试（mock 连接 SQL 文本断言、阻断路径、幂等结构），保存失败输出。
3. **最小实现转绿**：序列化器 → dry-run → introspect/apply/purge 模式；重构后复跑门禁。
4. **回归**：四门禁全绿，原始日志落盘。
5. **云侧执行**：默认只做 `--dry-run` 并把 SQL 产物落 run 目录；`--introspect/--apply` 需用户开启隧道并提供凭据（或用户自行执行后交回证据）；执行后补演示库行数证据；无法连云时如实 `probe_error`，不阻塞本地验收交付（dry-run 与单测构成 implemented 证据，云侧证据由用户侧补交后另行接收）。

## 必交产物

`docs/reference/handoffs/DASH-DEMO-CLOUD-001/<run-id>/`：

1. `report.md`（包版本、执行模型、哈希核对、编辑清单、六项验收逐项说明、结构核验记录、凭据零落盘声明、限制与 apply 状态）
2. `evidence/`：`test-initial-failure.log`、`test-output.txt`、`lint-output.txt`、`build-output.txt`、`progress-output.txt`、`schema-snapshot.json`（introspect 产物，无数据行）、`dry-run.sql`、阻断/凭据脱敏日志、（如执行）apply 前后行数证据
3. `inputs.json`（执行时哈希复核）
4. `receipt.md`（摘要、证据索引、声明 implemented 不自签）

## 完成条件

必交文件齐备非空；六项验收逐项覆盖（introspect/apply 未执行时以 dry-run 语句文本证据交回 CLOUD-001/003 并注明限制）；测试全绿、四门禁退出码 0；声明 implemented 待独立审计。

## 交回方式

```
DASH-DEMO-CLOUD-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-DEMO-CLOUD-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
云侧执行状态：introspect=通过|probe_error / dry-run=已产出 / apply=用户执行（附证据）|未执行|probe_error（原因）
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- MySQL 5.7.44：SQL 语句不使用 8.0 专属语法（CTE、窗口函数、`CREATE TABLE ... CHECK` 等）；全部表实测 InnoDB/utf8mb4。
- 演示库已预建：写入器**不执行任何建库语句**；`--purge` 不 DROP 预建表结构（演示库整体删除由用户在演示后自行执行）。
- `health_monitor_data.heart_rate/respiratory_rate/hrv` 等数值列实测 DEFAULT 0（非 NULL）：引擎的 missing 点在该表落 0 值并依赖 `sim_vitals.data_quality='missing'` 标注，语义以 sim_vitals 为准。
- 审计按克制原则，与 DASH-DEMO-SIM-001 可合并为一次演示数据真实化审计。
- 2026-10-15 派发期机械补正（架构方，验收语义零变化）：与 DASH-DEMO-SIM-001 同因——进度工具仅识别「### 编号」独占标题行，六项验收标题由「### 编号 名称」补正为编号独占行＋名称入正文首行。Given/When/Then 与允许编辑范围逐字未动，任务包版本不变。
