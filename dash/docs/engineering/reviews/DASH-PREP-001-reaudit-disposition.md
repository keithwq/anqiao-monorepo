# 准备报告复审接收与收尾决定

日期：2026-10-12。负责人：当前架构 agent。假设：此处依据 Kimi 20261012-225603 的独立结论维护追踪；本轮自身只做交接对象、计数和哈希核对，不替代源码独立审计。

## 接收范围

独立复审目录：`docs/reference/audits/DASH-PREP-REAUDIT-001/20261012-225603/`。对象为 Gemini 修订 20261012-212200 和 Kimi 补正 20261012-214250。

| 对象 | 总数 | closed | open | probe_error |
| --- | --- | --- | --- | --- |
| 原 F-01~10 修订响应 | 10 | 10 | 0 | 0 |
| 映射 | 16 | 16 | 0 | 0 |
| 证据 | 31 | 30 | 0 | 1 |
| 主要报告断言 | 41 | 41 | 0 | 0 |

本轮从 reconciliation 明细重算，与 summary 和 audit-report 一致。按 Kimi 的建议，已复核事实可作为有限静态参考，原 F-01~10 记为独立复核 closed；准备交付尚未完整签收。源码描述经静态复核不能证明运行安全、真实 MySQL 接入或商业交付。

## 剩余问题处理

| 问题 | 架构处理 | 当前状态 |
| --- | --- | --- |
| RA-01 当前入住路由与历史证据不一致 | Gemini 在新版本补充当前路由证据；保留旧记录及历史不可重建限制；Kimi 定向确认更新后的证据 | 待收尾；原历史 probe_error 保留 |
| RA-02 补正正文 ltc.js 哈希笔误 | 本记录采用实际 JSON/本轮复审值：CEAC843222C3BCB17325F87D3023356D278D56EBE5C01F9C98572767C6367B87；旧正文的 ...3023346D... 不作为哈希依据 | 已在追踪层纠正口径，历史文件不改 |
| RA-03 补正正文 ADD-* 与实际 ID 不对应 | 后续统一使用确切文件+实际记录 ID，见下表；正文概述名不作证据 ID | 已在追踪层纠正引用口径，历史文件不改 |
| RA-04 用户管理守卫仅写“su” | Gemini 补明 `canAllocateUsers` 及 role/unified_role 条件；按 Kimi 结论保留原权限宿主事实，不变更业务授权 | 待收尾 |

补正 JSON 的实际 ID 均位于 `docs/reference/audits/DASH-PREP-AUDIT-001/20261012-214250/audit-evidence.json`：计数=r0；两清单哈希=add-01；saas 源码哈希=add-02；console/ltc.js 哈希=add-03；console 路由锚点=add-04；DB 模式与 DDL=add-db；入住路由变化=add-route；无 MySQL 检索=add-no-mysql；切换密码检索=add-dim；结束核对=endrec。旧 AE 引用须同时写旧审计 20261012-205820 的 audit-evidence.json，不能当成新 add-* 文件内部 ID。

本轮复审中当前入住路由的规范引用为 audit-evidence.json 的 sourceFiles **RE-09** 和 anchorRecords **RE-A8**；reconciliation 的该条 probe_error 引用 RE-01，实际 RE-01 是 saas/server/index.js。后续按文件路径+RE-09/RE-A8 引用，不依该错配 ID 推断证据。当前守卫引用 RE-A3；ltc 哈希一致性引用 RE-A11。这些是追踪纠正，不覆盖 Kimi 原材料。

历史版本与当前文件的哈希不同可确认，但仅凭 mtime 无法独立证明修改人或完整修改时序；不采信“第三方改动”作为已证实责任归属。Gemini 的模型与历史时间仍为受控自述，不要求伪造日志消除限制。

## 下一步与状态边界

发 [DASH-PREP-CLOSEOUT-001](../task-packages/DASH-PREP-CLOSEOUT-001.md) 给 Gemini，仅收尾 RA-01/04。交回新版本后让 Kimi 定向检查变更与对应引用；除非出现新语义差异、漂移或未知改动，不重跑已闭合的全部映射。

架构方可用 Kimi 已复核且版本明确的静态事实继续 SPEC 提案；业务范围、服务/身份宿主、数据隔离、指标与密码参数仍按原 OPEN 条件冻结。本轮不关闭 OPEN，不改变业务 acceptanceStates、S1 阶段或 scopeFrozen。

原报告、修订、补正、复审均保留。新包已生成，尚未代用户发送。
