# DASH-PREP-AUDIT-001：独立复核报告（Kimi Code）

- **审计包**：`DASH-PREP-AUDIT-001` v1.0
- **执行者**：Kimi Code（本会话，独立会话，与被审报告执行者隔离）
- **审计时间**：2026-10-12T20:5x (+08:00)，run-id `20261012-205820`
- **审计对象**：`docs/reference/handoffs/DASH-PREP-001/20261012-202043/` 下 `report.md`、`mapping.json`、`evidence.json`、`receipt.md`；冻结清单与任务包见 `DASH-PREP-AUDIT-001.inputs.json`
- **范围**：静态本地源码只读复核；不修代码、不改 SPEC/ADR/追踪、不验证运行

---

## 一、对象绑定与方法

1. **快照绑定**：对 `DASH-PREP-AUDIT-001.inputs.json` 所列 7 份文件独立计算 SHA-256（`sha256sum`，exit 0），全部与清单一致。审计对象绑定成功，观察期内无漂移（结束复查哈希复验一致）。
2. **冻结输入**：`DASH-PREP-001.inputs.json` 所列 11 项基线（含上级 `D:/Project/AGENTS.md`）当前哈希全部与清单一致（已复算，含 `open-decisions.md` 9D6C84C3…、`D:/Project/AGENTS.md` D968235E…）。
3. **工作树**：`git rev-parse --show-toplevel` = `D:/Project/中科安樵`；`git status --short -- . ../saas ../anqiao-console` 当前 20 条记录，与收据记录的“执行前状态”逐项一致（dash 与 saas 整体未跟踪、anqiao-console 有 12 改 6 新）。
4. **JSON 结构**：mapping 16 行、evidence 24 行（node 脚本校验）：ID 唯一、无重复域、无缺失引用、字段齐全、verification 取值合法、runtime 统一 `runtime-unverified`。3 条证据未被 mapping 引用（EVID-SAAS-ENTRY、EVID-SAAS-HTTP、EVID-SAAS-APP），其中仅 EVID-SAAS-APP 在报告中被引用，另两条报告也未引用。
5. **证据重放**：20 个唯一目标文件全部存在；当前 SHA-256 与 evidence.json 逐一相等；逐条读取行号区间，对照描述；对 console `index.js`（2420 行）、`db.js`（767 行）、`ltc.js`（5682 行）等按关键符号定位核验。

## 二、覆盖计数

| 对象 | 总数 | closed | open | probe_error |
| --- | --- | --- | --- | --- |
| mapping 行 | 16 | 12 | 4 | 0 |
| evidence 行 | 24 | 22 | 2 | 0 |
| report 主要断言 | 41 | 34 | 7 | 0 |

明细见 `reconciliation.json`；open 原因逐条见 `findings.json`。

## 三、关键发现（摘要）

### 高严重度

- **F-01（OPEN 对齐错误）**：报告 §五 OPEN 表与冻结 `open-decisions.md` v0.4 的 ID/名称/语义大面积错位：OPEN-01 被改写成“真实机构首发业务清单”（实际“两维度必备指标与护士台动作”）；OPEN-03 被改写成“公共数据源与真实设备可用性”（实际“实际后台与身份宿主归属”，身份宿主归属缺失）；OPEN-04 被改写成“护士台具体业务动作范围”（实际“演示/真实隔离实现”）；OPEN-05 被改写成“维度切换密码与鉴权方案”（实际“护士台岗位范围与大厅可公开投影”，密码机制是 OPEN-13）；OPEN-07 被改写成“演示空间数据来源与生成策略”（实际“指标语义与可靠性预算”）；OPEN-08 被改写成“旧大屏资产与组件复用度”（实际“技术栈与工程脚本”，且“旧大屏资产”在 OPEN 列表中不存在）；并整段跳过 OPEN-06/09/12/13。违反审计任务包“逐项对照 ID、名称、阻塞范围和关闭条件”的要求，且未识别“密码切换”对应 OPEN-13。
- **F-02（console 租户切换路由误报）**：报告 L58 与 mapping 第 2 行 publicEntry 写为 `POST /v1/auth/switch-tenant`；实际路由为 `POST /v1/auth/switch`（`anqiao-console/server/index.js:1772`），L561 的 `handleTenantSwitch` 只是函数定义。公共接口映射失真，直接影响 OPEN-02/03 依据。
- **F-03（console 会话撤权路由误报）**：mapping 第 16 行 publicEntry 写为 `POST /v1/org/users/{username}`；源码中不存在该路由。同租户列表为 `GET /v1/org/users`（index.js:1810，`user:manage`）；创建为 `POST /v1/admin/users`（L1982，仅 su）；修改/停用为 `PATCH|DELETE /v1/admin/users/{username}`（L2014-2050，仅 su；停用落库为 `saas_users.is_active=0`，db.js:391）。storagePath 写“accounts”亦不准（停用写的是 saas_users）。

