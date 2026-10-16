# DASH-PREP-AUDIT-ADDENDUM-001：审计材料补正报告（Kimi Code）

- **补正包**：`DASH-PREP-AUDIT-ADDENDUM-001` v1.0
- **执行者**：Kimi Code（另一独立 Kimi 会话，与被审/原审计会话隔离）
- **执行时间**：2026-10-12T21:37:36+08:00 ~ 2026-10-12T21:42:50+08:00（本轮实际观察窗口）
- **run-id**：`20261012-214250`
- **supersedesAuditRunId**：`20261012-205820`
- **审计对象**：`docs/reference/handoffs/DASH-PREP-001/20261012-202043/`（report/mapping/evidence/receipt）与原审计产物
   `docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/`（audit-report/reconciliation/findings/audit-evidence）
- **范围**：只补齐可回查元数据（计数、哈希对象、命令与观察时间）与结构化独立源码证据；不把原审计升级为已签收；不修改被审材料与历史产物。

> 补正不关闭 Gemini 的 F-01~10；签收建议仍针对准备报告准确性，业务与实际 MySQL 联调保持未验收。

---

## 一、本轮补正事项与结果

### 1. 覆盖计数重算（reconciliation.coverage 修正）

按 `reconciliation.json` 实际 `status` 条目逐一重数（node 脚本，本轮重放，exit 0）：

| 对象 | 总数 | closed | open | probe_error | 原 coverage 块 | 结论 |
| --- | --- | --- | --- | --- | --- | --- |
| mappings | 16 | 12 | 4 | 0 | 16/12/4/0 | 一致 |
| evidence | 24 | 22 | 2 | 0 | 24/22/2/0 | 一致 |
| reportAssertions | 41 | **34** | **7** | 0 | 41/**35**/**6**/0 | **不一致，需修正为 34/7/0** |

open 断言 ID（7 条）：`A-13, A-14, A-16, A-20, A-27, A-38, A-39`。闭 34 条与 audit-report §二表（41/34/7/0）一致；即 reconciliation 明细正确、coverage 块笔误。本轮已在新目录输出一致的 `reconciliation.json`（coverage 修正为 34/7/0，明细逐条保持原状态，未改任何条目判级）。

### 2. AE-01 对象错配修正

原 `audit-evidence.json` 的 AE-01：`file` 写 `docs/engineering/task-packages/DASH-PREP-AUDIT-001.inputs.json`，但 `sha256` 却是 `AAB661492B…`——该值实为 **`DASH-PREP-001.inputs.json`** 的哈希。本轮重新读取两份文件并记录：

| 文件（精确路径） | 本轮实读 SHA-256 |
| --- | --- |
| `docs/engineering/task-packages/DASH-PREP-AUDIT-001.inputs.json` | `5520264BEB6202E3DC6E46A9CEA2BBA0C006613BCD66F5C209934414314E6E97` |
| `docs/engineering/task-packages/DASH-PREP-001.inputs.json` | `AAB661492B7C0E8EAA2D6AA106B2B8F9681EE0A79EC9A1513FB98E9CF1DC4BCE` |

两者与 `DASH-PREP-AUDIT-ADDENDUM-001.inputs.json` 清单逐项相等。执行命令见同目录 `audit-evidence.json` ADD-01；命令为逐文件 `sha256sum`，不再使用花括号/省略写法冒充历史记录。**复核其余记录：未发现第二处 file↔sha256 对象错配**（AE-04/05/06/08/09/15/16/17/19/21 全值哈希均指向其列出文件）。

### 3. 关键断言独立源码证据补齐（结构化）

为本轮可回查，新增 `audit-evidence.json` 的结构化记录（repository/path/startLine/endLine/全量 SHA-256/observedAt/命令/退出码）覆盖：

