# DASH-DEMO-CLOUD-001 架构接收记录

日期：2026-10-15。核对会话：当前架构 agent。核对对象：`docs/reference/handoffs/DASH-DEMO-CLOUD-001/20261015-193506/` 全部交付产物。实施执行模型（report/receipt 注明）：**qwen3.8-max-0902**（用户按次指定，中途未换）。

性质：**架构接收核对，非独立审计**。依据 [证据状态契约](../../../spec/delivery-evidence.md)：本记录只允许挂接 implemented，不构成 independently-accepted 证据。

## 一、执行范围与派发决定的关系（如实留痕）

派发决定原为「仅 --dry-run 本地交付」。执行期间**用户在会话中提供 SSH/MySQL 凭据并授权**（演示库随意折腾、演后整库删除、不影响生产——与任务包「用户授权与安全边界」一致），执行者据此扩展为云侧 `--introspect`（probe=ok）＋`--apply`（事务写入）全链路。该模式在任务包允许范围内（"--introspect/--apply 需用户开启隧道并提供凭据"），非执行者越权；云侧证据因此比原计划更完整。首段无凭据阶段的如实 probe_error 日志保留在案。

## 二、必交产物齐备性（任务包「必交产物」逐项）

| 必交项 | 文件 | 状态 |
| --- | --- | --- |
| 实施报告 | `report.md`（14,078 B） | ✅ 含哈希核对、执行模型、编辑清单、六项逐项说明、结构核验记录、凭据零落盘声明、apply 状态 |
| 收据 | `receipt.md`（4,782 B） | ✅ 声明 implemented 不自签 |
| 输入复核 | `inputs.json`（5,432 B） | ✅ 与派发 manifest 逐字节一致（SHA-256 `8C8C45F6…0405`，架构会话复算一致） |
| 红灯日志 | `evidence/test-initial-failure.log` | ✅ Cannot find module `server/sim/serialize.mjs`（19:38） |
| 全量测试 | `evidence/test-output.txt` | ✅ 206/206、11 文件（含本包 24 项与并行 SIGNAL-RAIL 24 项） |
| lint/build/progress | `evidence/lint-output.txt`、`build-output.txt`、`progress-output.txt` | ✅ 原始输出（格式见 §五.2） |
| 结构核验快照 | `evidence/schema-snapshot.json`（10,238 B） | ✅ probe=ok、7 表、无数据行值 |
| dry-run 产物 | `evidence/dry-run.sql`（2.29 MB） | ✅ 架构会话抽查见 §三 |
| 阻断/脱敏日志 | `evidence/probe-error-introspect.log`、`probe-error-apply.log`、`credential-scan.txt`、`run.log`、`schema-scope-scan.txt`、`verify-real-isolation.txt`、`purge.sql` | ✅ 全部非空 |
| apply 行数证据 | `evidence/apply-rowcounts-20261015214456.json` | ✅ before 7 表全 0 → after 9 表行数 |

## 三、架构会话独立机械复核（超出 report 自述的抽查）

