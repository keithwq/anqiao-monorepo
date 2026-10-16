# DASH-DEMO-CLOUD-001 独立审计报告

- 审计 run-id：`20261016-102841`（上海时区）
- 被审计任务包：`docs/engineering/task-packages/DASH-DEMO-CLOUD-001.md`（DASH-DEMO-CLOUD-2026-10-15-v1.1）
- 实施交付：`docs/reference/handoffs/DASH-DEMO-CLOUD-001/20261015-193506/`
- 实施会话：`qwen3.8-max-0902 实施会话 20261015-193506`
- **审计会话（实际执行模型）：`deepseek-v4.1-flash`（goai 路由，DSH harness 独立审计子代理会话，parent session-155acb95-97e2-4188-83ac-5a10115c2bf1）** —— 与实施会话零共享上下文、执行模型不同
- 审计性质：只读审查 + 本地复现；未连接任何 MySQL（含演示库）；除审计目录外未改任何文件；未修改 progress.json
- 审计时间：2026-10-16 10:28–11:00（+08:00）

## 第一步：通读完成情况

已读（只读）：AGENTS.md、任务包全文（含「用户授权与安全边界」与六项验收）、口径源 demo-institution-simulation.md v1.1 §四（4.1~4.3、验收编号映射）、实施 report.md / receipt.md / inputs.json / architecture-reception.md、冻结输入 demo-cloud-runtime-2026-10-15.md（七表 DDL 附录）、交付 evidence/ 全部 19 个文件（dry-run.sql 按提示词要求用计数 + Node 抽样脚本读，未逐行通读 2.29MB）。核心实现：`server/sim/serialize.mjs`（694 行全读）、`scripts/demo-cloud-writer.mjs`（374 行全读）、`tests/demo-cloud-writer.test.ts`（710 行全读）、引擎 `server/sim/series.mjs`（245 行全读）。

## 第二步：哈希复核结果（机械）

用 `Get-FileHash -Algorithm SHA256` 复算，与 `docs/engineering/task-packages/DASH-DEMO-CLOUD-001.inputs.json` 声明逐项比对：

| 类别 | 声明数 | 复算一致 | 不一致 |
| --- | --- | --- | --- |
| 冻结输入 frozenInputs | 6 | 6 | 0 |
| 基线工作树 baselineWorktree | 34 | 34 | 0 |

- 交付副本 `inputs.json` SHA-256 = `8C8C45F6413D1961A157E1CF398CF351FA40F901F94E3E3760CEA2DB77730405`，与派发文件逐字节一致（BYTE_IDENTICAL=true），与 receipt.md 声明值一致。
- package.json 为预期变更项：实际 SHA-256 `8A09B5E2...` ≠ 基线 `CB38B869...`，delta 仅 `scripts["demo:cloud"]="node scripts/demo-cloud-writer.mjs"` 与 `devDependencies.mysql2="^3.24.6"` 两项（其余 9 个 scripts 与 deps=vue 与基线同名一致），与任务包允许面完全吻合。
- 原始复算输出：`evidence/hash-recompute-40.txt`（40 行逐项哈希）。

**哈希复核结论：40/40 全部一致，无任何在途切片冲突迹象，可继续第三步。**

## 第三步：六项验收逐项结论（closed/open/probe_error + 证据）

### DASH-DEMO-CLOUD-001 结构核验 —— **closed**

- `evidence/schema-snapshot.json`：probe=ok，含 7 张真实形表（beds/users/devices/health_monitor_device_map/health_monitor_data/health_data/alarm_logs）的 SHOW CREATE TABLE 文本（`ddls`）与列清单（`columns`）；独立脚本复算列名与冻结附录 `EXPECTED_TABLE_COLUMNS` **7/7 全等**，核心列类型匹配（`health_monitor_data.heart_rate/respiratory_rate/hrv` int、`health_data.temperature` float、`beds.user_name` varchar 等）。
- 快照无数据行：JSON 全文本机械扫描 INSERT INTO / SELECT 明细 / 中文姓名模式 / 血氧血压形态 **全部 0 命中**。
- **反例复现**（`evidence/verify-snapshot-counterexample.mjs` + 输出）：把 health_monitor_data 的 heart_rate 列删掉 → `verifySchemaSnapshot` 实测抛 `[probe_error] 结构核验：health_monitor_data 缺少列 heart_rate（…阻塞后续模式，不静默适配）`；把 heart_rate 类型 int→varchar → 实测抛 `类型 … 与冻结附录不符（期望 /^int/）`。**实现满足「缺列/类型不符阻塞且不静默适配」。**（注：首次反例脚本替换模式未匹配含 COMMENT 的实测 DDL 而漏删列，属脚本自身问题，修正后重跑通过；见 evidence 输出。）

