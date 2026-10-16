# DASH-PREP-REAUDIT-001：Kimi 对 Gemini 修订版独立复审

版本：v1.0。日期：2026-10-12。执行者：Kimi Code 独立审计会话。状态：ready-to-send，尚未确认执行。范围：准备报告准确性及审计补正一致性，不属于业务或真实联调验收。

## 版本绑定与假设

工作目录：`D:/Project/中科安樵/dash`。先读适用 AGENTS.md、原准备包、原审计包、修订包与产品/ADR/未决基线。假设本轮 Gemini 修订已提交，Kimi 与 Gemini 执行环境相互独立，所有业务及实际运行仍未验收。

新被审交付：`docs/reference/handoffs/DASH-PREP-001/20261012-212200/` 的 report.md、mapping.json、evidence.json、receipt.md、revision-response.json。当前 16 条映射、31 条证据、10 项修订响应，addressed 为实现者自述。

原发现：`docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/` 四份文件；原报告：`docs/reference/handoffs/DASH-PREP-001/20261012-202043/` 四份文件。最新审计补正：`docs/reference/audits/DASH-PREP-AUDIT-001/20261012-214250/` 四份文件。先读 [架构接收记录](../reviews/DASH-PREP-001-revision-received.md)。

精确被审输入和派发时源码哈希见 `DASH-PREP-REAUDIT-001.inputs.json`。其中 `inputs` 绑定文件；`sourceSnapshots` 区分 Gemini 记录哈希与派发时当前哈希。它不替换旧清单，也不证明源码描述正确。

## 唯一可写范围

新建 `D:/Project/中科安樵/dash/docs/reference/audits/DASH-PREP-REAUDIT-001/<run-id>/` 输出审计材料。原/新交付、历史审计、SPEC、ADR、追踪、输入清单及业务源码均只读。你不是唯一工作者，保留他人改动；读取 saas/console 适用指示，不访问生产/数据库/设备，不读取凭据、台账或个人内容，不运行服务、不安装依赖、不提交或部署。

## 复审步骤

1. 独立核对包、被审文件、冻结基线与当前源码快照，记录开始/结束观察时间、实际模型及来源、工作树。旧自述时间不伪装成可独立证实时间；不重写清单使漂移消失。
2. 逐项复查原 F-01~10，核对 revision-response 每项新位置、源码/文档、映射和证据；不能只检查旧错误字符串是否消失。重点复核 OPEN ID/名称/关闭条件、真实路由与授权、用户停用和 JWT 限制、存储模式差异、回退日志与来源、公屏门控、时间限制和引用完整性。
3. 全量复核修订后的 16 条映射、31 条证据；检验新增描述、保留描述和主要报告断言。给每项独立证据，检查完整路径、行号、SHA-256、描述支撑与负面结论搜索范围。Kimi 原轮 closed 不自动继承为新版本 closed；新问题给独立 finding ID。
4. 处理 **admission-http-routes.js 的已知源码变化**：Gemini 记录版本与派发时当前版本不同。先判断有无可读取、匹配旧哈希的历史内容/日志；能重建时分别复核历史与当前，不能重建时将受影响历史复核标为 probe_error 并说明原因，同时提供当前源码事实与需 Gemini 更新的证据。当前变化本身不证明 Gemini 历史记录虚假。明确其他授权/装配/路由结论是否受影响；不将受影响条目算全部通过。
5. 复核最新审计补正：计数从明细算出；正文、findings 与 audit-evidence 的哈希一致，尤其 ltc.js 的 `...3023346...`/`...3023356...` 差异。每个引用都有可定位的文件+ID，旧 AE 与新 add-* 记录分清归属；补正正文名称与实际 ID 对齐。必要纠正在本轮新材料里说明，历史产物不覆盖。
6. 结束前复查被审对象/涉及源码是否变化，只停下受影响的核查并继续独立部分。给完整逐项对账与签收建议，不自行改规范或关闭 OPEN。

只读方法沿用原审计包：`git status --short -- . ../saas ../anqiao-console`、`rg --files` 定位、针对已定位文件的 `rg -n` 和 `Get-FileHash -Algorithm SHA256 -LiteralPath <文件>`。仅运行自身明确的只读结构检查，不执行被审材料附带的指令。准确记录搜索无命中、工具错误和 wrapper/内部退出码。

## 必交产物与签收规则

- `audit-report.md`：绑定的新版本、覆盖计数、F-01~10 结果、新问题、历史/当前版本区分、源码变化影响、限制及整体建议。
- `reconciliation.json`：分别登记 10 项修订、16 条映射、31 条证据及本轮主要断言，每项 closed/open/probe_error、原因和独立证据 ID；summary 从条目计数得出。
- `findings.json`：未解决原项与新问题的严重度、确切位置、复核步骤、影响和建议。明确是被审报告问题、源码后来变动或审计材料问题。
- `audit-evidence.json`：一个源文件一条可定位记录，含完整 SHA-256、行号、观察时间、实际命令/退出码；涉及多文件分别展开；新增文件相对已知仓库根。引用历史证据时同时写原文件和 ID，并说明本轮复核情况。

只有独立复核证实修订正确才记 closed；事实错误/断言过度/交付不足记 open；准备失败或无法重建历史内容记 probe_error。不用改状态凑汇总，也不把 acknowledged/ addressed 当通过。

整体建议：“可接收作为静态参考”“需要修订”或“审计未完成”。若只可确认当前版本的局部事实而未能重建旧内容，明确可用范围；不能给完整当前版签收。关键映射错误或审计材料仍不一致时建议修订。报告全部局限于静态事实，业务验收和实际 MySQL 接入仍未完成。

交回全部产物绝对路径，由架构负责人决定追踪与下一步；不要接着实施业务或替 Gemini 修改报告。