- **冻结输入 6/6、基线工作树 34/34**：以派发 manifest 逐项复算当前树哈希，全部 MATCH（server/sim 引擎 12 文件、服务端/数据 11 项、既有测试 9 项、治理脚本 2 项零漂移）；`package.json` 与基线不同且实测增量恰为允许项（devDependencies `mysql2`＋scripts `demo:cloud`，其余键零改动）。
- **dry-run.sql 抽查**：7454 条 INSERT **全部** `` `api_health_track_demo`. `` 前缀（0 条非 demo）；行数逐表求和 23(devices)+27(users)+24(beds)+23(map)+2448(monitor)+2448(health)+2448(sim_vitals)+12(alarm)+1(institution)＝7454，与语句数相等；7465 写语句＝7454 INSERT＋9 DELETE＋2 CREATE（幂等事务包裹），与 `schema-scope-scan.txt` 声明完全吻合；2 条 `CREATE TABLE IF NOT EXISTS` 均带 sim_ 前缀且 schema 限定。
- **apply 对账**：写后行数（`apply-rowcounts-*.json`）与 dry-run 行集逐表相等；写前 7 表全 0 与「43 张空结构克隆」冻结事实一致；`verify-real-isolation.txt`：真实库 `ER_TABLEACCESS_DENIED_ERROR`、演示库 45 表（43＋2 sim_）。
- **凭据零落盘**：`credential-scan.txt` 声称 15 文件全量 grep 0 命中；架构会话另对 report/receipt/inputs/scan 文件抽查未见任何凭据形态。
- **并发归属甄别**（与 SIGNAL-RAIL 接收互证）：本包窗口内 `src/views/HallOperationsPerspective.vue` 变更属并行 SIGNAL-RAIL 会话允许范围，本包未触碰 src/**（全量基线 34/34 中 server 侧零漂移＋src mtime 归属）；报告 §四.006 已如实披露并发期门禁波动及最终全绿。

## 四、六项验收核对（report §四 vs 证据）

| 编号 | 证据承载 | 结论 |
| --- | --- | --- |
| CLOUD-001 结构核验 | 云侧 schema-snapshot（probe=ok）＋无凭据 probe_error 日志＋mock 反例（缺列/类型不符阻塞） | 覆盖一致 |
| CLOUD-002 SQL 生成与对账 | dry-run.sql 7454 行＝引擎同参输出（monitor/health/sim_vitals 各 2448＝17 住户×144 点）＋verifyRowSetVsEngine 自校验＋云侧写后行数逐表相等 | 覆盖一致 |
| CLOUD-003 隔离不变量 | schema-scope-scan（7465/7465 demo 限定、真实库 0）＋SIM 标识 grep 计数＋真实库不可达实证＋credential-scan 0 命中 | 覆盖一致 |
| CLOUD-004 幂等与清理 | 同参两次等值/无重复键断言＋事务反序 delete/正序 insert＋purge.sql（仅清演示行＋DROP sim_ 两表） | 覆盖一致 |
| CLOUD-005 本地可测与阻断 | 24 项 mock SQL 文本断言＋无凭据明确阻塞日志（非空、命令＋时间戳＋结论行） | 覆盖一致 |
| CLOUD-006 回归 | 206/206、server/ 运行路径零改动、既有 sim 模块零回退（基线 34/34）＋并发披露 | 覆盖一致 |

## 五、如实记录的发现（不阻断接收）

1. **report §二 mysql2 版本笔误**：报告写 `mysql2@^3.12.5`，package.json 实测为 `^3.24.6`（文件 mtime 19:43 早于报告成文，非事后变更）。属可明确纠正的引用笔误；允许增量项本身与声明一致。
2. **lint/build/progress 三门禁原始日志未逐字落盘退出码行**（与 SIM 包同类格式缺陷，非证据缺口）：由 test-output 206/206（vitest 通过即 exit 0）、SIGNAL-RAIL 会话 22:22 在**同一最终树**独立复跑四门禁全部 exit 0 交叉佐证。
3. **apply 证据文件名时间戳（21:44:56）与内部 apply 时刻（21:36:10）相差约 8 分钟**：前者为证据落盘时刻、后者为 apply 执行时刻，无矛盾，留注。
4. **alarm_logs 行数时间漂移**：测试 mock（21:58 生成）11 行 vs dry-run 产物（21:28）/apply（21:36）12 行——事件窗随生成时刻确定性地进出，属引擎设计内时间依赖，非数据不一致。
5. **首次 apply 暴露 sim_ 建表缺失（ER_NO_SUCH_TABLE）后修复并补测试**：报告 §五如实披露，修复面在允许编辑范围内，最终 24/24 复绿后重跑 apply 成功——红→修→绿的诚实记录，不构成交付缺陷。
6. **夹具住户无共同库网格行**（report §三假设）：网格行仅引擎住户（17 名），夹具仍落 users/beds/devices/map——依 SPEC 红线「不迁静态夹具样本、不伪造采样」的合理设计决策，留独立审计复核其与 SPEC §四 表集语义的对齐。

## 六、结论

- 必交产物齐备非空、声称与原始日志/机械复核一致、冻结输入与基线 34/34 零漂移、六项验收覆盖一致且含云侧全链路证据（introspect＋apply＋隔离实证＋凭据零落盘）。按证据状态契约，**接收通过，DASH-DEMO-CLOUD-001~006 挂接 implemented**（specVersion：任务包 DASH-DEMO-CLOUD-2026-10-15-v1.1）。
- 不升级 independently-accepted：本记录为架构接收核对，非独立审计。合并审计提示词已备妥（`docs/reference/audits/DASH-DEMO-CLOUD-AUDIT-001/AUDIT-PROMPT-CLOUD-001.md`，覆盖 CLOUD＋SIM 两切片），待用户开新窗口交选定审计模型执行。
- 未发现规格缺口；上述 6 项发现为笔误/格式/留注级，不改历史证据。