### DASH-DEMO-CLOUD-002 SQL 生成与对账 —— **closed**

- dry-run.sql 机械计数：7465 条写语句 = 7454 INSERT + 9 DELETE + 2 CREATE（sim_ 建表），与报告/scan 声明一致；`BEGIN;`/`COMMIT;` 包裹、无 CREATE DATABASE。
- **对账反例（重点）**：`evidence/replay-reconcile.mjs` 用引擎 `buildHistoryPoints` 在 **相同 seed=AQ-DEMO-2026、相同 nowMs=1792070887375、days=3** 下重放 3 名住户（P001/P011/P021）各 144 点，与 dry-run.sql 对应 `health_monitor_data.heart_rate`、`sim_vitals`（血氧/血压/quality）逐行比对，**抽查 10 点（索引 0/15/30/45/60/75/90/105/120/135）0 失败**；`health_data.temperature` P001 抽查 10 点 0 失败。
- 外键写入顺序：INSERT 表首现顺序 = `devices→users→beds→health_monitor_device_map→health_monitor_data→health_data→alarm_logs→sim_vitals→sim_institution`，与冻结顺序逐项相等。
- sim_ 建表：`CREATE TABLE IF NOT EXISTS `api_health_track_demo`.`sim_vitals/sim_institution``（MySQL 5.7 语法，无 8.0 专属），0 条建库语句。
- alarm_logs：12 行，独立脚本（`alarm-verify.mjs`）与引擎 `buildAlarmRows` 重放**逐字段等值**；handled 行 handle_time>trigger_time 且 handled_by_user_id∈{101,102,103}、triggered 行 handle_time NULL——语义满足。

### DASH-DEMO-CLOUD-003 隔离不变量 —— **closed**

- 独立复算（`mechanical-verify.mjs`）：dry-run.sql 全部 7465 条写语句（INSERT/DELETE/CREATE）**100%** 限定 `` `api_health_track_demo`. ``，非 demo schema 写语句 0、真实库 `api_health_track` 写语句 0、无 CREATE DATABASE。
- 行内标识实扫：SIM-NH-001×2、SIM-STAFF-01×2、SIM-DEMO-×7431、nursing_home_id=900001×54（含 900001 总命中 54，与 schema-scope-scan.txt 声明一致）。
- 凭据零落盘：**独立全文件扫描**交付目录 19 个文件，凭据形态（password 赋值/passwd/pwd/DASH_DB_PASSWORD= 等）**0 命中**，与 credential-scan.txt 声明自洽；日志含 `[REDACTED]` 脱敏机制（writer 源码 `redactSecrets`），probe-error 日志仅含命令/时间戳/结论行。
- verify-real-isolation.txt（真实库 ER_TABLEACCESS_DENIED、演示库 45 表、users 27 行）与 `apply-rowcounts-20261015214456.json`（before 7 表全 0 → after 9 表 beds 24/users 27/devices 23/map 23/monitor 2448/health 2448/alarm 12/sim_vitals 2448/sim_institution 1）**自洽**。
- 反例：逐条检查 `INSERT INTO`/`DELETE FROM`/`CREATE TABLE` 开头行，0 条未限定 schema（机械覆盖，非抽样）。

### DASH-DEMO-CLOUD-004 幂等与清理 —— **closed**

- **重跑（只读）**：`buildDemoRowSet({seed:'AQ-DEMO-2026', nowMs:1792070887375, days:3})` 两次同参调用 → 行集深等值、`serializeDryRunSql` SQL 文本等值；**且本地重跑与交付 dry-run.sql 语句主体（去 5 行头部注释后）逐字节等值**——强证据：交付产物确为冻结同参输出。
- 无重复键：devices.device_id / map.hardware_sn / users.account / sim_vitals(device_id,sample_time) / beds(floor_name,room_name,bed_name) / monitor(device_id,received_at) / health(device_id,record_date) **7 类全部唯一**。
- delete 条件（语句文本可核验）：monitor `received_at>='2026-10-12 21:28:07'`、health `record_date>=`、sim_vitals `sample_time>=`（窗口边界）；devices/map/alarm `device_id LIKE 'SIM-DEMO-%'`；users `(account LIKE 'SIM-P%' OR account LIKE 'SIM-STAFF-%')`；beds `nursing_home_id=900001`；sim_institution `sim_tag='SIM-NH-001'`。窗口外行不受影响。
- purge.sql：独立复核 DELETE 恰好覆盖 7 张真实形表（无窗口边界=清全部演示行，与任务包「--purge 清空演示行」语义一致）、DROP 恰好 2 张 sim_ 表、**不 DROP 预建真实形表结构、无 CREATE/DROP DATABASE、全语句 schema 限定**；本地 `serializePurgeSql()` 与交付 purge.sql **逐字节等值**。
- 反例：同一窗口两次生成 → 无重复键（已验证）；purge 不误删窗口外真实行——演示库全部为 SIM 行场景下「清全部演示行」与任务包授权（演完整库删除）一致，可接受。

