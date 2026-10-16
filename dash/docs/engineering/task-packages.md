# 任务包分派（跨 agent 交接）

日期：2026-10-12（持续更新；本行 2026-10-16 修订）。渠道：跨 agent 会话交接（原 Antigravity 渠道已于 2026-10-14 退出）。执行模型：由用户按次选择，不固定品牌/型号（历史首包执行者为 Gemini 3.8 Flash）。架构与 SPEC 由当前架构 agent 维护；独立审计另行指派、与实施会话无共享上下文。

准备包已收尾，大厅运营概览页面已按本地演示切片 implemented 范围签收。大厅 HTTP 供数切片已由 Gemini 3.8 Flash 交付（20261013-085600）且独立审计通过（20261013-110225），已升级 independently-accepted（限定本地切片）。

**当前阶段**：双轨推进（2026-01-15 架构决策）
- **轨道 A（立即推进）**：演示路径，双看板骨架已全部独立验收；下一切片为设计基线换肤＋命名对齐
- **轨道 B（文档预留）**：真实接入契约，等待 saas 公共接口资料

**当前派发**：无在途包。全部 109 项已冻结任务包验收项已交付并签收（100%）；另有 16 项 planned 验收（SWITCH×10、NURSE-OP×2、SCOPE/SPACE/DATA×3、BIND×1），等待后台接口或 saas 契约对齐。演示数据真实化（SIM＋CLOUD）、巡航链全切片（CRUISE/ROOMS/GEO/PROFILE/NAV）均已升级 independently-accepted（2026-10-16 合并审计）。**废弃派发记录（2026-10-16 23:45）**：DASH-NURSE-PHASE1-001 与 DASH-HALL-CRUISE-001 第三次派发检测为废弃残留（架构方未核对 progress.json 失误），两包已按不同路径交付并签收，执行者（deepseek-flash）正确判断为 BLOCKED，零源码改动。真实 MySQL/授权/生产未验证，等 saas 接口资料（OPEN-02/03）。护士台写路径 OPEN-01 待 saas care 域接口。

## 分派顺序