- **AE-18 ltc.js 全文件哈希补录**（原记录明确"未对 ltc.js 全文件哈希"）：`anqiao-console/server/ltc.js` = `CEAC843222C3BCB17325F87D3023346D278D56EBE5C01F9C98572767C6367B87`（5682 行）。锚点复验：`actionWorkOrder` L4168、`assertPerm(ctx,'supervision:operate')` L4169、`audit(ctx,'work_order.action')` L4211、全库 `work_order:action` 无命中（rg exit=1）。
- **console 路由/令牌/公屏锚点**：`/v1/auth/switch` L1772（`switch-tenant` 无命中 exit=1）、`handleTenantSwitch` 定义 L561、`GET /v1/org/users` L1810、`/v1/admin/users` L1968/L1982、`TOKEN_TTL_SECONDS` L359、`verifyToken` L384、`SCREEN_GET_EXACT` L1496、`screenViewerAuth` L1525、`isScreenPublicGet` L1555。
- **db.js 模式与双 DDL**：模式选择 L14-17；SQLite DDL L84-138（payload TEXT：tenant_alerts L90、ltc_state L100、tenant_vitals L106、public_leads L129）；MySQL DDL L174-240（payload MEDIUMTEXT：L181/L193/L200/L232；device_registry L205 仅 MySQL 建表）；saveDeviceRegistry L403 / loadDeviceRegistry L418 / loadAllTenantAlerts 回退 L544/L562（均有 console.error）/ deleteSaaSUser L387-401（is_active=0 L391/L395）。
- **saas 侧**：入口/装配/HTTP/存储/schema/账号/入住/房态/计费/空模块目录全量哈希（见 audit-evidence ADD-07/08/09/10）。
- **saas 无 MySQL**（rg 无命中 exit=1）与**两端维度切换密码缺失复查**（rg 命中项均无关语义，exit=0）——两者语义不同，本轮明确区分"无命中(exit=1)"与"有命中但语义无关(exit=0)"，纠正原 AE-23 将无命中记为 exit 0 的失准。

### 4. 命令记录与观察时间（不做历史化）

- 原记录中的省略号哈希（`5CF0DDA3…`、`8C9D91DD…`）、括号合写、`Read 全文 + grep` 等概写**不重写为历史实际执行记录**；本轮所有记录为**本次重新执行的只读命令**，含退出码与观察时间。
- 退出码语义：`sha256sum`/`node` 成功=0；`rg` 无命中=1（搜索成功未命中，**非工具失败**）、rg 工具错误=2；shell wrapper 与内部 `rg` 退出码分开记录（ADD-11）。
- 原 `20:5x` 时间戳不沿用；本报告全部观察时间为 `2026-10-12T21:37:36+08:00` 至 `2026-10-12T21:42:50+08:00` 窗口内的本轮读数。

### 5. 未引用证据数量核实（F-10 口径）

node 交叉引用（本轮，exit 0）：mapping 全部 evidenceIds 共引用 21 条唯一证据，**24 条中 3 条未被 mapping 引用**：`EVID-SAAS-ENTRY`、`EVID-SAAS-APP`、`EVID-SAAS-HTTP`。`rg 'EVID-' report.md`（exit 0）：报告仅引用 `EVID-SAAS-APP`（report.md L67），`ENTRY`/`HTTP` 两条在 mapping 与 report 两处均无引用。结论与原 audit-report §一.4 表述一致，被审材料无需修改。

### 6. 新增证据限制（本轮观察）

- **`admission-http-routes.js` 源文件漂移**：原审计记录（AE-07/evidence.json EVID-SAAS-ADMISSION-ROUTES）为 351 行 / `2B705024…`；本轮实读 418 行 / `84BD18506C24BC9249BF1F46F631085A81035E7186DFF97E796C914F6C4F66EA`（mtime `2026-10-12 21:34:28`，晚于原审计窗口 20:53–20:58）。route 锚点（room-state L38、reservations L51、checkins L289、admissions/{id} L350 等）当前仍存在，但原记录的行号区间/哈希**仅对观察时点成立**；这是原审计后、本轮前的源文件改动，非原审计记录错误。其余 19 个证据目标文件本轮哈希与 evidence.json 逐一相等。
- 原审计"20 个唯一目标文件全部存在、当前 SHA-256 与 evidence.json 逐一相等"的声明，在补正时点对 `admission-http-routes.js` 不再可重放，其余成立。
- 运行未验证、可写范围仅收据自述、模型/时间自述不可独立确认、`store.json`/`ltc-store.json` 内容未读等原审计限制全部保留。

