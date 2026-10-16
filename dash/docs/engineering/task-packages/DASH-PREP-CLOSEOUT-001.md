# DASH-PREP-CLOSEOUT-001：准备报告有限收尾

版本：v1.0。日期：2026-10-12。执行者：Antigravity 中的 Gemini 3.8 Flash。状态：ready-to-send。范围：RA-01/04 的证据与措辞收尾，不写业务代码、不重新定义业务规则。

工作目录：`D:/Project/中科安樵/dash`。先读适用 AGENTS.md、原准备及修订包、[复审接收决定](../reviews/DASH-PREP-001-reaudit-disposition.md)、Kimi 复审目录 `docs/reference/audits/DASH-PREP-REAUDIT-001/20261012-225603/` 四份文件。被更新版本为 `docs/reference/handoffs/DASH-PREP-001/20261012-212200/` 五份文件。输入哈希与两份涉及源码的当前快照见 `DASH-PREP-CLOSEOUT-001.inputs.json`。

假设：原 F-01~10 已获独立 closed，本轮只补一条当前证据与一个守卫说明。历史记录不能重建的限制保留，全部运行状态仍为 runtime-unverified。

唯一可写范围：新建 `D:/Project/中科安樵/dash/docs/reference/handoffs/DASH-PREP-001/<new-run-id>/`。保留所有历史产物与他人修改；旧项目、业务源码、SPEC、ADR、OPEN、追踪、审计材料和输入清单全部只读。不得读取凭据/数据库/真实台账/个人数据，不启动服务、不访问生产、不提交或部署。

## 两项收尾

1. **RA-01**：重新读取 `saas/server/modules/admission-checkin/internal/admission-http-routes.js`，生成完整当前 SHA-256、有效行号、实际观察时间、结构说明与准确只读命令。引用装配与授权上下游；确认新版本描述是否仍成立，不直接抄 Kimi 的行号。本轮派发时 hash=84BD18506C24BC9249BF1F46F631085A81035E7186DFF97E796C914F6C4F66EA。再次变化时报告受影响范围并暂停该条，不把旧 hash 改成任意新值以凑匹配。原历史 2B705024 记录留在旧目录；新版本注明继承与变化范围，不伪造历史内容。
2. **RA-04**：重新读取 `anqiao-console/server/index.js` 的 `canAllocateUsers` 与实际调用处，在新报告的用户管理权限说明中明确守卫函数与 `role === 'su' || unified_role === 'su'` 条件。仅澄清事实，不授予权限、修改路由或称运行安全已通过。

## 产物与完成条件

新目录保留更新后的 report.md、mapping.json、evidence.json、receipt.md、revision-response.json，另加 `closeout-response.json` 与 `change-list.json`。未受影响内容忠实继承，不顺手改写其它结论；必要修改仅限 RA-01/04 的关联行号、哈希、引用、观察时间和守卫描述。

- closeout-response：RA-01/04 的 addressed/awaiting-evidence/disputed、原位置、新位置、证据 ID、限制；原 F-01~10 的响应内容保留，不替 Kimi 自签 closed。
- change-list：逐文件列变更点，标清复制继承部分、当前新增观察与旧版本路径/hash，方便定向复核。receipt 的本次时间与 report 一致，明确 supersedesRunId=20261012-212200；旧观察时间不改写成本次观察。
- 证据须完整 64 位 SHA-256、真实行号和完整引用；JSON 可解析、ID 唯一且引用可定位。新证据不追求固定数量，若新增 ID 列明继承/替换关系。
- 开始/结束核对包、输入、涉及源码与工作树；只读命令使用原包的 rg 定位、单文件 Get-FileHash、git status。保存实际退出码，不伪造模型或执行日志。
- 交回新目录和变更清单，等待 Kimi 定向确认。发现事实差异或需其它修订时交回架构方，不自行扩大范围。

RA-02/03 的审计文字和引用由架构接收记录纠正；Gemini 不改审计原件。历史 probe_error 不被抹除，目标是新增可复核的当前版本证据。

## 交回后的 Kimi 定向确认

此段是后续检查要求，当前未绑定未来新目录，不表示 Kimi 已派发：收到 Gemini 新目录后由架构方明确绑定路径与哈希，检查 RA-01 当前文件/哈希/行号/上下游、RA-04 守卫说明，以及新旧 change-list 是否确实只含声明的改动。确认其它材料无未知语义变动后可沿用本轮复审的已闭合项；有新差异或漂移时只展开受影响部分，记录 open/probe_error。结果写独立新审计目录，不替 Gemini 修报告，不称业务已验收。