### 中严重度

- **F-04（LTC 授权能力串错误）**：报告 L99 写 `authorize(ctx, 'work_order:action')`；实际工单动作授权为 `assertPerm(ctx, 'supervision:operate')`（`anqiao-console/server/ltc.js:4169`，`actionWorkOrder` L4168）；全库不存在 `work_order:action` 能力串，`work_order.action`（L4211）仅是审计事件串。
- **F-05（证据范围与 MySQL 断言不对应）**：`EVID-CONSOLE-DB-SCHEMAS` 引用 `db.js` L82-140，该区间只含 SQLite DDL（`payload TEXT`）；报告多处关于 MEDIUMTEXT、`device_registry` 的断言依据在实际 `db.js` L174-240（MySQL DDL）。事实本身成立（L179-240 确为 MEDIUMTEXT、`device_registry` assets/lifecycle_logs MEDIUMTEXT、仅 MySQL 分支建表），但引用范围不能支持这些断言；mapping 第 8/15 行“in MySQL/SQLite … MEDIUMTEXT”对 SQLite（TEXT, L88-91）不成立。
- **F-06（过度断言）**：报告 L61“持久化仅有 `saas_users` 和 `perm_groups` 落库”与 `db.js` 实际不符——还建并读写 `tenant_alerts`、`accounts`、`ltc_state`、`tenant_vitals`、`public_leads`（及 MySQL `device_registry`）。正确结论是“TENANT_CONFIGS 本身不落库”。
- **F-07（“静默回退”失准）**：报告 L217“静默回退到 seed”；实际回退路径存在（db.js:544、562）但**非静默**——均先 `console.error('[db] …failed, falling back to seed:')` 日志。

### 低严重度 / 流程

- **F-08**：公屏注入描述将 `X-Screen-Tenant` 说成注入触发的并列条件；实际该标头只用于在已放行 GET 中选出 suqian/anqiao 公屏身份（index.js:1513-1523、1525-1553），且在 L1762-1764 会作废错配会话；真正门控是 `isScreenPublicGet`（L1555-1571）。
- **F-09**：执行时间记录不一致——report.md 写至 20:28:40，receipt.md 写至 20:28:00，且 receipt.md 文件 mtime 20:27 早于其自述结束时间、report.md mtime 20:29；无法从文件系统独立确认所声称的模型与时间。
- **F-10**：3 条证据未被任何 mapping/报告引用（见 §一.4），证据冗余或应补引用。

## 四、经独立复核确认成立的重要事实（正面核验）

- 冻结输入 11 项哈希全部一致；`open-decisions.md` 仍为快照版本。
- `saas` 全部绑定 Node 22 `node:sqlite`（storage.js），无任何 MySQL 驱动/池/SQL 方言（服务器与 package.json 均无 mysql2 等引用）；只挂 `accountDispatcher`（/api/v1/account）与 `/api/v1/admission` 前缀（http.js L67-91），无租户级 HTTP CRUD；`tenants/facilities/floors` DDL 及字段与报告一致（schema.js L58-191）。
- 账号体系：`sessions`（secret_hash、auth_version、revoked_at）、`auth_version` 失配阻断（session-store.js:209）、`revokeSession`（L245）、写请求 CSRF（dispatcher L150-164）——报告“auth_version 强撤权”成立。
- 入住链路：`admission-http-routes.js` L26-297 路由表、`admission:read/reserve/checkin` + facilityId/objectId 授权链（dispatcher L148-175）、5 项部分唯一索引（admission schema L100-112）——成立。
- `care/alert/device-integration/vitals/work-order` 均仅空 `.gitkeep`；`residence-event-service.js` 有代码但无 HTTP 处置路由；`billing` 无 HTTP 口——成立。
- console：`GET /v1/tenants`（admin/su）、`POST /v1/admin/tenants`（su，沙箱/注册）；公屏白名单注入门控与下游拦截（`isScreenPublicGet`、`screenMayReadHardware` L944-948、硬件只读集合、LTC 403 gate L2383-2387、WS 需令牌 L1593-1606）；告警状态机 `triggered→handling→handled`（handle 必填 note、终态防重）——成立。
- `handleHardwareProxy` SIM 前缀短路（isSimDevice）与非 SIM 转发；`hw.js` 上游 `api.health-track.anqiaokj.com` 与 2.5.1/2.8.x 函数；`sim-telemetry.js` `seedOf(sn,date)`（fnv1a+mulberry32）与 MEDICAL_RANGES——成立。
- `device_registry` 仅 MySQL 建表、`id=1`、assets/lifecycle_logs MEDIUMTEXT、无 SQLite 建表与写入分支——成立。
- `shared-terminal-fsm.js` 仅被 `test-shared-terminal-fsm.mjs` 引用，未挂任何 HTTP 路由——成立。
- JWT 为 HMAC-SHA256 无状态令牌（8h TTL）；`verifyToken` 不以账号存在性拒令牌（删除用户后旧令牌到期前仍可验签）——“console 无主动撤权/受 TTL 限制”方向成立。
- 两端 `saas`/`anqiao-console` 服务器源码中均无“大厅维度切换密码”相关存储/校验/配置（关键词复查无命中）——报告“not-found”成立（对应 OPEN-13 确未闭环）。
- `anqiao-dashboard/package.json` 声明 vue 3.5.13 / echarts 5.6.0 / three 0.186.1——“纯前端 Vue3/ECharts/Three.js”成立。