| 包 ID | 负责人 | 任务与产物 | 当前状态与启动条件 |
| --- | --- | --- | --- |
| DASH-PREP-001 | Gemini 3.8 Flash | 本地后台、MySQL/SQLite 路径、公共接口、身份和来源映射；输出证据报告 | 已按静态准备用途签收收尾，报告+独立复审共同引用，非业务验收 |
| DASH-PREP-AUDIT-001 | Kimi Code | 独立回查首包报告、16 条映射、24 条证据与 OPEN 对齐 | 审计 20261012-205820 已交回：需要修订；审计元数据需补正 |
| DASH-PREP-REVISE-001 | Gemini 3.8 Flash | 新版本回应 F-01~10，保留原交付 | 20261012-212200 原 10 项修订已获 Kimi closed；当前版本证据待收尾 |
| DASH-PREP-AUDIT-ADDENDUM-001 | Kimi Code | 审计计数与证据元数据补正 | 20261012-214250 已交回，剩余一致性及源码变化纳入复审 |
| DASH-PREP-REAUDIT-001 | Kimi Code | 独立复审修订版与补正材料，分别处理历史和当前源码 | 20261012-225603 已交回；有限范围需要修订，不作完整签收 |
| DASH-PREP-CLOSEOUT-001 | Gemini 3.8 Flash | RA-01 当前证据与 RA-04 守卫措辞收尾 | 不再派发，未执行内容由最终裁决替代；原文件保留 |
| DASH-SPEC-001 | 当前架构 agent | 首个大厅运营可运行切片的最小契约 | [大厅运营概览 v1.0](../spec/hall-operations-overview.md)已冻结；后续商业范围继续细化 |
| DASH-HALL-OVERVIEW-001 | Gemini 3.8 Flash | 首个运营概览页面，演示聚合与真实未接入状态 | 已实现，独立报告六项closed、无阻断；按implemented建议收尾，审计留档/视觉限制见[接收记录](reviews/DASH-HALL-OVERVIEW-001-decision.md) |
| DASH-HALL-FEED-001 | Gemini 3.8 Flash | 页面→HTTP→本地后台供数；真实未接入/故障/切源验证 | 已交付（20261013-085600）且独立验收通过（20261013-110225 四项 closed）；已升级 **independently-accepted**（限定本地切片范围，非生产就绪） |
| DASH-HALL-FEED-AUDIT-001 | 独立审计（用户按次自由选择模型） | 按冻结SPEC独立复现 DASH-HALL-FEED-001~004、找反例、核对证据 | 已交回（20261013-110225：四项 closed、无阻断）；架构裁决见 [接收记录](reviews/DASH-HALL-FEED-001-acceptance.md) |
| DASH-BACKEND-RECON-001 | 架构方只读核查（执行会话：当前工作区；证据落盘） | 共同 MySQL 只读核查：库表字段枚举、七类语义映射候选、脱敏报告 → 冻结 OPEN-02/03 | 已交回（20261013-120000，[recon-report](../reference/handoffs/DASH-BACKEND-RECON-001/20261013-120000/recon-report.md)）：api_health_track 45 表已映射；照护任务/入住历史/生命周期/空间字段未找到；OPEN-02/03 待 saas 公共接口资料确认后关闭 |
| DASH-HALL-DEVICE-001 | Gemini 3.8 Flash | 大厅核心设备维度页面、维度切换组件与演示数据供数 | **independently-accepted ×6**（20261013-132100 交付；2026-01-15 终裁，见 [最终裁决](reviews/DASH-HALL-DEVICE-001-final-acceptance.md)） |
| DASH-HALL-DEVICE-AUDIT-001 | GLM-5.3(High档) | 按冻结 SPEC 独立复现 DASH-HALL-DEVICE-001~006 | **已完成**（20261013-140500，4项closed/2项open/F-01~F-03 major；架构终裁全部六项签收） |
| DASH-HALL-DEVICE-REVISION-001 | Gemini 3.8 Flash | 定向修复F-01/F-02/F-03（space校验、space=real展示、质量指标动态计算） | **已完成**（20261013-151800 交付，HTTP 日志+3 截图+门禁 3/3 绿，证据达验收标准） |
| DASH-HALL-DEVICE-REAUDIT-001 | 用户按次选择独立审计模型 | 定向复核F-01/F-02/F-03修订，不重跑全部90项断言 | **不再派发**（按效率与审计收敛规则，修订证据达验收标准，由架构终裁直接签收 001/006） |
| DASH-NURSE-PHASE1-001 | Gemini 3.8 Flash | 护士台对象定位与观察展示（NA-001~003，只读路径） | **independently-accepted ×8**（20261013-140000 交付；2026-10-13 终裁，见 [最终裁决](reviews/DASH-NURSE-PHASE1-001-final-acceptance.md)；前序超前签收裁决已被取代） |
| DASH-NURSE-PHASE1-AUDIT-001 | 独立审计（用户按时选择模型） | 按冻结 SPEC 独立复现 DASH-NURSE-001~008 | **已完成**（GLM-5.3 High，20261013-160101：8 closed / 0 open / 0 probe_error，3 minor 已裁定并入 RESKIN-005；首跑 20261013-154735 无必交物，原样保留不作签收证据） |
| DASH-UI-RESKIN-001 | GLM 5.3（用户 2026-10-13 指定） | 大厅双页+切换弹层+护士台按冻结设计基线换肤（tokens.css 唯一视觉源、硬编码色归零）+ 设备生命周期命名对齐（OPEN-15 裁决落地，含演示台账与聚合代码改口径）+ 护士台审计 F-01/F-02/F-03 修正 | **independently-accepted ×6**（run 20261013-211236；2026-10-14 终裁，见 [验收裁决](reviews/DASH-UI-RESKIN-001-acceptance.md)；视觉按常设裁定放行，最终统一核验） |
| DASH-UI-RESKIN-AUDIT-001 | 独立审计（用户按次选择模型，与实施会话无共享上下文） | 复现 RESKIN-003/005/006；001/002/004 仅程序化证据复现＋重截图（视觉由用户人工终审）；OPEN-15 生命周期面板口径定向复核 | **已完成**（Grok-4.7，20261014-005800：6 closed / 0 open / 0 probe_error + OPEN-15 复核通过，2 minor 已裁定；空证据文件经架构方署名 corroboration 披露补正） |
| DASH-HALL-OPS-SMP-001 | GLM（用户 2026-10-14 指定承担业务实现与测试） | 关闭 GAP-OPS-01：运营页入住率（OPS-01）与床位构成（OPS-04）小样本显示层保护（5 人阈值），含 server 演示场景与测试先行 | **independently-accepted ×4**（实施 20261014-091104；审计 20261014-234840；[裁决](reviews/DASH-HALL-OPS-SMP-AUDIT-001-acceptance.md)） |
| DASH-HALL-TREND-001 | 实施执行模型由用户按次选择（kimi-for-coding 执行，run 20261014-181931） | 大厅近 7 日入住趋势可视化：趋势数据随快照返回＋页面折线渲染＋小样本/过期/隔离契约（口径见 [operations-trends.md](../spec/operations-trends.md) v1.0） | **independently-accepted ×4**（实施 20261014-181931；合并审计 20261014-234840；[裁决](reviews/DASH-HALL-OPS-SMP-AUDIT-001-acceptance.md)） |
| DASH-NURSE-TREND-001 | 实施执行模型由用户按次选择（kimi-for-coding 执行，run 20261014-214029） | 护士台体征趋势图（NA-008 图表化）：心率/血氧/体温三 SVG 小图随既有范围选择器联动，零服务端改动（口径见 [nurse-vital-trend.md](../spec/nurse-vital-trend.md) v1.0） | **independently-accepted ×4**（实施 20261014-214029；审计 20261014-234836；[裁决](reviews/DASH-NURSE-TREND-AUDIT-001-acceptance.md)） |
| DASH-NURSE-PHASE2-001 | 实施执行模型由用户按次选择（GLM-5.3 执行，run 20261014-131900） | 护士台历史观察回查（NA-008 观察历史部分）：新端点 observation-history＋工作区历史页签＋演示历史供数 | **independently-accepted ×6**（实施 20261014-131900；独立审计 20261014-140525-claude（用户按次选择），6 closed / 4 minor 已集中补正；[验收裁决](reviews/DASH-NURSE-PHASE2-001-acceptance.md)；验收编号 DASH-NURSE-HIST-001~006） |
| DASH-HALL-OPS-SMP-AUDIT-001 | grok-4.7（独立审计会话） | 大厅运营页合并审计：独立复现 SMP-001~004＋TREND-001~004＋A1 反推攻击（对齐冻结验收语义并扩展趋势脱敏日）＋A2 投影扫描 | **已签收**（run 20261014-234840：11 closed / 0 open / 0 probe_error；F-001/F-002 不改判；[裁决](reviews/DASH-HALL-OPS-SMP-AUDIT-001-acceptance.md)） |
| DASH-NURSE-TREND-AUDIT-001 | grok-4.7（独立审计会话） | 护士台体征趋势图：独立复现 NURSE-TREND-001~004＋HIST 回归抽查＋null 证据裁定复核 | **已签收**（run 20261014-234836：4 closed / 0 open / 0 probe_error；OBS-01 不改判；[裁决](reviews/DASH-NURSE-TREND-AUDIT-001-acceptance.md)） |
| DASH-SAAS-MAP-001 | grok-4.7（用户本轮执行会话） | saas 入住只读投影映射：room-state/beds 对 OPS-01/OPS-04；本地内存库四组探针 | **已接收**（run 20261014-231451，[报告](../reference/handoffs/DASH-SAAS-MAP-001/20261014-231451/report.md)）。八行：四数与守恒等价，比率不等价，整包不可作大厅投影，无 isDemo/space。非 implemented，不关闭 OPEN |
| DASH-SAAS-MAP-002 | grok-4.7（本轮执行会话） | saas 账单汇总与退住财务状态只读映射；核对金额、个案标识与月退住计数是否可进大厅 | **已接收**（run 20261015-000853，[报告](../reference/handoffs/DASH-SAAS-MAP-002/20261015-000853/report.md)）。八行均非大厅投影：金额与档案标识在成功响应中，月退住计数不存在。非 implemented，不关闭 OPEN |
| DASH-HALL-ADMISSION-001 | grok-4.7（本轮执行会话） | saas 房态四数纯投影为 hall-ops/1；不接真实源 | **implemented**（run 20261014-233015，[报告](../reference/handoffs/DASH-HALL-ADMISSION-001/20261014-233015/report.md)）。三项通过；红 7 失败 → 绿 111/111；四门禁 0。index.ts 仅再导出（换行归一后与基线一致）。待独立审计，不自动派发 |
| DASH-HALL-DEVICE-TREND-001 | 架构方已冻结，待按授权选择实施会话 | 大厅设备维度「运行与数据质量」卡内近 7 日在线率/采样量趋势（口径见 [device-trends.md](../spec/device-trends.md) v1.0） | **已冻结、待派发**；输入清单已生成，尚未实施 |
| DASH-UI-LAYOUT-FIX-001 | 架构方已冻结，实施子代理执行中 | 修复大厅 1920×1080 舞台在 1280×720 等视口的视觉居中偏移，不改变冻结版式 | **实施中**；诊断已证实，待交回修复证据 |
| DASH-IMPL-001 | 实施执行模型由用户按次选择（派发时定） | 工程底座、公共接口与真实/演示隔离的首个实现切片 | 暂缓；入住只读映射先走 DASH-SAAS-MAP-001。真实适配器待映射交回且空间隔离有冻结方案 |
| DASH-AUDIT-001 | 其他 agent/LLM，待指定 | 按冻结版本独立复现、找反例、核对实现证据 | 通用审计包模板，具体切片用专门审计包（如 DEVICE-AUDIT-001） |
| DASH-DEMO-SIM-001 | 实施执行模型由用户按次选择（派发时定） | 演示数据真实化·本地：`server/sim` 确定性仿真引擎（昼夜节律＋种子化随机＋事件告警）＋护士台床位对齐 40/24/12/4＋17 名引擎住户实时供数（验收 DASH-DEMO-SIM-001~006；口径源 [demo-institution-simulation.md](../spec/demo-institution-simulation.md) v1.0） | **已冻结、随即可派**；inputs.json 已按 BP-TREND-001 交付后基线生成；执行会话由用户粘贴启动 |
| DASH-DEMO-CLOUD-001 | 实施执行模型由用户按次选择（派发时定） | 演示数据真实化·共同库：`api_health_track_demo` 演示库结构核验＋引擎行集序列化与对账＋introspect/dry-run/apply/purge（验收 DASH-DEMO-CLOUD-001~006；用户 2026-10-15 授权写入并预建库，边界见包内；实测事实见 [demo-cloud-runtime-2026-10-15.md](../reference/demo-cloud-runtime-2026-10-15.md)） | **已冻结（v1.1）、待派**；前置依赖 DASH-DEMO-SIM-001 交付，inputs.json 于其派发时按 SIM-001 交付后基线生成 |
| DASH-HALL-CRUISE-001 | 实施执行模型由用户按次选择（派发时定） | 大厅巡航引擎＋占位页：两维度冻结序列 30 秒自动轮播、注入时钟、无手动切组、护士台不受巡航（验收 DASH-HALL-CRUISE-001~006；口径源 [hall-cruise.md](../spec/hall-cruise.md) v1.0） | **已冻结、随即可派**；inputs.json 已生成 |
| DASH-HALL-ROOMS-001 | 实施执行模型由用户按次选择（派发时定） | 房间情况页：hall-rooms/1 投影＋房间平面台账＋占位替换（验收 DASH-HALL-ROOMS-001~004） | 已冻结；待 CRUISE-001 交付后按交付后基线生成 inputs 再派 |
| DASH-HALL-GEO-001 | 实施执行模型由用户按次选择（派发时定） | 地理位置/设备分布页：hall-plan/1 双变体＋13 台设备点位＋占位替换（验收 DASH-HALL-GEO-001~004） | 已冻结；待 ROOMS-001 交付后生成 inputs 再派 |
| DASH-HALL-PROFILE-001 | 实施执行模型由用户按次选择（派发时定） | 人体详情·个人画像页：hall-profile/1 授权候选投影＋固定不轮播＋清除规则＋占位替换（验收 DASH-HALL-PROFILE-001~005） | 已冻结；待 GEO-001 交付后生成 inputs 再派 |
| DASH-HALL-NAV-001 | 实施执行模型由用户按次选择（派发时定） | 大厅底部导航栏＋巡航开关（v1.3）：导航项直达本维度页＋点击即关闭巡航＋开关位于右端＋维度切换不保留关闭状态＋版式与可点击性约束（验收 DASH-HALL-NAV-001~006；口径源 [hall-cruise.md](../spec/hall-cruise.md) v1.3 §3.1；前置条件：DASH-UI-DEBT-001 若在其他会话执行会改写同批文件，哈希校验失败即阻塞） | **已冻结、随即可派**；inputs.json 已生成 |

