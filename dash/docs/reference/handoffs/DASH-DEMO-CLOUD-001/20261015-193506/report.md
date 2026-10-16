# DASH-DEMO-CLOUD-001 实施报告

- 包版本：**DASH-DEMO-CLOUD-2026-10-15-v1.1**（冻结契约，派发即冻结）
- run-id：`20261015-193506`
- 日期：2026-10-15（+08:00）
- 任务类型：实施（共同 MySQL 演示空间写入·切片 B）
- 前置依赖：DASH-DEMO-SIM-001 已交回 implemented（引擎 `server/sim/**` 在树）

## 一、执行模型与实际执行范围

- 实际执行模型：**qwen3.8-max-0902**（用户按次派发时指定的实施执行模型；报告/回执注明，中途未更换）
- 执行范围分两段（同一会话、同一模型）：
  1. 首段（无凭据）：**仅 `--dry-run` ＋本地测试交付**；云侧如实 `probe_error`（无凭据/无隧道），历史证据保留（`evidence/probe-error-introspect.log`、`probe-error-apply.log`）。
  2. 用户于本会话提供 SSH/MySQL 凭据并授权演示库随意折腾（演完整库删除、不影响生产，与任务包「用户授权与安全边界」一致）→ 执行云侧 **`--introspect`（通过）→ `--apply`（事务写入，前后行数证据落盘）**，并完成真实库不可达实证。
- 前置检查完成：已读适用 AGENTS.md 与本包「用户授权与安全边界」全节（凭据零落盘）；SHA-256 核对 inputs.json；确认 SIM-001 交付物在树。

## 二、SHA-256 核对（冻结输入与基线工作树）

以 PowerShell `Get-FileHash -Algorithm SHA256` 复算 `docs/engineering/task-packages/DASH-DEMO-CLOUD-001.inputs.json` 全部条目（执行前一次、执行中复核）：

| 类别 | 应验数 | 一致 | 结果 |
| --- | --- | --- | --- |
| 冻结输入（frozenInputs） | 6 | 6 | ✅ 全部一致 |
| 基线工作树（baselineWorktree） | 34 | 34 | ✅ 全部一致（`server/sim/**` 12 个引擎文件哈希逐一相等，SIM-001 交付物在树确认） |
| 预期变更（expectedChanges: package.json） | 1 | 1 | ✅ 与基线不同，且仅含允许 delta |

`package.json` 自基线（SHA-256 `CB38B869...`）仅变更两处（与预期变更声明一致）：
1. `devDependencies` 新增 `mysql2@^3.12.5`（唯一新依赖）；
2. `scripts` 新增 `"demo:cloud": "node scripts/demo-cloud-writer.mjs"`（唯一新 script）。
其余键值零改动。

## 三、声明假设、编辑范围与执行模型

### 假设（与 SPEC/运行时事实一致，无虚构）

- 云库 device_id 采用 **SIM-DEMO-0xx**（= SIM-001 `profiles.deviceSIM`，行内 SIM 标识；`SIM-DEMO-*` 可 grep 且支撑 FK 一致性）；`users.account`=SIM-P0xx、员工 SIM-STAFF-01~03；`nursing_home_id=900001`（int 锚定）、机构名「示例养老机构（演示）」。
- **网格点行（health_monitor_data/health_data/sim_vitals）只写引擎住户（17 名）**：共同库写入的单一数据源是仿真引擎；7 名夹具住户是静态 UI 角色（P002 未绑定、P003/P019 停用、P020 离线），依 SPEC 红线不迁入静态夹具样本、不伪造采样。夹具住户仍落 users/beds 行、有设备者落 devices/map 行（否则 beds FK 悬空），与其「有绑定、无引擎采样」语义自洽。
- `beds.status` 语义为设备域在床/离床（非入住状态）：睡眠窗内恒在床，白天按日级确定性概率（85% 在床，`inBedAt` 纯函数，可 grep/可重放）。
- `alarm_logs` 落窗口内开始的事件：已结束→`status='handled'`（handle_time=事件结束时刻>trigger_time，handled_by_user_id=演示工作人员轮转）；进行中且已产生 ≥2 个连续异常采样点→`status='triggered'`（handle_time NULL）。trigger_time=事件窗内第 2 个采样点时刻。
- 窗口为执行时刻回溯 `--days N`（1≤N≤7，默认 3=72h 144 点/住户，与 6h/24h/72h=12/48/144 冻结口径一致）；delete 窗口边界以窗口起点 datetime 为准、SIM 标识/900001 为行内锚定。
- 引擎 missing 点：monitor_data 数值列落 0（实测 DEFAULT 0 非 NULL）、sim_vitals 置 NULL 并 `data_quality='missing'` 标注（语义以 sim_vitals 为准，任务包备注一致）。
- **演示专属表 2 张由写入器 `CREATE TABLE IF NOT EXISTS` 新建**（`sim_vitals`/`sim_institution`，都带 `sim_` 前缀可 grep；不执行任何建库语句；MySQL 5.7 兼容语法无 8.0 专属）。首次 apply 实测暴露建表缺失（ER_NO_SUCH_TABLE）后修复并补测试断言（见第四节 CLOUD-002/004 与编辑清单）。

