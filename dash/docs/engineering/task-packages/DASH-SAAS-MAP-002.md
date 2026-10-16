# DASH-SAAS-MAP-002：saas 账单与退住只读映射

版本：DASH-SAAS-MAP-2026-10-14-v2.0。日期：2026-10-14。任务类型：只读契约映射（不是业务实现，不是真实联调，不是生产签收）。执行者：用户派发时选择的执行会话（不固定品牌/型号；报告/回执注明实际执行模型，中途不换、不可用即报告阻塞）。

本包只核对 saas 已装配的账单汇总与退住财务状态，能否给 dash 大厅使用。结论只作为后续 SPEC 的输入。不关闭 OPEN-02/03/04，不授权改 dash 或 saas 运行代码。

## 任务目标

在本地内存库上独立调用下列只读接口，并写出带反例的映射记录：

| 候选 | saas 只读来源 | 本包必须核对的点 |
| --- | --- | --- |
| 机构账期汇总 | `GET /api/v1/billing/summary?facilityId=&period=` | 顶层是否为金额：`totalReceivableMinor`、`totalReceivedMinor`、`totalOutstandingMinor`、`totalRefundedMinor`、`netReceivedMinor`、押金三项、`depositRefundableLabel` |
| 账单明细 | 同响应 `records[]` | 是否含 `billId`、`admissionId`、`profileId`、`paymentRefs` 与逐单金额 |
| 单笔退住财务 | `GET /api/v1/discharge/admissions/{admissionId}/financial-status?facilityId=` | 是否含 `admissionId`、`operatorId`、`notes` 与 `financialStatus` 金额 |
| 月退住计数 | 上述两个接口 | 是否存在「本月退住人数、不含姓名与金额」的聚合；没有则记为不存在，不得自行计数后当成已有投影 |
| 大厅投影 | [institution-boards.md](../../spec/institution-boards.md) 禁止字段表 | 财务金额、收费明细、欠款、个人标识默认不可进入大厅响应 |
| 未授权 | 两个 GET 都不带 `anqiao_session` | 拒绝，且响应体无金额、无档案标识 |
| 错误信封 | 401/403/404/400 | 只记录与 dash [error-protocol.md](../../spec/error-protocol.md) 的差异，不统一错误码 |
| 空间隔离 | 两个成功响应 | 是否出现 `isDemo` 或 `space`；没有则记录「租户隔离不等于真实/演示隔离」 |

已知口径（复核，不得改写成另一套规则）：

- 大厅允许「新入住数、退住数、当前总入住」这类不含姓名的机构计数。账单汇总和退住财务状态给出的是金额与个案，不是这个计数。
- `records[]` 含档案标识和逐单金额，整包不可作大厅响应。
- `depositRefundableMinor = null` 且标签为「待结算」只记录，不在本包实现展示。
- 月退住人数若接口没有直接给出，不得用退住明细自行加总后声称 saas 已提供大厅投影。

## 明确不做

- 不连接 `1.94.51.126`，不读生产 MySQL，不使用生产凭据，不启动对外服务。
- 不调用账单或退住的 POST / PATCH / DELETE。只使用上面两个 GET。
- 不把响应接到 `server/hall-api.mjs`，不改 dash 前端，不改 `space=real`。
- 不探测 vitals、device-integration、care、alert。
- 不关闭 OPEN，不修改 SPEC、ADR、progress.json 或签收状态。
- 不把本地内存库探针写成真实联调。

## 冻结输入

派发时内容哈希见同级 [DASH-SAAS-MAP-002.inputs.json](DASH-SAAS-MAP-002.inputs.json)。saas 工作树相对 `bb22b6b` 有未提交改动，以文件 SHA-256 为准。

必读：

- dash：institution-boards.md 大厅禁止/允许字段、error-protocol.md、data-isolation-model.md、backend-integration-contract.md（draft，只作对照）、open-decisions.md
- saas：`server/app.js` 的 `/api/v1/billing` 与 `/api/v1/discharge` 装配、`billing-http-routes.js` 的 `GET /summary`、`summary-service.js` 的返回体、`discharge-http-routes.js` 的 `GET /admissions/{admissionId}/financial-status`、`query-service.js` 的返回体、`docs/reference/domain-coverage.md`

## 允许编辑范围

**只允许新建** `docs/reference/handoffs/DASH-SAAS-MAP-002/<run-id>/` 及其子文件。

禁止修改 dash 该目录以外的文件、saas 任何已有文件，以及其他仓库。不得提交，不得改 schema 或路由。

本地 saas 进程只允许 `127.0.0.1`、内存库或随进程退出删除的临时 sqlite。结束时关闭进程。

## 执行要求

1. 读 dash 与 saas 适用 AGENTS.md。用 SHA-256 核对 inputs.json。声明实际执行模型。冻结文件哈希不一致则停止并报告阻塞。
2. 用 `createApplication` 内存库或 saas 仓库内已有测试夹具启动。不新造计费或退住规则。探针脚本只放证据目录。
3. 至少四组只读探针，保存原始状态、脱敏响应和退出码：
   - A：有已确认账单的账期。记录顶层金额与 `records[]` 字段；断言明细含档案标识或金额。
   - B：一笔已退住记录的 financial-status。记录金额、`admissionId`、`operatorId`、`notes`。
   - C：无会话调用两个 GET。断言拒绝且无金额。
   - D：在 A/B 响应里检索 `isDemo`、`space`、姓名、床号。0 命中也写「0 命中」。
4. 单独用一节回答：现有响应能否只保留「本月退住人数」。若不能，映射行写 `not-equivalent`，不得补一个计数接口。
5. 命令、时间戳、结论行写入日志。准备失败标 `probe_error`，不写成通过。

## 必交产物

`docs/reference/handoffs/DASH-SAAS-MAP-002/<run-id>/`：

| 文件 | 内容 |
| --- | --- |
| report.md | 包版本、执行模型、哈希核对、四组结论、投影结论、未验证项 |
| mapping.json | 八行：账期汇总、账单明细、退住财务、月退住计数、大厅投影、未授权、错误信封、空间隔离 |
| evidence/probes.log | 命令、时间戳、HTTP 状态、结论行 |
| evidence/A.json evidence/B.json evidence/C.json evidence/D.json | 脱敏原始响应，无 Cookie 或密钥 |
| inputs.json | 执行时复算的 SHA-256 |
| receipt.md | 写入范围；声明「映射已记录」，不得写 implemented 或 accepted |

## 完成条件

四组探针有原始响应，mapping.json 八行都指向证据。无法启动时相关行标 `probe_error`。

交回：报告绝对路径、八行结论、仍不能作大厅投影的原因。不派实现包，不改 OPEN。

## 派发语句

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-SAAS-MAP-002.md。
先读 dash 与 saas 的适用 AGENTS.md，以 SHA-256 核对同级 DASH-SAAS-MAP-002.inputs.json。
只做账单汇总与退住财务状态的只读映射：本地 127.0.0.1、内存库、四组 GET 探针。
只新建 dash/docs/reference/handoffs/DASH-SAAS-MAP-002/<run-id>/。
不改 dash 或 saas 已有文件，不调用写接口，不连生产，不接真实源，不关闭 OPEN。
交回报告绝对路径、八行映射结论、probe_error。声明映射已记录，不声明 implemented。
执行模型由用户本轮指定；报告注明实际模型；不可用即阻塞，中途不换。
```
