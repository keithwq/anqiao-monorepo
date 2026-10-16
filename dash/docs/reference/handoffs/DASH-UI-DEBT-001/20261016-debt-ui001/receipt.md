# DASH-UI-DEBT-001 回执

- 任务包：`docs/engineering/task-packages/DASH-UI-DEBT-001.md`（DASH-UI-DEBT-2026-10-16-v1.0）
- run-id：`20261016-debt-ui001`
- **状态声明：BLOCKED —— 前置 SHA-256 核对未通过（8/68 不一致），按任务包要求停止报告阻塞；未实施、未进入 implemented、实现者不自签**
- 实际执行模型：DeepSeek Harness（deepseek-flash）会话，单会话，未中途更换

## 摘要

按指令先读 `AGENTS.md`、`docs/engineering/agent-handoff.md`、`docs/engineering/simplification-directive.md`
与 `DASH-UI-DEBT-001.md` 后，对本包 `inputs.json` 执行全量 SHA-256 核对：**68 项校验，60 项一致，8 项不一致，0 缺失**。
不一致中 5 项期望值等于 DASH-HALL-NAV-001 派发前基线、2 项期望值来自 2026-10-15 快照（工作树无对应内容）、
1 项为架构方更新 `AGENTS.md`。同时确认本包自述前置条件（inputs 按巡航链交付后基线、派发前生成）未满足：
实际 inputs 生成于 2026-10-16 19:50:12，早于 NAV-001 派发与交付。

因「按期望值对齐工作树」将静默回退刚交付的 DASH-HALL-NAV-001，且两项期望值无可回退内容，
按任务包「不一致即停止报告阻塞」与用户指令停止，未执行任何测试先行、实现、门禁与浏览器验证，
未改动任何源码/测试/SPEC/追踪文件。

## 阻塞条件（一句话）

`DASH-UI-DEBT-001.inputs.json` 冻结的是 2026-10-16 19:50 的中间基线（巡航链交付后、NAV-001 交付前，
且 `base.css` 为 2026-10-15 值），与当前工作树不一致 8/68；需架构方按新基线重生成后重新派发。

## 证据索引

目录：`docs/reference/handoffs/DASH-UI-DEBT-001/20261016-debt-ui001/`

| 文件 | 内容 |
| --- | --- |
| [report.md](report.md) | 前置核对阻塞报告（归因、阻塞理由、处置建议） |
| [inputs.json](inputs.json) | 机读核对结果（逐项 expected/actual、cause、决策 STOP_AND_REPORT_BLOCKER、包与 inputs 自身哈希） |
| [evidence/inputs-verification.log](evidence/inputs-verification.log) | 全量核对日志：命令、时间戳、结论行、退出判定、8 项归因、来源取证、**建议的新基线替换表** |
| [evidence/inputs-verification-run.log](evidence/inputs-verification-run.log) | 可复跑核对脚本的原始输出（命令＋时间戳＋逐项 MISMATCH＋`exit code: 1`＋结论行） |
| [tools/verify-inputs.mjs](tools/verify-inputs.mjs) | 零依赖复核脚本（退出码 1 = 存在不一致，符合任务包停止条件） |

## 复算命令

```powershell
cd D:\Project\中科安樵\dash
node docs/reference/handoffs/DASH-UI-DEBT-001/20261016-debt-ui001/tools/verify-inputs.mjs
# 期望输出：checked 68; matched 60; mismatched 8 → RESULT: FAIL；退出码 1
```

（等价内联写法：对 `DASH-UI-DEBT-001.inputs.json` 的 `frozenInputs` 与 `baselineWorktree` 逐项
`Get-FileHash -Algorithm SHA256` 比对，8 项 MISMATCH，明细见 `evidence/inputs-verification-run.log`。）

## 声明

- 未实现、未自签；`implemented` 声明不适用本轮。
- 未修改 SPEC/ADR/验收口径/追踪签收状态；未提交、未部署、未修改外部系统。
- 待架构方处置：① 按新基线重生成 inputs（仅 8 项待替换，替换值见核对日志末节）；② 裁定 `base.css` 20:09:52
  未记录改动的归属；③ 确认 `AGENTS.md` 依简化指令不参与强校验；④ 重发派发指令。