### 编辑清单（允许编辑面内，未越界）

| 文件 | 动作 |
| --- | --- |
| `server/sim/serialize.mjs` | **新增**：引擎+夹具 → 行集序列化与对账（`buildDemoRowSet`、`verifyRowSetVsEngine`、`serializeStatements`、`serializeDryRunSql`、`serializePurgeSql`、`verifySchemaSnapshot`、`inBedAt` 等；含 `SIM_TABLE_DDL` 两张演示表建表语句，幂等 CREATE TABLE IF NOT EXISTS） |
| `server/sim/serialize.d.mts` | **新增**：serialize.mjs 类型声明（沿用既有 sim 模块 .d.mts 惯例） |
| `scripts/demo-cloud-writer.mjs` | **新增**：CLI（--introspect/--dry-run/--apply/--purge/--days/--seed/--out），凭据环境变量注入、无凭据 probe_error 阻塞、日志脱敏、mysql2 动态导入；写前行数仅查 7 张预建真实形表（sim_ 表 CREATE 前不存在）、写后查 9 张 |
| `scripts/demo-cloud-writer.d.mts` | **新增**：writer 类型声明 |
| `tests/demo-cloud-writer.test.ts` | **新增**：DASH-DEMO-CLOUD-001~006 验收测试（24 项，mock 连接捕获 SQL 文本；含 sim_ 建表语句断言） |
| `package.json` | 仅允许 delta：+`mysql2` devDependency、+`demo:cloud` script；其余字节零改动 |

**未修改**：`server/hall-api.mjs`、`server/routes/**`、`server/data/**`、`src/**`、`docs/**`（除本包必交产物目录）、全部既有测试文件、`server/sim/` 既有模块、MySQL 真实库（零写意图，且有不可达实证）。

## 四、六项验收逐项说明

### DASH-DEMO-CLOUD-001 结构核验（7 张真实形表）

- 云侧执行：**通过（probe=ok）**。用户提供凭据并开启隧道路径后，`--introspect` 经本地 3307 隧道对演示库 7 张真实形表逐一 `SHOW CREATE TABLE`，列名/类型与冻结附录逐一核验一致，快照落盘 `evidence/schema-snapshot.json`（仅结构元数据，无数据行值）。
- 历史路径（无凭据阶段）：如实 `probe_error` 落盘（`evidence/probe-error-introspect.log`，命令＋时间戳＋结论行）。
- 反例覆盖（本地测试）：缺列/类型不符 → probe_error 阻塞，不静默适配（mock 两个反例断言）。

### DASH-DEMO-CLOUD-002 SQL 生成与对账

