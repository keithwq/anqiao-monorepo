# 交付进度总览网页

日期：2026-10-12。状态：本地文档工具已建立；不代表护士台/大厅业务实现或独立验收。用户明确要求参考 saas 的本地交付总览页，授权范围为网页与生成/预览工具。

## 使用

- `npm run progress`：重新读取当前 SPEC、决定与追踪数据，生成 .artifacts/progress.html 并在默认浏览器打开。
- `npm run progress -- --no-open`：只刷新文件。
- `npm run progress:preview`：仅在本机 127.0.0.1:4176 展示该文件。可用 `npm run progress:preview -- --port 0` 自动选择空闲端口；结束终端进程即停止预览。

HTML 自包含，可双击离线打开，不需要安装依赖或业务服务。网页显示的是生成时的快照；刷新浏览器不会重新读取仓库，规范变化后须重新生成。

## 事实源与计数

| 内容 | 来源 | 边界 |
| --- | --- | --- |
| 已确认基线 | spec/commercial-cockpit.md 的需求编号表 | 需求确认不是详细 SPEC 冻结，也不是功能实现 |
| 当前验收项 | spec/institution-boards.md 与 spec/perspective-switch.md 的唯一编号标题 | 范围未冻结时全部为草案；分母仅为当前登记项 |
| 交付状态与路线 | traceability/progress.json | 路线为建议；状态升级需关联存在的实现/审计/生产证据 |
| 开放与关闭决定 | engineering/open-decisions.md | 自动识别未决表和关闭标题；不将关闭决定算成功能交付 |
| 资料回查 | 当前 docs/*.md、AGENTS.md、README.md 的内容快照 | 页面内只读查看，显示路径与完整文字 |

商业交付总百分比在首版范围未冻结时显示“尚不可计算”；当前登记项可以单独显示已实现/总数、独立验收/总数和剩余数。阶段、工时消耗、文档数不能用作商业完成率。没有依据时不继承 saas 的工时、模型选择或进度值。

## 更新规则

架构方维护 JSON 中路线、名称与事件，并随 SPEC 更新重新生成页面。实现/审计方提供证据，架构方核对后更新 acceptanceStates 的对应编号和阶段，不在页面手填数字。

记录 planned 前须先冻结相应切片；implemented 须有 implementationEvidence；independently-accepted 另须 auditEvidence、auditRecord 与 acceptanceDecision；production-ready 另须 productionEvidence。结构与接收规则见冻结的 [证据状态契约](../spec/delivery-evidence.md)。工具拒绝空文件、缺失的审计记录/执行证据/架构裁决、版本不匹配、同会话自审、被升级项非closed或未列入签收编号；校验失败时非零退出，不生成新的页面。

商业总体 scopeFrozen 可保持 false：specPaths 纳入切片文件，frozenSpecs 绑定其版本，acceptanceStates 的 specVersion 必须匹配，才能升级该切片状态；其他草案不能借此升级。文件存在和结构合格不能证明执行真实性或业务正确，生成器不能替代独立审计与架构裁决。新治理SPEC不加入业务验收分母；现有implemented和历史引用保留，今后升级按新规则执行。门槛回归：`node --test scripts/audit-evidence.test.mjs`，以隔离临时夹具验证拒绝与允许条件，不改实际追踪状态。

**阶段状态数据推导（2026-10-14 起）**：S3/S4/S5 在 progress.json 中声明 `track` 验收编号前缀（S3=`DASH-NURSE-`，S4=`DASH-HALL-`＋`DASH-SWITCH-`，S5=`DASH-`），页面状态由验收数据自动推导：全部 draft→未开始；存在非 draft 且未全部独立验收→进行中；全部 independently-accepted/production-ready→已完成。推导结果优先于手工声明的 status（页面同时保留 declaredStatus 备查），消除手工维护漂移。S0/S1/S2/S6 因出口条件不可机械化（产品决定、SPEC 冻结、真实联调、商业交付）仍人工维护。

本工具是用户本轮授权的文档网页实现，当前架构 agent 的业务实现/独立审计分工继续不变。业务 lint/test/build 脚本已由 DASH-HALL-OVERVIEW-001 实施包建立（`npm run lint` / `npm test` / `npm run build`，本地命令，非 CI 生产门禁）；`npm run dev:api` 为本地 HTTP 供数脚本。本工具不能证明日志真实性、行为正确性或真实联调，不虚构工程绿门禁。