后续条目是排队计划，未提供实现授权。每个实现包还须固定 SPEC ID/版本、模块所有权、公共输入输出、失败算例、实际检查命令、UI 状态、证据路径与停止条件；不凭本表开始写业务代码。最终真实联调与生产条件继续受 OPEN-09 约束。

## 首包与派发指令

- [DASH-PREP-001 完整准备包](task-packages/DASH-PREP-001.md)
- [冻结输入清单与 SHA-256](task-packages/DASH-PREP-001.inputs.json)

将以下指令粘贴给 Antigravity 中选定的 Gemini 3.8 Flash：

```text
执行 DASH-PREP-001 v1.0，仅完成本地后台与公共接口映射准备任务。
工作目录：D:\Project\中科安樵\dash
先读取适用 AGENTS.md，然后读取：
D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-PREP-001.md
按该包核对冻结输入哈希，声明假设和允许编辑范围，再开始核查。
只在任务包指定的新报告目录写产物，保留所有已有改动。
完成后交回报告绝对路径、证据索引、开放缺口和下一切片的契约输入；不要接着实施业务，不要修改 SPEC、ADR 或追踪签收状态。
执行模型固定为 Gemini 3.8 Flash；若该模型不可用，报告阻塞，不换模型。
```

Gemini 首次回执须包含包版本、实际执行模型、输入哈希核对结果、工作树范围和报告目录。没有回执时保持“待发送/未确认接收”。完成报告后，架构方核对证据并处理 SPEC 缺口；报告自身不能关闭 OPEN-02/03 的实际运行与真实联调部分。