## 五、证据限制

1. **运行未验证**：全部为静态源码/文档事实；`runtime-unverified` 适用；本报告不证明任何路由在 MySQL/SQLite/生产/现场可用或安全。
2. **可写范围遵守无法独立证明**：仅有收据自述与当前工作树；无执行前后文件快照/执行日志，按任务包第 37 行明确此限制。
3. **模型与时间自述**：收据/报告所声称的“Gemini 3.8 Flash (High)”“开始/结束时间”无法由本地文件独立确认（F-09），不自动采信。
4. 未读取 `.env*`、密钥、数据库文件、台账、个人数据；`store.json`/`ltc-store.json` 路径仅见引用，内容未读。
5. 本次复核期两个参考仓库工作树未变化，与收据记录一致；但无法排除执行期间存在瞬时外部编辑（无日志）。

## 六、签收建议

**整体建议：需要修订（不批准按现状作为下一轮 SPEC 的唯一事实依据）。**

- 触发条件：任务包规定“发现影响后台归属、授权、混源或 OPEN 对齐的事实错误时建议需要修订”——存在 OPEN 对齐整体错位（F-01）与两条公共接口路由事实错误（F-02、F-03）及授权能力串错误（F-04）。
- 静态哈希/文件存在性/绝大多数链路描述经独立复核成立，可作为修订后的“静态参考”基础；修订期间不影响其来源文件与哈希的准确性判定。
- 必审项无 probe_error，不构成“审计未完成”；真实运行未验证属本包边界，不据此拒绝，也不关闭 OPEN-02/03 的实际联调未决项。
- 追踪状态由架构负责人更新；本审计不自行修改报告、SPEC、ADR 或追踪。

## 七、需 Gemini/实现者补证清单（修订建议）

1. 按 `open-decisions.md` v0.4 重列 OPEN-01~09/12/13 的逐项映射（含 OPEN-06/09/12/13），删除“旧大屏资产与组件复用度”这一不存在的 OPEN 条目；密码机制挂 OPEN-13 而非 OPEN-05。
2. 更正 `POST /v1/auth/switch-tenant` → 实际 `POST /v1/auth/switch`（index.js:1772），并核对切换后的租户上下文语义。
3. 更正会话撤权端点：`DELETE /v1/admin/users/{username}`（su）、列表 `GET /v1/org/users`（user:manage）与创建 `POST /v1/admin/users`；说明 `saas_users.is_active=0` 落库与 JWT 在 8h 内不清除的撤权边界。
4. 更正 LTC 工单授权为 `supervision:operate`（ltc.js:4169），说明 `work_order.action` 为审计事件串。
5. 为 MEDIUMTEXT/device_registry 断言补充 `db.js` L174-240（MySQL DDL）行号与哈希；明确 SQLite 变体为 TEXT；修正“in MySQL/SQLite … MEDIUMTEXT”表述。
6. 修正“持久化仅有 saas_users 和 perm_groups”的表述；说明其它表的持久化职责。
7. 修正“静默回退”为“日志化回退”（db.js:544/562 有 console.error）。
8. 修正公屏注入描述中 `X-Screen-Tenant` 的作用（只选身份口味，不作注入门控；错配标头会作废会话）。
9. 说明 EVID-SAAS-ENTRY/EVID-SAAS-HTTP 未被引用的原因或补引用；统一收据与报告的结束时间并注明观察边界。
10. 若需落地“loadAllTenantAlerts 回退行为/运行可观测性”结论，需运行态验证（超出本包，另行授权）。

## 八、产物绝对路径

- 本审计输出目录：`D:/Project/中科安樵/dash/docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/`
  - `audit-report.md`（本文件）
  - `reconciliation.json`
  - `findings.json`
  - `audit-evidence.json`
- 被审对象：`D:/Project/中科安樵/dash/docs/reference/handoffs/DASH-PREP-001/20261012-202043/`（report/mapping/evidence/receipt，未改动）