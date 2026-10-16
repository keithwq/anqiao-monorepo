# DASH-PREP-AUDIT-ADDENDUM-001：Kimi 审计材料补正

版本：v1.0。日期：2026-10-12。执行者：Kimi Code 原审计会话或另一独立 Kimi 会话。状态：ready-to-send。当前没有 Gemini 新版本，范围先限原审计材料补正。

工作目录：`D:/Project/中科安樵/dash`。先读适用 AGENTS.md、原审计包 `DASH-PREP-AUDIT-001.md`、原审计输入清单和 [架构接收记录](../reviews/DASH-PREP-001-audit-disposition.md)。假设原四份审计产物保持原样，本轮只补齐可回查元数据，不把原报告升级成已签收。

对象：`docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/` 四份文件，以及原被审 Gemini 目录 `docs/reference/handoffs/DASH-PREP-001/20261012-202043/`。精确哈希见 `DASH-PREP-AUDIT-ADDENDUM-001.inputs.json`。

唯一可写范围：新建 `D:/Project/中科安樵/dash/docs/reference/audits/DASH-PREP-AUDIT-001/<new-run-id>/`，保留原审计、被审交付、SPEC、ADR、追踪与所有源码。你不是唯一工作者，不覆盖其他改动。不接入生产/数据库，不读取密钥、台账或个人数据，不提交或部署。

补正事项：

1. 从 reconciliation 的实际条目重算覆盖。架构接收检查得到 reportAssertions 的 41 条为 34 closed/7 open/0 probe_error，与 audit-report 表一致；coverage 写 35/6。核对差异并提供一致的新汇总，保持逐条 ID 可追踪，不用改状态凑数。
2. AE-01 的 file 指向 `DASH-PREP-AUDIT-001.inputs.json`，sha256 却是 `DASH-PREP-001.inputs.json` 的哈希。重新读取这两份文件，分别记录完整哈希、精确路径与真实执行命令；复核其他记录是否也有对象错配。
3. 为支持关键断言的独立源码证据补结构化 repository/path/startLine/endLine/full SHA-256/observedAt。尤其 AE-18 的 ltc.js 原先声明没有全文件哈希，重新读取并记录；多文件、简写哈希、概述式命令不可冒充单文件完整证据。
4. 原日志不在时，不将省略号、花括号示例或“Read+grep”重写成历史实际执行记录。可以重新执行允许的只读核查并记录本轮准确命令和退出码；未命中与工具失败分别表示，wrapper 退出码与内部搜索退出码区分。记录本次实际观察时间，原 `20:5x` 不能当精确时间。
5. 纠正未引用证据数量表述：三条不被 mapping 引用，其中 APP 在 report 被引用；ENTRY/HTTP 两条在两处均无引用。核实后以新补正报告说明，不直接改被审材料。

在新目录输出 `addendum.md`、一致的 `reconciliation.json`、`audit-evidence.json`，必要时提供 findings.json 的新版本；写 supersedesAuditRunId=20261012-205820，列逐项修订与仍有的证据限制。结束核对原对象未变，交回绝对路径。

补正不会关闭 Gemini 的 F-01~10。Gemini 新版本交回后另绑定新目录/哈希并执行复审，逐项核对修订响应且复核保留项；不根据实现者的 addressed 自述记 closed。签收建议仍针对准备报告准确性，业务与实际 MySQL 联调保持未验收。
