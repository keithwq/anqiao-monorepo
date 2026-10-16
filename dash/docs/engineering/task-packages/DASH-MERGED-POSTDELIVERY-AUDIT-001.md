# DASH-MERGED-POSTDELIVERY-AUDIT-001 独立合并审计任务包

版本：DASH-MERGED-POSTDELIVERY-AUDIT-2026-10-15-v1.0。任务类型：独立审计。执行者：与实施会话零共享上下文的独立 agent/LLM，实际模型与审计会话标识写入回执。

## 审计范围

一次合并审计覆盖两个冻结业务契约：

- ADMISSION：DASH-HALL-ADMISSION-001~003，契约 `docs/engineering/task-packages/DASH-HALL-ADMISSION-001.md`，版本 DASH-HALL-ADMISSION-2026-10-14-v1.0。
- DEVICE-TREND：DASH-HALL-DEVICE-TREND-001~004，契约 `docs/engineering/task-packages/DASH-HALL-DEVICE-TREND-001.md`，版本 DASH-HALL-DEVICE-TREND-2026-10-15-v1.0。
- 额外风险观察：DASH-UI-LAYOUT-FIX-001 多视口布局修复；它没有业务验收编号，不进入业务 checks 或 acceptedIds。

实施 run-id 作为可追溯 implementationSession 标识：ADMISSION=20261014-233015；DEVICE-TREND=20261015-021001。不得把模型名代替会话标识。审计会话必须使用独立、稳定标识。

## 独立执行要求

独立读取冻结任务包、SPEC、证据状态契约和当前源码；不得以实施报告、实施测试日志或实施截图单独结论。重新运行：

- npm test
- npm run lint
- npm run build
- npm run progress -- --no-open
- Chrome/Puppeteer：ADMISSION 投影边界；DEVICE-TREND 标准/空趋势/过期/real/error/隔离；UI 修复桌面多视口中心偏差与 390×844 无横溢出。

## 允许写入与必交文件

仅写入：`docs/reference/audits/DASH-MERGED-POSTDELIVERY-AUDIT-001/<run-id>/`。

必须存在且非空：

- `audit-report.md`
- `audit-record-admission.json`
- `audit-record-device-trend.json`
- `input-manifest.json`
- 原始命令日志、HTTP/浏览器证据、截图、发现记录

每个 audit record 的 `checks` 必须逐项列出本契约范围，result 仅为 `closed`、`open`、`probe_error`，每项引用本次独立执行证据。UI 修复作为报告中的额外 finding/observation，不伪装成业务验收编号。

## 完成条件

审计可以交回 open/probe_error，但不得漏项；文件落盘后才算审计完成。架构方核对独立性、版本、原始证据与逐项结论后，另行生成 acceptanceDecision 并刷新 progress；审计任务本身不得修改 progress.json 或业务源码。
