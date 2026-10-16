# DASH-NURSE-BP-TREND-AUDIT-001 独立审计任务包

版本：DASH-NURSE-BP-TREND-AUDIT-2026-10-15-v1.0。任务类型：独立审计。执行者：与实施会话零共享上下文的独立 agent/LLM。

## 范围

- 主审计：DASH-NURSE-BP-TREND-001~004，契约 `docs/engineering/task-packages/DASH-NURSE-BP-TREND-001.md`，版本 DASH-NURSE-BP-TREND-2026-10-15-v1.0；实施会话 `20261015-083429`。
- 回归抽查：DASH-NURSE-HIST-001~006、DASH-NURSE-TREND-001~004；不得重复替代既有签收，仅查血压图挂载是否造成回退。

## 独立执行

独立读取冻结 SPEC/任务包和当前源码，不以实施报告或实施截图代替复现。重新运行 npm test、lint、build、progress；Chrome 1920×1080 复现 24h/72h/6h、非法/null/异常、未绑定/无采样、故障、过期、切床、real 隔离，并验证既有三项趋势和历史列表回归。每项主审计编号 result 只能为 closed/open/probe_error。

## 产物

仅写 `docs/reference/audits/DASH-NURSE-BP-TREND-AUDIT-001/<run-id>/`：audit-report.md、audit-record.json、input-manifest.json、原始命令/HTTP/浏览器日志、截图及 findings.json。audit-record 的 taskPackage 指向本文件，specPath/specVersion 绑定 BP 实施任务包，implementationSession=`20261015-083429`，auditSession 使用实际独立会话标识。不得修改源码、SPEC、ADR、progress.json 或实施证据。

## 完成条件

必交文件非空、逐项覆盖、独立证据可追溯；审计可交回 open/probe_error。架构方核对后另行生成 acceptanceDecision，审计本身不升级追踪状态。