### DASH-DEMO-CLOUD-005 本地可测与无凭据阻断 —— **closed**

- 只读审查：`tests/demo-cloud-writer.test.ts` 24 项全部经 mock mysql2 连接捕获 SQL 文本断言（CLOUD-001 缺列/类型反例、CLOUD-002 行集/顺序、CLOUD-003 schema 限定/事务结构、CLOUD-004 幂等/purge、CLOUD-005 无凭据阻断、CLOUD-006 回归锚点）；`runDemoCloudWriter` 支持注入 env/mysql2/now 供测试，不真实连库。
- 无凭据阻塞：源码 `missing.length>0 → block(...)` 硬性抛错，**不存在假装连接成功的路径**；实测无凭据 `--apply`/`--introspect` 抛出含 `DASH_DB_*` 缺失的错误，probe-error 日志落盘非空（命令＋时间戳＋结论行），无 schema-snapshot.json 伪造产物；`--dry-run`/`--purge` 无凭据正常产出（run.log 明确「未连库，未写入任何行」）。
- 隔离运行 `node node_modules/vitest/vitest.mjs run tests/demo-cloud-writer.test.ts`：**24/24 通过，exit 0**（`evidence/vitest-slice-isolated-output.txt`）。与交付 test-output.txt（206/206 中的 24 项）一致。
- 反例：把 writer 凭据缺失分支改成假装连接成功——测试的 `expect(...).rejects.toThrow(/DASH_DB_/)` 与「无 schema-snapshot.json」断言会立即失败；实现确实不虚构连接/行数（无凭据阶段结论行明确声明零连接零写入）。

### DASH-DEMO-CLOUD-006 回归 —— **closed**

- 哈希：基线 34 项（含 `server/sim/**` 12 个引擎文件、hall-api、routes 5、data 6、既有测试 9、scripts 2）**40/40 一致**——SIM-001 引擎零回退。
- server/ 运行路径零改动：时间戳核验实施窗口（2026-10-15 19:00 后）server/ 下**仅新增** `serialize.mjs`/`serialize.d.mts`，routes/data/hall-api 零改动；scripts/ 仅新增 `demo-cloud-writer.mjs`/`.d.mts`；package.json 仅允许 delta。
- 隔离回归：10 个既有测试 + demo-cloud-writer 共 **206/206 通过，exit 0**（`evidence/vitest-isolated-11files-output.txt`），与交付 test-output.txt 同值。
- 四门禁复跑（2026-10-16 11:00，在途 DASH-HALL-CRUISE-001 已收敛）：`npm test` **236/236（12 文件）exit 0**、`npm run lint` **exit 0**（0 errors；8 warnings 均在在途 src/features/hall-cruise/ 文件）、`npm run build` **exit 0**、`node scripts/progress.mjs --no-open` **exit 0**（`evidence/full-gates-rerun-summary.txt`）。
- 并发说明如实记录：审计期间并行 DASH-HALL-CRUISE-001 实施子代理会话正在编辑 src/features/hall-cruise/、tests/hall-cruise.test.ts 与两个大厅视图。审计初跑（10:43）全量 vitest 6 failed 全部在 `tests/hall-cruise.test.ts`、lint/build 失败全部在 `src/features/hall-cruise/HallCruiseContainer.vue` 与 `tests/hall-cruise.test.ts`（TS2322/TS6133/TS7053）——**均与该包无关**；11:00 复跑该切片已收敛，四门禁全绿。

## 反例清单（全部已复现并处置）

