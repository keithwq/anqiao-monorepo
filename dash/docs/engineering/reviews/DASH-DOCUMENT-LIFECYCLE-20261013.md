# dash 文档推进与落盘约束核查

日期：2026-10-13。责任方：当前架构 agent。性质：架构文档核查，不是独立业务审计，不替代 FEED 行为验收。来源：用户怀疑整个 SPEC 存在不落盘问题，要求以文档推进。

## 范围与方法

检查当前 dash 的 6 份 SPEC、8 份任务包、交接协议、任务索引、进度说明、未决事项、AGENTS/README、5 份架构接收/裁决记录与 progress.json；对照当前报告/审计目录和 package.json。历史证据、冻结任务输入和源码快照不改写；未运行业务测试或独立复现，不检查其他项目的完整 SPEC。核查针对落盘要求及文档状态一致性，不宣称完整业务规范质量已获审计。

## 已证实的结果

不能认定“整个 SPEC 都没有落盘要求”：8 个任务包均给出新输出目录、报告或文件清单及执行/交回要求。前三个独立审计/补正任务包明确列文件；相应审计目录已有产物。两个大厅实施包也明确报告、日志、图片及版本资料，当前两个实施目录均有报告。任务是否执行仍须逐项核对，文件存在不证明真实性。

| 任务包 | 输出契约 | 当前资料对应 |
| --- | --- | --- |
| DASH-PREP-001 | 新 handoffs 目录，report/mapping/evidence/receipt 四文件及完成检查 | 20261012-202043 已有上述文件 |
| DASH-PREP-AUDIT-001 | 新 audits 目录，audit-report/reconciliation/findings/audit-evidence 四文件及签收规则 | 20261012-205820 已有上述文件 |
| DASH-PREP-REVISE-001 | 新 handoffs 目录，上述实施四文件加 revision-response，10 项响应与引用检查 | 20261012-212200 已有上述文件 |
| DASH-PREP-AUDIT-ADDENDUM-001 | 新 audits 目录，addendum/reconciliation/audit-evidence，必要时新 findings | 20261012-214250 已有补正产物 |
| DASH-PREP-REAUDIT-001 | 新 audits 目录，audit-report/reconciliation/findings/audit-evidence | 20261012-225603 已有上述文件 |
| DASH-PREP-CLOSEOUT-001 | 新 handoffs 目录，更新实施文件并加 closeout-response/change-list | 已被最终裁决取消后续执行，不将没有新目录判为漏交 |
| DASH-HALL-OVERVIEW-001 | 新 handoffs 目录，report、检查日志、截图及逐项对账 | 20261012-233925 有实施报告；另有 20261013-000000 审计报告，但原始独立证据有限 |
| DASH-HALL-FEED-001 | 新 handoffs 目录，report、manifest/快照、HTTP/浏览器原始证据及日志 | 20261013-085600 有实施报告及资料；本次检查范围内无对应独立审计报告 |

PREP 的审计/补正属于静态准备范围，不证明行为独立验收；draft 业务规格本来尚未成为执行任务，不能把缺少实现报告判为“不落盘”。

## 发现的文档闭环缺口

### DOC-01：架构接收与聊天派发缺少统一的落盘完成条件

现有交接协议规定架构方负责规范、任务包、追踪及裁决；实际也有 5 份接收/裁决文件。但上一轮新 delivery-evidence 契约的任务类型表仅列实施、独立审计、追踪查询，没有明确架构接收/派发/规范变更的必交文件及结束条件。本对话最初的“补交已有结果”只存在聊天中，没有绑定原始审计任务或可定位报告。该事实不能证明 GLM 最初收到什么任务，但表明聊天可以脱离可复查任务链推进。

影响：实现方有报告要求，架构方关键判断与交接却仍可能仅靠对话表达。应补齐架构侧接收记录、派发记录和规范变化说明；日常咨询无需每句生成文件，凡决定执行范围、证据状态、签收或下一包的结论必须落盘并引用原任务与已查证产物。

### DOC-02：当前状态多处重复且已不一致

- task-packages.md 第 5/19 行仍写 FEED 待用户发送，第 111 行保留“当前唯一派发”；progress.json 已将 FEED 四项登记 implemented，实施目录有交付报告。
- agent-handoff.md 第 24 行仍写“当前仍在 S1 详细规范阶段”；progress.json.currentStage 为 S2。
- AGENTS.md 第 24 行仍称尚无业务 lint/test/build；progress-overview.md 末段仍称没有业务门禁脚本；open-decisions.md 的 OPEN-08 仍称 dash 尚无工程。package.json 已有 dev/dev:api/lint/test/build/preview。

以上是当前入口/追踪的冲突，不据此改写历史冻结任务的当时状态或擅自关闭 OPEN-08 的剩余商业工程依赖。业务 SPEC 中 frozen/planned 标记与实施追踪也须明确是冻结时基线还是实时状态，不能让读者自行猜测。

影响：即使文件都存在，后续 agent 仍会读到相互冲突的启动与完成条件。应规定动态状态唯一来源，并让入口只链接当前追踪/裁决；历史任务标记保留其时间与版本，不冒作当前状态。

### DOC-03：原始审计证据的落盘完整性并未统一

OVERVIEW 的架构接收记录明确：独立审计仅留 audit-report.md/findings.json，未附独立命令/浏览器脚本与原始运行日志，审计者未目视截图；因此保持 implemented，没有升级 independently-accepted。FEED 当前未找到独立审计报告，用户转交的 GLM 回复自述仅核对追踪。

影响：报告落盘不等于审计证据完整。既有 OVERVIEW 限制应继续保留，不自动重开整包；后续审计须明确原始输出、输入绑定、逐项结论及写入失败的处理。

### DOC-04：上一轮工具门槛只覆盖验收升级，没有覆盖完整文档生命周期

progress.mjs 在 independently-accepted/production-ready 时检查新 auditRecord、逐项记录和 acceptanceDecision。它不检查聊天派发是否绑定任务文件，不判定 task-packages.md 的文字与实际状态是否冲突，也不证明每个实施包全部必交文件齐全或架构接收记录已生成。14 项回归测试验证的是已实现的验收门槛，不能扩展为“整个文档链已受工具保护”。

影响：缺少完整生命周期检查，阶段升级前的过程仍可能脱离文档。应先定义派发→执行→落盘→接收→裁决各节点的最小产物与事实来源，再按可客观验证的条件补工具，避免堆砌无实际约束的报告和状态。

## 架构结论与本次交回

结论：现有 SPEC/任务包已有落盘约束，但文档推进机制存在架构侧记录缺口、动态状态漂移与门槛覆盖不足。用户怀疑存在系统性风险有实际依据；“所有任务都没有落盘要求”不符合现有文件。

本次产物是此核查记录，实际问题及证据已落盘。当前 FEED 四项仍 implemented，accepted=0；不新增审计执行声明、不派发下一包、不改历史报告或冻结输入。不把上一轮规则补强/门槛测试当作上述缺口已经全部修复。
