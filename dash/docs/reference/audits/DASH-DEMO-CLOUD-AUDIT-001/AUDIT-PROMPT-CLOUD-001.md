# 独立审计提示词 · DASH-DEMO-CLOUD-001（含 SIM-001 合并审计，效率优先）

> 使用方法：**单独开一个新窗口**（与原实施会话零共享上下文），把本提示词整段粘贴给您选定的审计模型，让它按步骤执行并交回证据。审计模型由您按次选择（不固定品牌/型号），报告注明实际执行模型。

---

你是一位独立审计执行者。请对本任务的**冻结验收契约**做一次独立、务实、效率优先的复核。你不属于实施方，不要替实施方辩护，也不要为了挑刺而挑刺：聚焦「反例能否复现、证据是否真实存在、验收编号是否真的闭合」。**请勿访问或连接真实生产库、真实账号或任何生产系统**；云侧演示库操作仅限只读核对已落盘的证据文件。

## 任务包与口径

- 任务包：`docs/engineering/task-packages/DASH-DEMO-CLOUD-001.md`（版本 DASH-DEMO-CLOUD-2026-10-15-v1.1）——先通读「用户授权与安全边界」与六项验收（DASH-DEMO-CLOUD-001~006）。
- 口径源：`docs/spec/demo-institution-simulation.md` v1.1 §四（切片 B）。
- 事实输入：`docs/reference/demo-cloud-runtime-2026-10-15.md`（实测拓扑/授权/43 表/DDL）、`docs/spec/data-isolation-model.md`、`docs/spec/error-protocol.md`。
- 实施交付：`docs/reference/handoffs/DASH-DEMO-CLOUD-001/20261015-193506/`（report.md、receipt.md、inputs.json、evidence/*）。
- 引擎基线：`server/sim/**`（DASH-DEMO-SIM-001 交付物）。

## 工作目录

本仓库根目录：`D:\Project\中科安樵\dash`。所有路径以此为根。

## 第一步：先读，不猜

依次阅读（只读，不要修改任何文件）：

1. `AGENTS.md`（重点：真相层级、证据状态契约、审计独立性要求——实现者不自审，实施与审计会话必须不同）。
2. 任务包 `docs/engineering/task-packages/DASH-DEMO-CLOUD-001.md` 全文。
3. 口径源 `docs/spec/demo-institution-simulation.md` §四（表集、锚定、写入/幂等/清理、验收编号映射）。
4. 实施报告 `docs/reference/handoffs/DASH-DEMO-CLOUD-001/20261015-193506/report.md` 与 `receipt.md`。
5. 冻结输入 `docs/reference/demo-cloud-runtime-2026-10-15.md`（7 张表权威 DDL、外键顺序、beds.status 语义、alarm_logs 语义、凭据边界）。
6. 证据目录 `docs/reference/handoffs/DASH-DEMO-CLOUD-001/20261015-193506/evidence/` 全部文件（dry-run.sql、purge.sql、schema-snapshot.json、apply-rowcounts-*.json、verify-real-isolation.txt、schema-scope-scan.txt、credential-scan.txt、probe-error-*.log、test-output.txt、lint/build/progress-output.txt、test-initial-failure.log）。

## 第二步：哈希复核（机械）

用 `Get-FileHash -Algorithm SHA256`（或等价工具）复算：

- 派发输入 `docs/engineering/task-packages/DASH-DEMO-CLOUD-001.inputs.json` 中 6 项冻结输入 + 34 项基线工作树的哈希，逐项与 inputs.json 声明值比对，记录一致/不一致项数。
- 交付目录内 `inputs.json` 副本与派发文件是否逐字节一致（记录副本 SHA-256）。

任一不一致 → 停止并报告（任务包规则：树上可能有其他在途切片交付）。

## 第三步：六项验收逐项复核（务实，聚焦反例）

请按验收编号逐项给出 `closed / open / probe_error` 结论 + 每条执行证据（必须是**你能看到、能复现**的文件或命令输出，不允许「看报告转述」）。给出你实际执行的命令或实际打开的文件路径。

### CLOUD-001 结构核验
- 核对 `evidence/schema-snapshot.json`：是否含 7 张真实形表（beds/users/devices/health_monitor_device_map/health_monitor_data/health_data/alarm_logs）的 SHOW CREATE TABLE 文本与列清单；列名/类型与 `demo-cloud-runtime-2026-10-15.md` §四 DDL 是否一致（重点：health_monitor_data 的 heart_rate/respiratory_rate/hrv 等数值列、health_data.temperature float、beds.user_name NOT NULL）。
- 检查快照**不含任何数据行值**（无 INSERT/SELECT 明细、无姓名等）。
- 反例：把 schema-snapshot.json 的任一列改掉/删掉，实施方的 `verifySchemaSnapshot` 是否真的会抛错阻塞（可只读审查 `server/sim/serialize.mjs` 的核验逻辑并说明）。缺列/类型不符应阻塞且不静默适配——你认为实现是否满足？

### CLOUD-002 SQL 生成与对账
- 检查 `evidence/dry-run.sql`：是否含 sim_institution 档案、3 名工作人员 users、24 名住户 users（account=SIM-P0xx、nursing_home_id=900001、role=INDIVIDUAL）、devices/map、24 张绑定床（status∈在床/离床、user_name 脱敏）、窗口内 monitor/health/simVitals 网格行、alarm_logs（handled/triggered）。
- **对账反例（重点）**：随机抽 3 名引擎住户（如 P001、P011、P021），用 `server/sim/series.mjs` 的 `buildHistoryPoints` 在**相同 seed（AQ-DEMO-2026）与相同 nowMs/days** 下重放 144 点，与 dry-run.sql 中对应住户的 monitor_data（heart_rate 等）与 sim_vitals（血氧/血压/quality）逐行比对，抽查 10 个点。不一致即 open。你也可以用 Node 一段小脚本读 dry-run.sql 做逐行比对（如 `node -e` 或临时脚本，用完删除）。
- 检查外键写入顺序：devices→users→beds→map→monitor/health→alarm_logs（sim_ 最后），语句先后可 grep 验证。
- 确认 dry-run.sql 以 `CREATE TABLE IF NOT EXISTS` 建两张 sim_ 表（sim_vitals/sim_institution，MySQL 5.7 语法）。

### CLOUD-003 隔离不变量
- 机械扫描 `evidence/schema-scope-scan.txt` 与 dry-run.sql 本身：全部写语句 schema 限定 `` `api_health_track_demo`. ``；无任何对 `api_health_track`（真实库）的写语句；行内 SIM- 前缀与 900001 锚定可 grep。
- 核对 `evidence/credential-scan.txt` 声明与你自己对 evidence/ 目录的全文件扫描是否一致（凭据值形态零命中）。
- 核对 `evidence/verify-real-isolation.txt` 记录的事实（真实库对演示账号 ER_TABLEACCESS_DENIED 不可达、演示库 45 表、users 27 行）与 `apply-rowcounts-20261015214456.json` 的行数是否自洽。
- 反例：dry-run.sql 中是否可能出现未限定 schema 的写语句（grep `INSERT INTO`/`DELETE FROM` 开头的行，逐条检查）。

### CLOUD-004 幂等与清理
- 重跑（只读）：对 `server/sim/serialize.mjs` 的 `buildDemoRowSet({ seed:'AQ-DEMO-2026', nowMs, days:3 })` 与 `serializeDryRunSql` 做两次同参调用，确认行集与 SQL 文本等值、无重复键（devices.device_id、users.account、sim_vitals(device_id,sample_time)、beds 组合）。
- 检查 delete 条件：monitor `received_at>=窗口起点`、health `record_date>=`、devices/map `device_id LIKE 'SIM-DEMO-%'`、users SIM-P%/SIM-STAFF-% 、beds nursing_home_id=900001；窗口外行不受影响。
- 检查 `evidence/purge.sql`：清 7 张真实形表演示行 + DROP 两张 sim_ 表，不 DROP 预建结构、不建库不删库。
- 反例：同一窗口两次生成是否会有重复键？purge 是否会误删窗口外真实行（演示库全部为 SIM 行时是否可接受）？

### CLOUD-005 本地可测与无凭据阻断
- 只读审查 `tests/demo-cloud-writer.test.ts`（24 项）与 `server/sim/serialize.mjs`/`scripts/demo-cloud-writer.mjs`：是否用 mock mysql2 捕获 SQL 文本断言；无凭据时 `--apply/--introspect` 是否明确阻塞并落盘非空 probe-error 日志；`--dry-run/--purge` 无凭据是否正常产出。
- 运行 `npm test`（全量）记录通过数/失败数与退出码；再单独跑 `node_modules/.bin/vitest run tests/demo-cloud-writer.test.ts` 记录 24 项结果。
- 反例：把 writer 的凭据缺失分支改成「假装连接成功」是否能通过测试？实现是否真的不虚构连接/行数？

### CLOUD-006 回归
- 运行 `npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open`，记录退出码。
- 核对 `server/` 运行路径未被修改（git 或文件清单：实施只新增 `server/sim/serialize.mjs`、`scripts/demo-cloud-writer.mjs`、测试文件与 package.json 两处 delta）；既有 `server/sim/**` 引擎文件哈希与 inputs.json 基线一致。

## 第四步：必交产物与收尾

1. 落盘审计记录到 `docs/reference/audits/DASH-DEMO-CLOUD-AUDIT-001/<run-id>/`（run-id 用上海时区 `yyyyMMdd-HHmmss`）：
   - `audit-record.json`：`kind="independent-audit"`、`implementationSession`（填实施会话标识：qwen3.8-max-0902 实施会话 20261015-193506）、`auditSession`（填你自己的会话标识，必须与实施会话不同）、`specPath`=docs/engineering/task-packages/DASH-DEMO-CLOUD-001.md、`specVersion`=DASH-DEMO-CLOUD-2026-10-15-v1.1、`taskPackage`/`inputManifest`/`report` 指向实际文件、`checks` 数组（每项含 id、result∈{closed,open,probe_error}、evidence 文件列表）。
   - `audit-report.md`：实际执行模型、哈希复核结果、六项逐项结论（closed/open/probe_error + 证据）、反例清单、任何 open 项的修复建议。
2. 运行 `node scripts/progress.mjs --no-open` 确认进度工具仍可通过（你**不修改** progress.json 的状态，只确认工具可运行）。
3. 报告输出：一句话总结整体结论（建议架构方接收/不接收 CLOUD-001~006 升级 independently-accepted），并列出你需要架构方裁决的任何问题。

## 边界提醒

- 全程只读审查 + 本地测试复现；**不连接任何真实 MySQL**（演示库写入账号也不要用——已落盘的证据足够）。
- 不要修改任何代码/文档/证据（除你新建的审计记录目录）。
- 效率优先：不逐行通读全部 SQL，用抽样 + 机械 grep 覆盖；一次集中提交问题，不反复往返。
- 独立审计必须由你（实施者之外的模型/会话）执行，记录里实施会话与审计会话标识必须不同。