| # | 反例 | 复现结果 | 处置 |
| --- | --- | --- | --- |
| 1 | 把 schema-snapshot.json 任一列改掉/删掉，verifySchemaSnapshot 是否真抛错 | 删 heart_rate 列 → `[probe_error] 缺少列 heart_rate`；int→varchar → `类型不符` | 实现满足，不静默适配 ✓ |
| 2 | 引擎同参重放 dry-run.sql 3 住户×144 点抽查 10 点 | 0 失败，逐行等值 | 满足 ✓ |
| 3 | dry-run.sql 是否有未限定 schema 写语句 | 独立机械复算 7465/7465 全部限定 | 满足 ✓ |
| 4 | 同窗口两次生成是否重复键 | 7 类键全部唯一；两产物流文本等值 | 满足 ✓ |
| 5 | purge 是否误删窗口外真实行/删预建结构 | 不带窗口边界清全部演示行（授权语义）；不 DROP 预建表 | 满足 ✓ |
| 6 | 把凭据缺失分支改成假装连接成功能否过测试 | 测试 rejects 断言会失败；实现无该路径 | 满足 ✓ |
| 7 | 「活动=triggered」分支是否真实可产出 | 探针 nowMs（事件进行中时刻）→ 实测产出 1 条 triggered（handle=NULL、handled_by=NULL，分布 handled 9/triggered 1） | 满足 ✓（见裁决问题 1） |

## 需架构方裁决的问题清单

1. **交付 dry-run.sql 的 alarm_logs 12 行全部为 handled（0 条 triggered）**：原因是生成时刻（2026-10-15 21:28:07）窗口内无进行中事件（`endMs<=nowMs` 全成立），属确定性输出而非实现缺陷——独立探针已证明 triggered 分支在「事件进行中」的 nowMs 下真实可产出且语义正确。请架构方知悉：该验收的语义是「活动=triggered、已处置=handled」，产物在恰逢无活动事件的时刻只含 handled 行不违反契约；若希望交付产物示例同时含 triggered 行，可由用户在事件进行中时刻重跑 `--dry-run`（非必需）。
2. **全量门禁在途并发噪声**：审计期间全量 test/lint/build 一度因 DASH-HALL-CRUISE-001 在途切片失败（与本包无关），复跑（11:00）已全部 exit 0。CLOUD-006 闭合以隔离 206/206 + 复跑全绿 + 交付同树全绿日志（test-output.txt/lint-output.txt/build-output.txt/progress-output.txt）三重交叉佐证。建议架构方以复跑全绿为准，无需本包重审。
3. **schema-snapshot.json 中 AUTO_INCREMENT 值**（health_monitor_data=140350、health_data=360、alarm_logs=122 等）来自演示库克隆表的位置值，冻结附录已注明「AUTO_INCREMENT 位置值不具业务含义」，快照不含数据行值，不构成问题，仅存档说明。

## 第四步：必交产物

落盘于 `docs/reference/audits/DASH-DEMO-CLOUD-AUDIT-001/20261016-102841/`：

- `input-manifest.json`：6 冻结输入＋34 基线工作树哈希复算结果（40/40 一致）、交付副本哈希与逐字节一致结论
- `audit-record-cloud.json`：kind=independent-audit、implementationSession=「qwen3.8-max-0902 实施会话 20261015-193506」、auditSession=deepseek-v4.1-flash（goai）、specPath/specVersion/taskPackage/inputManifest/report 齐全、checks[] 六项 id/result/evidence
- `audit-report.md`：本文件
- `evidence/`：hash-recompute-40.txt、replay-reconcile.mjs(+output)、verify-snapshot-counterexample.mjs(+output)、mechanical-verify.mjs(+output)、idempotency-verify.mjs(+output)、alarm-verify.mjs(+output)、alarm-status-check.mjs、triggered-probe.mjs(+output)、vitest-slice-isolated-output.txt、vitest-isolated-11files-output.txt、full-gates-rerun-summary.txt、audit-progress-run.txt（progress 工具运行确认，未修改 progress.json）

`node scripts/progress.mjs --no-open` 已运行：exit 0（progress.json 状态未修改，仅确认工具可运行）。

## 一句话总结

**六项验收（DASH-DEMO-CLOUD-001~006）全部 closed（6/6，0 open，0 probe_error）**：哈希 40/40 一致、引擎同参重放逐行等值、零越权 schema、幂等/purge 语义正确、mock 测试与无凭据阻断成立、回归四门禁复跑全绿——**建议架构方接收并升级 independently-accepted**；唯一需知悉事项为交付 dry-run 恰无 triggered 告警行（确定性输出，非缺陷，见裁决问题 1）。
