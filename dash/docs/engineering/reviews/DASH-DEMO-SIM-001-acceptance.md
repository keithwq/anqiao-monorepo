# 架构验收裁决：DASH-DEMO-SIM-001（SIM-001~006 升级 independently-accepted）

日期：2026-10-16。裁决人：当前架构 agent（用户授权自主决策）。

## 被裁决范围

DASH-DEMO-SIM-001~006（演示数据真实化·本地仿真引擎·切片 A）。冻结契约＝任务包 `docs/engineering/task-packages/DASH-DEMO-SIM-001.md` v1.0；口径源 demo-institution-simulation.md v1.1 §一~§三。实施：run `20261015-135143`（qwen3.8-max-0902，用户按次指定）；架构接收记录见本包 `architecture-reception.md`。

## 独立审计核对（证据契约前置）

- 审计 run：`docs/reference/audits/DASH-DEMO-SIM-001/20261016-102956/`（audit-record-sim.json＋audit-report.md＋input-manifest.json＋evidence/scripts×2＋evidence/raw×7）。本审计无专用审计包，范围以实施包冻结验收为准（PHASE2 先例）；早前空壳 run 20261015-171216 原样保留、不构成证据。
- 执行模型与会话：deepseek-v4.1-flash（goai 路由，DSH harness 独立审计子代理会话）；与实施会话 qwen3.8-max-0902 零共享上下文、模型不同，auditSession/implementationSession 标识相异。
- 结论：**closed 6 / open 0 / probe_error 0**；独立复现含固定时刻 HTTP 实测（40/24/12/4 逐项相等）、P001 八时刻不变量按 SPEC §3.3 阈值独立判定（不引用实施组件）、事件计划器枚举（并发≤2、每日∈[1,6]、夹具/P001 不进表）、隔离 503/404、隔离重放 22/22、全量 236/236（SIM 158 项零回退）。
- 架构会话机械复核：记录结构合规、逐项证据文件实存、输入哈希 frozenInputs 9/9；baselineWorktree 6 MATCH＋5 项为实施允许编辑＋package.json 差异归属 CLOUD 切片允许变更（架构接收已核证，非 SIM 越界）。
- **架构署名机械补正一处**：审计者将记录 `specPath` 误填为口径源 spec 文件（demo-institution-simulation.md，其当前版本为 v1.1），与自引的任务包版本 v1.0 不匹配、无法通过结构校验；架构方将其补正为冻结契约路径（任务包），`specVersion` v1.0 与任务包/frozenSpecs 一致。checks 与证据零改动，本裁决留档。

## 审计提交发现的裁决（3 项文档级，均不阻断，按效率规则就地补正）

1. **实施报告编辑清单陈述失实（nurse-api.d.mts）**：报告 §二 声称修改 `server/routes/nurse-api.d.mts`，实测该文件与冻结基线逐字节一致（哈希 9A646779…，mtime 早于实施窗口），未发生改动；引擎分支类型声明未落入 .d.mts。裁定＝行为经审计实测正确（六项验收、vue-tsc 0 错误、隔离 22/22），不影响验收结论；报告原文保留不改，erratum 以架构署名附记落 SIM 接收记录 `architecture-reception.md` §七；**不要求执行会话补交重写**。`.d.mts` 类型声明缺口登记为非阻断技术注记，并入下一个触及 server 路由类型声明的切片补齐。
2. **package.json 与 SIM 派发基线不同**：已核实归属并行 CLOUD 切片允许变更（+mysql2 devDependency、+demo:cloud script，其 inputs.json 列为 expectedChanges），非 SIM 越界——裁定为归属说明，无处置项。
3. **实施报告 §一 口径源哈希引用 v1.0 旧值（12C2BF0C…）**：实为 v1.1 就地补正后哈希 9B8BF4E7…（rechecks 注记在案，验收语义零变化）——架构接收记录 §五.1 已留档，裁定视为已补正，不重审。

## 裁决

- **DASH-DEMO-SIM-001~006 升级 independently-accepted**（acceptedIds：上述六项全列）。
- 范围限定：仅限本地供数/演示切片（server/sim 引擎、床位对齐、昼夜节律确定性、采样一致性、事件告警、隔离回归）；浏览器截图按用户 2026-10-14 常设裁定以程序化证据为准，最终统一视觉核验留商业交付前。
- **不升级 production-ready**：真实源接入/授权/生产未验证，OPEN-02/03 不因本裁决关闭；共同库写入已由 CLOUD 切片另行审计并裁决。
- 升级不触发任何已关闭项重审。

## acceptedIds

- DASH-DEMO-SIM-001
- DASH-DEMO-SIM-002
- DASH-DEMO-SIM-003
- DASH-DEMO-SIM-004
- DASH-DEMO-SIM-005
- DASH-DEMO-SIM-006