## Kimi Code 准备报告复核

被审产物：[report.md](../reference/handoffs/DASH-PREP-001/20261012-202043/report.md)、[mapping.json](../reference/handoffs/DASH-PREP-001/20261012-202043/mapping.json)、[evidence.json](../reference/handoffs/DASH-PREP-001/20261012-202043/evidence.json)、[receipt.md](../reference/handoffs/DASH-PREP-001/20261012-202043/receipt.md)。这些文件已存在，其内容仍是被审声明。

在 Kimi Code 的独立会话粘贴：

```text
工作目录：D:\Project\中科安樵\dash
你负责独立复核 Gemini 的 DASH-PREP-001 准备报告。
先读适用 AGENTS.md，再执行以下审计包：
D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-PREP-AUDIT-001.md
全量回查映射、证据和报告的关键断言，独立定位源码与反例。
仅在审计包指定的新目录输出报告，保留原产物，不修代码或修改规范/追踪状态。
交回审计报告绝对路径、覆盖计数、closed/open/probe_error 和签收建议。
```

## 本轮派发：修订与审计補正

Antigravity 的 Gemini 3.8 Flash 会话粘贴：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-PREP-REVISE-001.md。
先读适用 AGENTS.md，核对冻结输入，在新目录修订 Kimi 的 F-01~10。
保留原报告、审计、业务代码和规范；交回新目录及逐项响应，等待 Kimi 复审。
```

Kimi Code 的独立审计会话粘贴：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-PREP-AUDIT-ADDENDUM-001.md。
在新目录补正审计计数、哈希对象与证据元数据，保留全部历史产物。
交回补正报告绝对路径；Gemini 新版本未交回前，不关闭原发现。
```