## 二、逐项修订清单

| # | 对象 | 修订 |
| --- | --- | --- |
| 1 | reconciliation.json coverage.reportAssertions | 35/6 → **34/7/0**（明细不变；总 41） |
| 2 | audit-evidence.json AE-01 | file 与 sha256 对象错配修正：AUDIT inputs=`5520264B…`、PREP inputs=`AAB66149…`，逐文件命令 |
| 3 | audit-evidence.json AE-18 | 补 ltc.js 全文件哈希 `CEAC8432…` 与锚点行号 |
| 4 | audit-evidence.json AE-23 等 | 无命中与工具失败区分（rg exit=1 vs 2）、wrapper/内部退出码分开、省略哈希/概写命令替换为本轮实读 |
| 5 | 未引用证据表述 | 确认 3 条（ENTRY/APP/HTTP）未被 mapping 引用，仅 APP 在报告 L67 引用，ENTRY/HTTP 两处均无引用；不为凑数改动 |
| 6 | 新证据限制 | 记录 `admission-http-routes.js` 漂移（418 行/`84BD1850…`/mtime 21:34:28） |

## 三、仍有的证据限制

1. 静态源码复核，全部事实 `runtime-unverified`；不证明任何路由在生产/MySQL/SQLite/现场可用或安全。
2. 原审计与被审报告的可写范围遵守仅凭收据自述与工作树快照，无执行日志。
3. 声称的模型（Gemini 3.8 Flash (High)）与执行时间无法由本地文件独立确认（原 F-09）。
4. `admission-http-routes.js` 的原行号/哈希不可重放（见 §一.6）；对它的路由结论以本轮锚点（ADD-12）为准。
5. 未读取 `.env*`、密钥、数据库文件、台账、个人数据。
6. 签收建议维持原判"需要修订"：本次补正只修审计材料自身的计数、哈希与命令记录问题，不改变原审计对被审报告的 F-01~10 结论，也不关闭实际联调未决项。

## 四、结束核对（对象未变）

本轮结束对审计对象复算（ADD-13）：被审四产物（report/mapping/evidence/receipt）、原任务包与审计包（PREP/AUDIT 两 inputs.json、开放决策、接收记录、ADDENDUM 包）哈希与 `DASH-PREP-AUDIT-ADDENDUM-001.inputs.json` 清单逐项相等；唯一与 evidence 记录不一致的是 `admission-http-routes.js` 源文件（见 §一.6，已在上方明示，不作为对象漂移隐瞒）。工作树 `git status --short -- . ../saas ../anqiao-console` 仍为 20 条，与收据记录一致。未修改任何被审材料、历史审计产物、SPEC、ADR 或追踪状态。

## 五、产物绝对路径

- 本补正输出目录：`D:/Project/中科安樵/dash/docs/reference/audits/DASH-PREP-AUDIT-001/20261012-214250/`
  - `addendum.md`（本文件）
  - `reconciliation.json`（一致计数版，supersedesAuditRunId=20261012-205820）
  - `audit-evidence.json`（本轮结构化证据，supersedesAuditRunId=20261012-205820）
  - `findings.json`（补正发现清单）
- 被审对象目录：`D:/Project/中科安樵/dash/docs/reference/handoffs/DASH-PREP-001/20261012-202043/`（未改动）
- 原审计目录：`D:/Project/中科安樵/dash/docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/`（未改动）