- `--dry-run --days 3` 产物 `evidence/dry-run.sql`（7465 条写语句＝7463 数据语句＋2 条 sim_ 建表，2.29MB）：`sim_institution` 1、users 27（3 ADMIN＋24 INDIVIDUAL，account=SIM-P0xx/SIM-STAFF-0x、nursing_home_id=900001）、devices 23、beds 24（status∈{在床,离床}、user_name 脱敏、P002 床 device_id NULL）、map 23、monitor/health/sim_vitals 各 2448（17 名引擎住户 × 144 点）、alarm_logs 12（handled/triggered 语义通过断言）。
- **对账自校验**：`verifyRowSetVsEngine` 在写入前执行（monitor.heart_rate/health.temperature/sim_vitals 血氧·体温·血压·quality 与 `buildHistoryPoints` 同参逐行等值；beds 与 `inBedAt` 等值；alarm_logs 与 `planDayEvents` 重放等值），不一致即阻塞。
- 外键写入顺序冻结：devices→users→beds→map→monitor/health→alarm_logs（sim_ 无 FK 最后）；语句顺序经文本断言。
- **实测对账**：云侧写入后写后行数与 dry-run 行数逐表相等（见第五节），「SQL 行＝引擎同参输出逐行等值」在真实库层面成立。

### DASH-DEMO-CLOUD-003 隔离不变量

- 机械扫描（`evidence/schema-scope-scan.txt` 终稿）：7465 条写语句**全部** `` `api_health_track_demo`. `` 限定；非 demo schema 写语句 0、真实库写语句 0。
- 行内标识可 grep：SIM-NH-001×2、SIM-STAFF-01×2、SIM-DEMO-×7431、900001×54（dry-run.sql 实扫）。
- **云侧实证**（`evidence/verify-real-isolation.txt`）：演示库写入账号对真实库 `api_health_track`.`beds` 执行 SHOW CREATE TABLE → `ER_TABLEACCESS_DENIED_ERROR`（隔离由账号作用域保证，物理不可达，与冻结事实一致）；演示库 45 张表（43 预建＋2 sim_ 新建）。
- 凭据零落盘（`evidence/credential-scan.txt` 终稿）：14~15 个证据文件全量 grep，SSH/MySQL 密码、SSH/MySQL 账号字面**全部 0 命中**；日志统一 `[REDACTED]` 脱敏；临时隧道目录已删除。
- apply 模式（mock 实测）：BEGIN→DELETE（外键反序）→INSERT（正序）→COMMIT，全部 schema 限定，写前/写后行数证据留痕。

### DASH-DEMO-CLOUD-004 幂等与清理

- 同参两次行集深等值、SQL 文本等值（纯函数）；无重复键（devices.device_id、map.hardware_sn、users.account、sim_vitals(device_id,sample_time)、beds 组合唯一性断言通过）。
- 同窗口 SQL = 事务内「外键反序 delete + 正序 insert」；delete 条件带 SIM 标识/窗口边界（monitor `received_at>=…`、health `record_date>=…`、devices/map `device_id LIKE 'SIM-DEMO-%'`、users SIM-P%/SIM-STAFF-% 、beds nursing_home_id=900001），窗口外行不受影响。
- `--purge`（dry-run 形式，`evidence/purge.sql`）：仅清 7 张真实形表演示行（**不带窗口边界，清全部演示行**）＋`DROP TABLE IF EXISTS` 两张 `sim_` 表；不 DROP 预建结构、不建库不删库（测试断言全表覆盖与排除项）。
- sim_ 演示表幂等创建：dry-run/apply 产物以 `CREATE TABLE IF NOT EXISTS` 建表（MySQL 5.7 兼容），purge 只 DROP 不 DELETE（表可能不存在）。

### DASH-DEMO-CLOUD-005 本地可测与无凭据阻断

- 全部测试经 mock mysql2 连接捕获 SQL 文本断言（不真实连库）；`--apply` mock 实测发送 CREATE/BEGIN/DELETE/INSERT/COMMIT 且 schema 限定、写后行数证据落盘。
- 无凭据 `--apply`/`--introspect`：以明确错误阻塞（stderr 含缺失变量名），probe-error 日志落盘（命令＋时间戳＋结论行，非空文件）；`--dry-run`/`--purge` 无凭据正常产出。
- 不虚构连接/行数：无凭据阶段结论行明确「未建立任何数据库连接，未写入任何行」且无伪快照；凭据就绪后实测行数为真实写入结果。

### DASH-DEMO-CLOUD-006 回归