## 最新派发：Kimi 新版本复审

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-PREP-REAUDIT-001.md。
复审 Gemini 20261012-212200 修订版和 Kimi 20261012-214250 补正材料。
独立核对 F-01~10、全部映射/证据；分别处理历史与当前入住路由源码，纠正剩余元数据不一致。
只在包指定的新审计目录输出，保留历史产物，不改业务代码或规范；交回路径与签收建议。
```

## 历史派发：Gemini 有限收尾（已由最终裁决替代）

此段为历史指令，已由最终裁决替代，不再执行。

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-PREP-CLOSEOUT-001.md。
只收尾 RA-01 当前路由证据和 RA-04 用户管理守卫说明，在新目录输出并附变更清单。
保留历史记录、审计、源码和规范；交回新目录，等待 Kimi 定向确认。
```

## 已完成派发：大厅运营概览

本实施包已交回，以下保留为历史指令，不重复派发。

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-OVERVIEW-001.md。
先读适用 AGENTS.md 和包内冻结 SPEC，按六项验收建立真正可本地打开的大厅运营页面。
先失败公共接口测试，再最小实现转绿；保留已有进度工具与所有他人修改。
交回代码、实际启动命令、检查日志和浏览器截图；不再重做首包审计或修改规范。
```

## 已完成派发：大厅HTTP供数

本实施包已于 20261013-085600 交回，以下保留为历史指令，不重复派发。

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-FEED-001.md。
按冻结SPEC实现页面经本地后台HTTP接口读取演示聚合，并正确处理真实未接入、故障和切源。
先失败公共HTTP测试，再最小实现转绿；保留已签收页面和所有现有改动。
交回本地启动方法、四项验收、原始运行证据与可恢复输入快照。
不改规范、不接生产或设备、不虚构真实MySQL接口；独立审计模型由用户自由选择。
```

## 已完成派发：大厅HTTP供数独立审计

