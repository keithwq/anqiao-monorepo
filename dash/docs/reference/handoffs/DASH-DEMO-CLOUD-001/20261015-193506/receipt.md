# DASH-DEMO-CLOUD-001 实施收据

- 包版本：**DASH-DEMO-CLOUD-2026-10-15-v1.1**
- 实际执行模型：**qwen3.8-max-0902**（阿里云通义千问，用户按次派发指定的实施执行模型；报告/回执注明，中途未更换）
- run-id：`20261015-193506`
- 日期：2026-10-15（+08:00）
- 状态：**implemented（等待独立审计，不自签）**

## 一、哈希核对

执行前及执行中复算 `DASH-DEMO-CLOUD-001.inputs.json`：冻结输入 6/6、基线工作树 34/34 **全部一致**（`server/sim/**` 12 个引擎文件哈希逐一相等，确认 DASH-DEMO-SIM-001 交付物在树）；`package.json` 与基线不同且仅含允许 delta（+`mysql2` devDependency、+`demo:cloud` script）。`docs/reference/handoffs/DASH-DEMO-CLOUD-001/20261015-193506/inputs.json` 与派发时输入逐字节一致（SHA-256 `8C8C45F6413D1961A157E1CF398CF351FA40F901F94E3E3760CEA2DB77730405`）。

## 二、执行范围与云侧状态

- 首段（无凭据）：仅 `--dry-run` ＋本地测试交付，云侧如实 `probe_error`（历史证据保留）。
- 用户本会话提供凭据并授权演示库随意折腾（演完整库删除、不影响生产）后：执行云侧 **`--introspect`（probe=ok，7 表结构核验通过）→ `--apply`（事务写入完成，写前/写后行数证据落盘）**，并完成真实库不可达实证（`ER_TABLEACCESS_DENIED`）。
- 云侧执行状态：**introspect=通过（schema-snapshot.json）／dry-run=已产出（7465 条写语句）／apply=已执行（before 7 表全 0 → after 9 表：beds 24/users 27/devices 23/map 23/monitor 2448/health 2448/alarm 12/sim_vitals 2448/sim_institution 1）**。

## 三、必交产物清单（齐备非空）

1. `report.md`（包版本、实际执行模型、哈希核对、编辑清单、六项验收逐项说明、结构核验记录、凭据零落盘声明、云侧执行与 apply 状态）✅
2. `receipt.md`（摘要、证据索引、声明 implemented 不自签）✅
3. `inputs.json`（执行时哈希复核副本）✅
4. `evidence/`：
   - `test-initial-failure.log`（测试先行·红阶段原始失败输出）✅
   - `test-output.txt`（`npm test` 全量 **206/206 通过**，退出码 0）✅
   - `lint-output.txt` / `build-output.txt` / `progress-output.txt`（三门禁退出码 0）✅
   - `dry-run.sql`（--dry-run --days 3 产物，含 2 条 sim_ 建表，引擎同参输出逐行等值自校验通过）✅
   - `purge.sql`（--purge dry-run 形式：清 7 张真实形表演示行 + DROP sim_vitals/sim_institution）✅
   - `schema-snapshot.json`（云侧 introspect 产物：7 表 SHOW CREATE TABLE 核验 probe=ok，无数据行）✅
   - `apply-rowcounts-20261015214456.json`（云侧 apply 写前/写后行数证据）✅
   - `verify-real-isolation.txt`（真实库不可达实证 + 演示库 45 表/27 行）✅
   - `probe-error-introspect.log` / `probe-error-apply.log`（无凭据阶段历史阻塞记录，命令＋时间戳＋结论行）✅
   - `schema-scope-scan.txt`（零越权 schema：7465/7465 写语句 `api_health_track_demo` 限定，真实库 0 写）✅
   - `credential-scan.txt`（凭据零落盘：密码/账号字面全文件 0 命中）✅
   - `run.log`（dry-run/purge 运行记录，脱敏）✅

## 四、声明

本包完成六项验收（DASH-DEMO-CLOUD-001~006）覆盖：结构核验（云侧 probe=ok＋mock 反例）、SQL 生成与引擎同参对账（dry-run 与云侧写后行数逐表相等）、隔离不变量（零越权 schema＋真实库不可达实证＋零凭据）、幂等与清理、本地可测与无凭据阻断、回归门禁全绿（206/206、lint/build/progress 退出码 0）。`server/` 运行路径零改动、既有套件零回退。**声明 implemented，等待独立审计，不自签**。不改 SPEC/ADR/追踪签收状态。

## 五、证据索引

- `report.md`：包详情 + 六项验收逐项说明 + 云侧执行记录 + 限制
- `receipt.md`：摘要 + 声明
- `evidence/test-output.txt`：206/206 通过
- `evidence/lint-output.txt` / `build-output.txt` / `progress-output.txt`：三门禁退出码 0
- `evidence/dry-run.sql`：dry-run 产物（users 27、devices 23、beds 24、map 23、monitor/health/simVitals 各 2448、alarm 12、institution 1）
- `evidence/schema-snapshot.json`：云侧结构核验（probe=ok）
- `evidence/apply-rowcounts-20261015214456.json`：云侧写入前后行数证据
- `evidence/verify-real-isolation.txt`：真实库不可达实证（ER_TABLEACCESS_DENIED）
- `evidence/schema-scope-scan.txt` / `credential-scan.txt`：隔离不变量与凭据零落盘机械证据
- `evidence/probe-error-*.log`：无凭据阶段历史如实记录

所有产物落盘于 `docs/reference/handoffs/DASH-DEMO-CLOUD-001/20261015-193506/`。已完成。