- `server/` 运行路径零改动（新增仅 serialize 文件）；既有 sim 模块零回退（哈希未动，导出面测试断言）。
- 四门禁最终输出（全部落盘 evidence/）：
  - `npm test`：**206/206 通过（11 个测试文件）**，退出码 0；
  - `npm run lint`：通过，退出码 0；
  - `npm run build`：通过（dist 产物生成），退出码 0；
  - `node scripts/progress.mjs --no-open`：通过，退出码 0。
- **并发在途说明**：执行期间并行切片会话（DASH-UI-SIGNAL-RAIL 相关）于 21:29:05 实时修改 `src/views/HallOperationsPerspective.vue` 并新增 `tests/hall-signal-rail.test.ts`，一度引起全量 vue-tsc TS2300 与 2 个 signal-rail 测试失败；本包禁止修改 `src/**` 未介入，并发会话修复后全量复绿（206/206、lint/build exit 0）。本包隔离回归（排除该并发文件）当时即 182/182 全绿。

## 五、云侧执行记录、结构核验与 apply 状态

- **隧道**：按用户提供凭据，经本地 3307→远端 127.0.0.1:3306 SSH 隧道（临时目录 Node `ssh2` 隧道进程，非仓库依赖、不加 ssh 依赖）；执行完毕隧道进程已终止、临时目录已删除。
- **结构核验（introspect）**：`probe=ok`，7 表列名/类型逐项核验一致（`evidence/schema-snapshot.json`：beds/users/devices/health_monitor_device_map/health_monitor_data/health_data/alarm_logs）。
- **apply**：`--apply --days 3` 事务写入演示库（幂等 CREATE sim_ 表 → BEGIN → 反序 DELETE → 正序 INSERT → COMMIT），证据 `evidence/apply-rowcounts-20261015214456.json`：

| 表 | 写前 | 写后 |
| --- | --- | --- |
| beds | 0 | 24 |
| users | 0 | 27 |
| devices | 0 | 23 |
| health_monitor_device_map | 0 | 23 |
| health_monitor_data | 0 | 2448 |
| health_data | 0 | 2448 |
| alarm_logs | 0 | 12 |
| sim_vitals | （CREATE 后新建） | 2448 |
| sim_institution | （CREATE 后新建） | 1 |

  写后行数与 dry-run 产物逐表相等：**SQL 行＝引擎同参输出逐行等值在真实写入层面成立**；写前 7 张预建表全 0（演示库原为空结构克隆，与冻结事实一致）。
- **隔离实证**：真实库访问 `ER_TABLEACCESS_DENIED_ERROR`（物理不可达）；演示库 45 表（43＋2）、users 27 行（`evidence/verify-real-isolation.txt`）。
- **首次 apply 暴露并已修复的缺陷**：sim_ 演示表建表语句缺失（ER_NO_SUCH_TABLE）与写前行数对 sim_ 表先于建表查询——已修复（serialize.mjs 增 `SIM_TABLE_DDL`；writer 写前仅查 7 张预建表），补测试断言后 24/24 复绿，产物重新生成后再 apply 成功。
- **凭据零落盘声明**：全程凭据仅注入执行会话进程环境变量（隧道/MySQL），未写入仓库、报告、日志、证据与临时目录；`evidence/credential-scan.txt` 全文件 grep 密码/账号字面 0 命中；临时隧道目录与探针脚本已删除。

## 六、限制与交回声明

- **限制**：
  1. 云侧执行使用用户提供的专用演示库写入账号与授权（演示库随意折腾、演完整库删除），未触碰真实库（不可达实证）；若需复跑 `--purge`/`--apply` 需再次开启隧道路径并提供凭据（凭据仅环境变量注入）；
  2. 夹具住户无共同库网格行（设计决策见第三节假设）；
  3. 异步并行切片（SIGNAL-RAIL）在途曾短暂影响全量门禁，已由对应会话修复，最终全绿。
- 状态：**implemented（等待独立审计，不自签）**。
- 不修改 SPEC/ADR/追踪签收状态；必交产物齐备非空，六项验收逐项覆盖（云侧 introspect/apply 均已执行并留证据）。