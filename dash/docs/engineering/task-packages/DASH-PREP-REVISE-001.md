# DASH-PREP-REVISE-001：按 Kimi 发现修订准备报告

版本：v1.0。日期：2026-10-12。执行者：Antigravity 中的 Gemini 3.8 Flash。状态：ready-to-send，尚未确认接收。类型：报告修订，不属于业务实现。

## 输入与范围

工作目录：`D:/Project/中科安樵/dash`。先读适用 AGENTS.md 及原准备包 `docs/engineering/task-packages/DASH-PREP-001.md`。本包沿用其产品、数据、只读源码边界和冻结业务基线；假设此次只纠正静态映射与证据，实际运行仍未验证。

原交付：`docs/reference/handoffs/DASH-PREP-001/20261012-202043/` 四份文件。独立审计：`docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/` 四份文件。必读审计的 audit-report.md、findings.json、reconciliation.json、audit-evidence.json；它们提供待核实发现，不代替你回查源码。精确输入与哈希见 `DASH-PREP-REVISE-001.inputs.json`。

架构接收结论见 [接收记录](../reviews/DASH-PREP-001-audit-disposition.md)：原报告需要修订。Kimi 审计文件的汇总与证据元数据另交 Kimi 补正，不由 Gemini 修改。业务 SPEC、OPEN 状态、原产物与冻结清单保持原样。

唯一可写范围：新建 `D:/Project/中科安樵/dash/docs/reference/handoffs/DASH-PREP-001/<new-run-id>/`。目录须与原交付不同。你不是唯一工作者，保留他人修改；仅只读 saas、anqiao-console 及其适用指示。不得读取凭据、数据库、台账或个人数据，不运行服务、不访问生产、不写业务代码、不提交或部署。

## 修订清单

逐项回查源码和冻结文档后，修订 report、mapping、evidence、receipt 的所有相关表述，避免仅改单处：

| 发现 | 修订要求与可核对结果 |
| --- | --- |
| F-01 高 | 按冻结 open-decisions.md 精确对齐 OPEN-01~09/12/13 的原 ID、名称、阻塞与输入；区分本轮有依据/未覆盖。专用密码管理归 OPEN-13。OPEN-10/11 的关闭状态保持原样；源码现状不能据此关闭任何 OPEN |
| F-02 高 | 独立核对租户切换的 HTTP 方法、真实挂载路径、处理函数和上下文效果；同步纠正报告、映射与入口证据。Kimi 指向 index.js:1772 的 `/v1/auth/switch`，以你读取时的源码为准 |
| F-03 高 | 分开列表、创建、修改、停用用户的端点、权限与持久化目标；单独说明 JWT 校验和即时撤权边界。核查 Kimi 指向的 admin/users 分支与 saas_users，不将停用数据库账号自动称为旧令牌已撤销 |
| F-04 中 | 核对 LTC 工单实际动作授权；区分 `supervision:operate` 权限与 `work_order.action` 审计事件。补 ltc.js 完整哈希与确切行号，不混用能力串与事件名 |
| F-05 中 | 分别记录 MySQL/SQLite DDL、TEXT/MEDIUMTEXT、device_registry 分支；为各断言补正确行号与证据 ID，不能用 SQLite DDL 区间证明 MySQL 结构 |
| F-06 中 | 核对 TENANT_CONFIGS 的存储与其他持久表职责，删除“仅有两个表持久化”的过度概括 |
| F-07 中 | 核对回退发生条件、日志与返回来源；如有 console.error，准确记录有日志。日志存在不能证明真实/演示隔离或允许真实失败时回退模拟值；运行可观测性仍为未验证 |
| F-08 低 | 分开公屏放行门控、X-Screen-Tenant 身份选择与错配会话处理；同步修订报告/证据措辞 |
| F-09 低 | 保留旧时间自述的差异；有原执行日志才纠正历史时间，否则写历史实际结束时间未知。记录本次真实修订时间和模型来源，不选一个旧时间冒充事实，不用 mtime 证明执行时间或模型 |
| F-10 低 | 为未引用证据补必要引用或说明留档用途。区分未被 mapping 引用与未被 mapping/报告任何一处引用；不机械重复“3 条全部未引用” |

此外检查全文范围性断言：本地未找到不能推出生产不存在；JSON 存储形态本身不能推出事务/审计能力必然不存在；建议不变成冻结需求。所有修订仍标注 runtime-unverified。

## 执行与交回

1. 核对原冻结输入、修订包清单及源码读取时哈希，记录工作树、模型和假设。文件漂移时明确影响和是否能重建原版本，停止依赖它的结论；不重写输入清单解除漂移。
2. 用原包已给的只读命令定位文件，对 F-01~10 逐项重新读取必要源码/文档。记录准确路径、行号、完整 SHA-256 和观察时间；搜索未命中与命令准备错误分开。不复制审计建议充当独立核查。
3. 在新目录输出 `report.md`、`mapping.json`、`evidence.json`、`receipt.md`，另提供 `revision-response.json`。后者每项含 findingId、responseStatus（addressed/awaiting-evidence/disputed）、变更说明、原位置、新位置、新 evidenceIds 与限制；disputed 须附源码反证。实现者不给 closed 或独立签收结论。
4. `receipt.md` 明确 supersedesRunId=20261012-202043、包版本、实际执行模型、模型来源、开始/结束观察时间、输入哈希、前后工作树和新文件清单。补结束输入核对；与 report 的本次时间记录一致。
5. 检查 JSON 可解析、唯一编号、引用完整、行号有效、64 位 SHA-256 格式和 10 项响应齐全；交回绝对目录、文件清单、未解决项与证据。结束后等待 Kimi 对新版本复审，不接着实施业务或自签收。

缺少历史日志不要求伪造补证：如实说明限制并纠正报告口径。发现需要业务裁定、运行验证、写范围外文件或模型不可用时交回架构方；继续其他不依赖的静态核查。后续包不因本轮报告修订完成而自动解锁。