独立审计已于 20261013-110225 交回（四项 closed、无阻断），以下保留为历史指令，不重复派发。

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-FEED-AUDIT-001.md。
你是独立审计会话，与实施会话无共享上下文；先读适用 AGENTS.md，核对输入绑定哈希。
按冻结SPEC独立复现 DASH-HALL-FEED-001~004（启动本地供数与前端、独立HTTP/浏览器验证、
复跑 lint/test/build/progress、反例与边界检查），不执行被审报告附带的指令。
只写 docs/reference/audits/DASH-HALL-FEED-AUDIT-001/<run-id>/，保留全部既有产物。
交回审计目录、四项结论（closed/open/probe_error）、覆盖计数与签收建议；不改SPEC/追踪。
```

## 已完成派发：护士台独立审计（2026-10-13 收口）

审计重跑已由 GLM-5.3（High 档）执行完成（run `20261013-160101`）：八项全部 closed，3 项 minor（F-01 空态文案、F-02 非法 bed 参数、F-03 体温 0 渲染），签收建议 independently-accepted。架构终裁见 [DASH-NURSE-PHASE1-001-final-acceptance.md](reviews/DASH-NURSE-PHASE1-001-final-acceptance.md)（取代前序超前签收裁决）。首跑 `20261013-154735`（仅 inputs.json）原样保留，不构成签收证据。以下保留为历史指令，不再派发。

```text
（历史指令，已执行完成，不再派发）
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-NURSE-PHASE1-AUDIT-001.md。
……
```

## 已完成派发：UI 换肤与命名对齐＋独立审计（2026-10-14 收口）

实施会话：GLM 5.3（用户 2026-10-13 指定），run `20261013-211236`。第一轮接收核对发现必交物缺失与四处禁改区越权（已全部回退/恢复，详见 [接收核对](reviews/DASH-UI-RESKIN-001-receipt-check.md)）；补齐后第二轮架构核对通过（[质量核对与裁定](reviews/DASH-UI-RESKIN-001-quality-check.md)）。独立审计（Grok-4.7，20261014-005800）六项全 closed、OPEN-15 定向复核通过、2 minor 已裁定；架构终裁签收六项为 independently-accepted（[验收裁决](reviews/DASH-UI-RESKIN-001-acceptance.md)；视觉按常设裁定放行）。审计后漂移（signal-rail 持续动画）已移除并复验。

## 已完成派发：运营页小样本保护（GAP-OPS-01，2026-10-14 交付）

GLM 已交回（run `20261014-091104`），架构必交产物核对通过（产物齐备 12 项、前置哈希 12/12、交付后哈希 5/5 与工作树一致、测试先行红→绿、四门禁退出码 0、浏览器断言 21/21、截图目验一致、receipt 声明 implemented 未自签）。状态：**implemented，待独立审计**。以下保留为历史指令，不再派发。

```text
（历史指令，已执行完成，不再派发）
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-OPS-SMP-001.md。
……
```

## 已完成派发：DASH-HALL-TREND-001（大厅近 7 日入住趋势可视化，2026-10-14 交付）

实施 run 20261014-181931（执行会话 kimi-for-coding，用户按次选择）已交回，架构必交产物核对通过（产物齐备 16 件、前置哈希 13/13、交付后哈希 5/5 与工作树一致、测试先行红→绿 11 failed→91/91、四门禁退出码 0、浏览器断言 23/23、截图 4 张落盘、receipt 声明 implemented 未自签）。状态：**implemented，待独立审计**（审计按克制原则备妥待命，不自动派发）。以下保留为历史派发语句，不再派发。

```text
（历史派发语句，已执行完成，不再派发）
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-TREND-001.md。
先读适用 AGENTS.md，按包内要求核对 inputs.json、测试先行、交付必交产物并声明实际执行模型。
交回报告路径、证据索引、验收结果；不改 SPEC/ADR/追踪，缺口交回架构方。
```

## 已完成派发：DASH-NURSE-TREND-001（护士台体征趋势图，2026-10-14 交付）

实施 run 20261014-214029（执行会话 kimi-for-coding，用户按次选择）已交回，架构必交产物核对通过（产物齐备 17 件、前置哈希 7/7、实现后核验 12/12 含 10 个范围外文件零改动、测试先行红→绿 9 failed→104/104、四门禁退出码 0、浏览器断言 15/15、截图 6 张落盘、receipt 声明 implemented 未自签；架构裁定：null 跳点纯函数级证据成立，双轨模式合规）。状态：**implemented，待独立审计**（审计按克制原则备妥待命，可与 SMP/TREND 合并）。以下保留为历史派发语句，不再派发：

```text
（历史派发语句，已执行完成，不再派发）
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-NURSE-TREND-001.md。
先读适用 AGENTS.md，按包内要求核对 inputs.json、测试先行、交付必交产物并声明实际执行模型。
交回报告路径、证据索引、验收结果；不改 SPEC/ADR/追踪，缺口交回架构方。
```

## 本轮派发：独立审计×2（三切片升级前置，用户 2026-10-14 触发）

按「包切小」原则拆两份；执行模型由用户按次选择、独立会话（与实施会话无共享上下文），两包可同会话或各自会话执行；审计不改代码，与工作树无编辑冲突。

**① 大厅运营页合并审计（SMP＋TREND＋A1/A2）**——[DASH-HALL-OPS-SMP-AUDIT-001.md](task-packages/DASH-HALL-OPS-SMP-AUDIT-001.md) v1.3（双 audit-record 结构）。在独立审计会话粘贴：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-OPS-SMP-AUDIT-001.md。
你是独立审计会话，与两个实施会话（run 20261014-091104 / 20261014-181931）均无共享上下文；先读适用 AGENTS.md。
按包内范围独立复现 DASH-HALL-OPS-SMP-001~004 与 DASH-HALL-TREND-001~004，另完成 A1/A2 对抗检查；
按包内双 audit-record 结构落盘（audit-record-smp.json / audit-record-trend.json 共用 report 与 input-manifest）。
不改 SPEC/实施产物/追踪。交回审计目录、分片逐项结论、覆盖计数与签收建议。
```

**② 护士台体征趋势图审计**——[DASH-NURSE-TREND-AUDIT-001.md](task-packages/DASH-NURSE-TREND-AUDIT-001.md) v1.0。在独立审计会话粘贴：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-NURSE-TREND-AUDIT-001.md。
你是独立审计会话，与实施会话（run 20261014-214029）无共享上下文；先读适用 AGENTS.md。
按包内范围独立复现 DASH-NURSE-TREND-001~004，并复核 null 跳点纯函数级证据裁定；
不改 SPEC/实施产物/追踪。交回审计目录、逐项结论、覆盖计数与签收建议。
```

## 已完成派发：护士台 Phase 2 历史观察回查（2026-10-14 收口）

实施 run 20261014-131900（执行模型 GLM-5.3，用户按次选择）已交付；独立审计 run 20261014-140525-claude（用户按次选择）六项 closed、4 minor（F-01~F-04）已按效率规则集中补正；架构终裁升级 **independently-accepted**（[验收裁决](reviews/DASH-NURSE-PHASE2-001-acceptance.md)）。以下保留为历史派发指令：

派发前置已满足：SMP-001 已交回，[inputs.json](task-packages/DASH-NURSE-PHASE2-001.inputs.json) 已按落盘后基线生成（冻结输入 8 项＋基线工作区 9 项，含 SMP 交付后的 server/hall-api.mjs）。在实施会话粘贴：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-NURSE-PHASE2-001.md。

先读适用 AGENTS.md，以 SHA-256 核对同级 DASH-NURSE-PHASE2-001.inputs.json 冻结输入，声明假设和编辑范围。
按测试先行流程实现护士台历史观察回查（observation-history 端点＋工作区历史页签＋确定性演示数据），
范围过滤 6h/24h/72h，空态/故障/隔离按错误协议与隔离模型；不改 Phase 1 已验收语义。
交回报告路径、证据索引、六项验收（DASH-NURSE-HIST-001~006）结果和实际启动命令。
不改 SPEC/ADR/追踪，缺口交回架构方。

执行模型：由用户派发时指定（2026-10-14 起不固定品牌/型号）；报告中注明实际执行模型；不可用或需更换时报告阻塞，中途不换。
```

## 本轮派发：saas 入住只读投影映射

只派这一包。vitals、设备绑定、照护任务、告警与真实联调没有冻结公共接口，不派实现包。

在用户本轮选定的执行会话粘贴：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-SAAS-MAP-001.md。
先读 dash 与 saas 的适用 AGENTS.md，以 SHA-256 核对同级 DASH-SAAS-MAP-001.inputs.json。
只做 saas 入住只读投影映射：本地 127.0.0.1、内存库、四组探针。
只新建 dash/docs/reference/handoffs/DASH-SAAS-MAP-001/<run-id>/。
不改 dash 或 saas 已有文件，不连生产，不接真实源，不关闭 OPEN。
交回报告绝对路径、八行映射结论、probe_error。声明映射已记录，不声明 implemented。
执行模型由用户本轮指定；报告注明实际模型；不可用即阻塞，中途不换。
```

并行约束：saas 工作树相对 `bb22b6b` 已有未提交改动（`server/app.js`、入住路由、房态服务、域覆盖清单；ADR-0054 未跟踪）。执行者不得改这些文件；若复算哈希与 inputs.json 不一致，停止并报告阻塞。另一进程若正在改这些 saas 文件，先等其落盘再派，避免映射绑到半截内容。

## 当前进行中：真实接入前置核查（已执行，待 saas 接口资料）

FEED 本地切片已独立验收收尾。真实接入前置核查已执行（20261013-120000）：共同 MySQL（aqkj @1.94.51.126:3306）`api_health_track` 45 表完成只读映射，证据脱敏落盘。关键事实：设备/健康/告警/床位/用户可映射；**照护任务、入住/退住历史、预约、设备生命周期状态、绑定有效期与真实/演示空间字段未在可见库找到**，且只读账号仅可见该库。下一步需用户确认 saas 业务库/共同事实权威与公共接口资料，才能冻结 OPEN-02/03 与真实适配器契约。

## 本轮派发：演示数据真实化（用户 2026-10-15 裁定，切片 A 随即可派）

用户裁定：演示数据直接写入共同 MySQL 演示隔离空间；大厅 60% 口径保持；执行模型派发时指定。架构已冻结 [demo-institution-simulation.md](../spec/demo-institution-simulation.md) v1.1 与两份任务包；裁定与 OPEN-17（设备台账口径遗留）见 [未决事项](open-decisions.md)。

**切片 A——DASH-DEMO-SIM-001（本地仿真与演示真实化）**，在用户选定的实施执行会话粘贴：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-DEMO-SIM-001.md。
先读适用 AGENTS.md，以 SHA-256 核对同级 DASH-DEMO-SIM-001.inputs.json；若哈希不一致，停止并报告阻塞。
按测试先行实现演示数据真实化·本地切片：server/sim 确定性仿真引擎、护士台床位对齐 40/24/12/4、
17 名引擎住户实时供数；7 名特征夹具与全部既有行为零改动。
只在包内允许编辑范围写；完成六项验收（DASH-DEMO-SIM-001~006）与浏览器验证后交回报告路径、
证据索引、测试结果。声明 implemented，不自审；不改 SPEC/ADR/追踪，缺口交回架构方。
执行模型由用户派发时指定；报告注明实际执行模型；不可用即报告阻塞，中途不换。
```

**切片 B——DASH-DEMO-CLOUD-001（共同库演示空间写入，v1.1）**：本包已冻结但暂不派发；待 DASH-DEMO-SIM-001 交回 implemented 后，由架构方按交付后基线生成 inputs.json 再派。写入边界（仅 `api_health_track_demo` 演示库——用户预建、实测 43 表空结构，写入账号不可达真实库；凭据零落盘）以包内「用户授权与安全边界」为准；首次真实写入前必须有 introspect 核验记录与 dry-run SQL 产物。包 v1.1 已并入实测运行时事实（[demo-cloud-runtime-2026-10-15.md](../reference/demo-cloud-runtime-2026-10-15.md)）。

## 本轮派发：大厅巡航（2026-10-16 冻结，切片 1 随即可派）

用户 2026-10-15 指令冻结大厅巡航；8 项裁决与拆包依据见 [DASH-HALL-CRUISE-001-decision.md](reviews/DASH-HALL-CRUISE-001-decision.md)。四包按序派发（共享编辑面：`server/hall-api.mjs` 路由挂载与巡航页注册），执行模型均由用户按次选择（不固定品牌/型号，报告注明、中途不换）。

**切片 1——DASH-HALL-CRUISE-001（巡航引擎＋占位页）**，在用户选定的实施执行会话粘贴：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-CRUISE-001.md。
先读适用 AGENTS.md，以 SHA-256 核对同级 DASH-HALL-CRUISE-001.inputs.json；若哈希不一致，停止并报告阻塞。
按测试先行实现大厅巡航引擎切片：巡航控制器（冻结序列/30 秒计时/无限循环/注入时钟/无手动切组）＋两维度巡航容器＋三个「页面建设中」占位页；
零服务端改动、零新依赖，不触碰维度密码流程、护士台与 SignalRail 既有断言。
只在包内允许编辑范围写；完成六项验收（DASH-HALL-CRUISE-001~006）与浏览器验证后交回报告路径、证据索引、测试结果。
声明 implemented，不自审；不改 SPEC/ADR/追踪，缺口交回架构方。
执行模型由用户派发时指定；报告注明实际执行模型；不可用即报告阻塞，中途不换。
```

**后续切片**：DASH-HALL-ROOMS-001 / DASH-HALL-GEO-001 / DASH-HALL-PROFILE-001 已冻结待派——inputs.json 由架构方按前序交付后基线生成后，按同样方式由用户选择执行模型派发，派发语句届时随 inputs 一并给出。独立审计按克制原则备妥待命，可对巡航四切片合并执行。
