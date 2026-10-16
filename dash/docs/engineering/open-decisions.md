# 未决事项与实现阻塞

日期：2026-10-14，v1.6（2026-10-15 追补 v1.7；2026-10-16 追补 v1.8）。已确认：养老机构驾驶舱、共同后台 MySQL、传统护士工作台（展示＋操作）/大厅（展示）、仅大厅机构运营/核心设备双维度与机构专用切换密码、凯健（苏州）首个真实项目、演示与真实隔离、首版护士台不含交班/护理记录（NA-009/010）。本轮 SPEC 重构新增 error-protocol / device-lifecycle / data-isolation-model 三个文件；密码参数与默认维度已于 2026-10-13 由用户裁定（OPEN-12/13 关闭）；护士台最小动作集已于 2026-01-15 收窄至 NA-001~008（OPEN-14 关闭）。真实接入契约草稿已于 2026-01-15 编写完成（backend-integration-contract.md draft），等待 saas 接口资料确认。运营指标字典已于 2026-01-15 冻结（operations-metrics-dictionary.md v1.0），OPEN-07 已关闭。2026-10-14：OPEN-06 关闭（护士台视口 1920×1080 已由 Phase 1 固定）；护士台 Phase 2（NA-008 历史观察回查）SPEC 冻结；原型交接登记为 OPEN-16 待评估。2026-10-14 追补（v1.2）：GAP-OPS-01 已切片化实施交付（DASH-HALL-OPS-SMP-001~004 implemented，run 20261014-091104，待独立审计）；OPEN-05 表内「小样本阈值待裁定」为滞后未同步（阈值 5 人已由用户 2026-10-13 裁定并随指标字典 v1.0 冻结），已补正；护士台 Phase 2 实施包已派发（inputs.json 已按 SMP 落盘后基线生成）；执行模型去固定化（v1.3）：Antigravity 渠道退出，实施与独立审计执行模型均由用户按次选择，不固定品牌/型号。2026-10-14 收口（v1.4）：护士台 Phase 2 独立验收（DASH-NURSE-HIST-001~006 independently-accepted）；审计 F-01~F-04 集中补正（phase2 SPEC INVALID_REQUEST 措辞补正、错误码注册表补登 SERVICE_UNAVAILABLE/PATIENT_NOT_FOUND、实施报告署名补正附记、过时预告文案补正）；OBS-01 挂 OPEN-04 隔离切片统一裁定。**2026-10-15（v1.7）**：用户裁定「演示数据真实化」三项口径——落点为**直接写入共同 MySQL 演示隔离空间**（授权写入；边界＝仅写独立 schema `api_health_track_demo`（用户 2026-10-15 预建并经架构实测核验：43 表空结构克隆、写入账号无权读真实库），真实库任何表零写入，凭据仅环境变量注入零落盘，见 [demo-institution-simulation.md](../spec/demo-institution-simulation.md) §四）；大厅 40/24/12/4（60%）口径保持不重开；实施执行模型由用户派发时指定。架构据此冻结 [demo-institution-simulation.md](../spec/demo-institution-simulation.md) v1.1（v1.0 同日按实测事实补正，未派发前完成）与任务包 [DASH-DEMO-SIM-001](task-packages/DASH-DEMO-SIM-001.md)（本地仿真与演示真实化，随即可派）/ [DASH-DEMO-CLOUD-001](task-packages/DASH-DEMO-CLOUD-001.md)（共同库演示空间写入，待 SIM-001 交付后按交付后基线生成 inputs 再派）。新增 OPEN-17：演示设备台账与住户绑定口径的展示不一致（护士台 ~20 台在采样 vs 大厅设备维度 13 台钉死口径），待 DASH-HALL-DEVICE-TREND-001 审计收口后另立切片对齐，本两包不触碰。**2026-10-16（v1.8）**：用户指令冻结大厅巡航——架构按 [DASH-HALL-CRUISE-001-request.md](reviews/DASH-HALL-CRUISE-001-request.md) §四裁决 8 项要点（裁决记录见 [DASH-HALL-CRUISE-001-decision.md](reviews/DASH-HALL-CRUISE-001-decision.md)），冻结 [hall-cruise.md](../spec/hall-cruise.md) v1.0 与 [ADR-0003](../adr/0003-hall-cruise-and-personal-profile.md)，institution-boards.md 升 v1.2（床号/房间号条件放行）；拆分 DASH-HALL-CRUISE-001（巡航引擎，随即可派）/ DASH-HALL-ROOMS-001 / DASH-HALL-GEO-001 / DASH-HALL-PROFILE-001 四任务包（后三者 inputs 于各自派发前按交付后基线生成）。OPEN-16 关闭，自选配置能力登记 OPEN-18；OPEN-17 不因房间情况页选择护士台同源感知而重开。

| ID | 待明确事项 | 当前已知 | 阻塞范围 | 关闭所需输入/动作 |
| --- | --- | --- | --- | --- |
| OPEN-01 | 两维度必备指标与护士台动作 | 护士台最小动作集（NA-001~008）已列架构假设；两类界面、双维度定位已确认；NA-009/010 已确认首版非必交 | 具体功能、状态机、验收 | 与 saas 业务契约对齐，确认首版必交动作和指标矩阵 |
| OPEN-02 | MySQL schema 与公共接口映射 | 只读核查已执行（2026-10-13）：api_health_track（1.94.51.126:3306）45 表，设备/健康/告警/床位/用户基础可映射；**未发现照护任务、入住/退住历史、预约保留、设备生命周期状态、绑定有效期、真实/演示空间字段**；只读账号仅见该库。**2026-10-14 静态核查补充（架构方读 `../saas` 源码，用户即 saas 开发人）**：saas 商业版为模块化单体 + node:sqlite（本地底座，MySQL 为迁移目标）；HTTP 宿主已装配 /api/v1/{admission,billing,account,discharge}；入住只读面已有 `GET /api/v1/admission/room-state`、`/beds`、`/admissions` 三端点。房态摘要与 dash OPS-01/OPS-04 同向：occupied=未结束床位分配，reserved=无当前入住且 availability=reserved，disabled 床不进 totalBeds。**2026-10-14 映射已接收**（DASH-SAAS-MAP-001，run 20261014-231451，本地 `:memory:`，非真实联调）：room-state 四数与守恒等价于 OPS-01/OPS-04；`disabled` 不进分母；saas `occupancyRate` 为未格式化浮点，零床位 `null`，小样本保护仍在 dash；room-state 含 floorId，beds/admissions 含床号、档案标识与姓名，整包不可作大厅投影；响应 0 命中 isDemo/space。无 probe_error。证据限制：探针脚本含本地合成口令，响应无 Cookie。vitals / device-integration / care / alert 在 saas 域覆盖清单仍为未覆盖（目录 .gitkeep 不是接口）。**2026-10-15 账单/退住映射已接收**（DASH-SAAS-MAP-002，run 20261015-000853，本地 `:memory:`）：`GET /billing/summary` 与 `GET /discharge/admissions/{id}/financial-status` 成功响应含金额、档案标识或操作者；两个响应都没有不含姓名的本月退住人数。不可作大厅投影。无 isDemo/space。无 probe_error。真实接入契约草稿（backend-integration-contract.md draft）仍引用旧库假设，未升 frozen | 机构/设备/观察/事件等读写契约和实际对账；真实适配器 | 入住投影切片可按本映射另冻结，但仍不得接 space=real。观察/绑定/照护/告警域落表并提供 HTTP 读取前，不派真实联调；共同 MySQL 对账前不关闭本项 |
| OPEN-03 | 实际后台与身份宿主归属 | 运行服务事实已记录（aqkj MySQL 5.7 @1.94.51.126:3306）；users/clients 表存在，角色仅见 ADMIN/INDIVIDUAL，授权范围与会话/token 表未找到。真实接入契约草稿已明确 dash 需要的会话信息（sessionToken/userId/institutionId/space/expiresAt）与授权模型（按 token 验证，不信任前端参数）。**2026-10-14 静态核查补充（读 `../saas` 源码）**：saas 商业版已有 `sessions` 表（cookie `anqiao_session`，HttpOnly/SameSite=Strict，SQLite 存秘密 SHA-256 摘要＋tenantId/accountId/authVersion/expiresAt/revokedAt＋独立 csrfToken）；认证为 Session Cookie 形态；权限经 permission_groups（facilityScope）＋account_permission_groups 绑定。**不存在独立机构专用切换密码/大厅只读凭证的现有实现**（dash 大厅维度切换密码与只读展示属 dash 侧既有切片实现；真实接入时大厅身份/只读凭证方案待定） | 服务定位、身份复用和跨仓修改 | 确认真实接入以 saas 商业版 Session Cookie 会话为身份宿主（大厅只读场景需独立只读会话/凭证方案，与数据隔离模型 L2 对齐）；撤销时效随 authVersion 提升立即生效（与 OPEN-13 5 分钟约束比对）；照护任务权威来源待 care 域实现 |
| OPEN-04 | 演示/真实隔离实现 | 分别隔离已确认；隔离层次模型见 data-isolation-model.md（7层+8个反例）。真实接入契约草稿已明确空间标识要求（isDemo 字段）、后台按会话 space 过滤数据、物理或逻辑隔离、演示数据命名约定（SIM-* 前缀）。**2026-10-14 分层评估（架构方）**：L2（独立 token）/L5（订阅推送）依赖身份宿主，随 OPEN-03 关闭后冻结；L1/L3 在演示切片已部分落地（space 参数仅前端展示、后台按会话路由为真实接入前置）；L6/L7（构建产物扫描、127.0.0.1 绑定）无等待中的消费切片，并入真实接入切片一并冻结，不单独写推测性 SPEC。**OBS-01（2026-10-14 审计观察，挂本项统一裁定）**：构建产物含静态文案「凯健（苏州）养老院」（NurseStation.vue:229、HallDevicePerspective.vue:158，Phase 1/更早引入，已确认的首个真实项目名被用作前端模板标签），与 L6「构建产物不含真实机构标识」存在字面张力，随隔离切片统一裁定；前端 bundle 无任何演示/真实业务数据（DEMO-P001 零命中，数据全部经 API 供数） | 各层具体实施手段和可检验边界 | L2/L5 待 OPEN-03；其余随真实接入切片冻结 |
| OPEN-05 | 护士台岗位范围与大厅可公开投影 | 大厅字段投影约束表已在 institution-boards.md 补充（禁止/允许两列）；小样本阈值 5 人已由用户裁定（2026-10-13，随指标字典 v1.0 冻结）并已实施交付（DASH-HALL-OPS-SMP-001~004 implemented，run 20261014-091104，待独立审计） | 具体岗位/资源/动作矩阵、撤权时效 | 冻结岗位矩阵和撤权时限 |
| ~~OPEN-06~~ | ~~两类终端与视觉目标~~ | **已关闭（2026-10-14）**：护士台目标视口已由 nurse-station-phase1.md 固定为 1920×1080 并经独立验收，未决表滞后 | — | 见 OPEN-06 关闭记录 |
| ~~OPEN-07~~ | ~~指标语义与可靠性预算~~ | **已关闭（2026-01-15）**：运营指标字典已完成（operations-metrics-dictionary.md v1.0 frozen），明确三大核心比率（入住率、照护任务完成率、事件处置率）公式、分子分母定义、边界处理、小样本保护矩阵、快照契约与可靠性预算 | — | 已冻结规范，见 OPEN-07 关闭记录 |
| OPEN-08 | 技术栈与工程脚本 | Vue 3 / TypeScript / Vite / Vitest 已由 hall-ops 切片确定 | 护士台/密码切换的实现目录和依赖 | 已有基础；后续切片补充具体依赖和 lint/test 配置 |
| OPEN-09 | 商业交付与运行条件 | 首版商业版不是单一演示页 | 最终签收与生产就绪 | 部署归属、运行环境、运维责任、真实接入及发布验收条件 |
| ~~OPEN-16~~ | ~~大厅自选页面＋个人画像原型交接~~ | **已关闭（2026-10-16）**：原型已评估并转写为 [hall-cruise.md](../spec/hall-cruise.md) v1.0（frozen）＋[ADR-0003](../adr/0003-hall-cruise-and-personal-profile.md)；巡航、房间情况、地理位置/设备分布、个人画像拆四任务包；自选配置部分转 OPEN-18 | — | 见下方 OPEN-16 关闭记录 |
| OPEN-17 | 演示设备台账与住户绑定口径对齐 | 演示数据真实化（DASH-DEMO-SIM-001~006 与 CLOUD-001~006 已冻结）不触碰大厅设备维度：13 台台账、90.0% 覆盖率、324 次采样量为已验收钉死值，且 DASH-HALL-DEVICE-TREND-001 已交付待审计；护士台住户绑定设备数（~20 台在采样）与大厅台账存在展示不一致，属已知遗留 | 不阻塞 SIM/CLOUD 两切片与大厅既有行为；影响演示观感 | 待 DEVICE-TREND 审计收口后另立切片：扩演示台账需重冻结 hall-device 钉死聚合并触发定向重审 |
| OPEN-18 | 大厅自选配置能力（页面勾选/排序、每页停留时长、元素有限自定义、多人矩阵模式、配置归属与作用域、发布/回滚/撤销/审计） | 2026-10-14 共识 §3 方向保留；首版巡航按 [hall-cruise.md](../spec/hall-cruise.md) v1.0 冻结默认序列交付，无配置面；原型 SPEC-HANDOFF §10 的配置类待裁定项随本项冻结 | 不阻塞巡航四切片；阻塞自选功能实现 | 巡航切片交付后另拆切片冻结；冻结前须用户裁定配置归属（机构管理员/展示设备管理员）与作用域（机构/单屏） |


## 已关闭决定

### OPEN-10：已关闭（2026-10-12）

用户选择仅大厅驾驶舱提供双维度密码切换；护士台保留传统工作台模式。已同时回填 [切换 SPEC 的适用范围及 DASH-SWITCH-011](../spec/perspective-switch.md)、[双看板规格](../spec/institution-boards.md)、[产品基线](../spec/commercial-cockpit.md)、[ADR-0002](../adr/0002-perspectives-and-nursing-workspace.md)、[架构](../architecture/overview.md) 与 [交接 v0.4](agent-handoff.md)。

### OPEN-11：已关闭（2026-10-12）

用户选择机构设置专用切换密码，不采用工作人员账号再认证。已同时回填 [切换 SPEC 的密码机制及 DASH-SWITCH-009/010](../spec/perspective-switch.md)、[产品基线](../spec/commercial-cockpit.md)、[ADR-0002](../adr/0002-perspectives-and-nursing-workspace.md)、[架构](../architecture/overview.md) 与 [交接 v0.4](agent-handoff.md)。具体管理与有效期等技术细节转 OPEN-13；参数推荐值已于 2026-10-13 SPEC 重构中补充并由用户裁定。

### OPEN-12：已关闭（2026-10-13）

用户裁定大厅默认初始维度为**机构运营**；初次加载、刷新、上下文到期后均恢复此维度。已写入 [perspective-switch.md v1.2](../spec/perspective-switch.md) 密码参数表和 DASH-SWITCH-006 验收条件。

### OPEN-13：已关闭（2026-10-13）

用户裁定全部密码管理参数与访问策略，已写入 [perspective-switch.md v1.2](../spec/perspective-switch.md)：

| 参数 | 裁定值 |
|------|-------|
| 密码错误限流阈值 | 5 次 / 5 分钟窗口，冷却期 300 秒 |
| 访问上下文有效期 | 120 分钟（无操作不续期） |
| 密码修改后旧上下文失效时限 | 立即（同步） |
| 权限撤销后会话失效时限 | 5 分钟 |
| 大厅展示会话建立方案 | 方案 A：设备注册 + 长期 token |
| 多屏密码共享范围 | 机构级共享，各屏 token 与上下文独立 |

### OPEN-14：已关闭（2026-01-15）

用户确认首版护士台**不**必交 NA-009（交班确认）和 NA-010（填写护理记录）。首版护士台最小动作集收窄为 NA-001~008，已同步回填 [双看板规格](../spec/institution-boards.md)。

### OPEN-15：已关闭（2026-01-15）
用户裁定设备生命周期命名口径**以 [device-lifecycle.md](../spec/device-lifecycle.md) 的 7 状态枚举（gifted / pending_install / installed_unverified / verified / sampling / suspended / decommissioned）为准**。冲突原状：hall-device-perspective v1.0 用旧 7 态（planned / registered / bound / sampling / paused / unbound / retired），两份 frozen SPEC 语义冲突。处置：[hall-device-perspective.md](../spec/hall-device-perspective.md) 升 v1.1 完成命名对齐（含新旧映射表；已验收算例 覆盖率 9/10、在线率 10/12 等价不变）；设计基线与实渲图按其口径展示；[nurse-station-phase1.md](../spec/nurse-station-phase1.md) 的「paused」引用笔误同步补正（仅文案）。实现端命名对齐（src 组件、演示台账、聚合代码）纳入换肤/命名对齐实施切片，并触发 DASH-HALL-DEVICE-001 生命周期面板展示口径的定向复核。

### OPEN-16：已关闭（2026-10-16）

原型交接已完成评估并转写为正式规格：[hall-cruise.md](../spec/hall-cruise.md) v1.0（frozen）＋[ADR-0003](../adr/0003-hall-cruise-and-personal-profile.md)。个人画像与大厅禁止字段（个体体征）的冲突按「后端授权候选投影＋床号/房间号条件放行（institution-boards.md v1.2）」解决；巡航、房间情况、地理位置/设备分布、个人画像拆为四个任务包（DASH-HALL-CRUISE-001 / DASH-HALL-ROOMS-001 / DASH-HALL-GEO-001 / DASH-HALL-PROFILE-001）。原型 §10 的 12 项待裁定中：第 4/5/6/8/9/10 项已由 hall-cruise.md §四~§六 裁定（脱敏字段、体征字段、候选接口、清除规则、密码关系；部署隔离沿用既有冻结）；第 1/2/3/7/11 项（配置归属、作用域、版本/回滚/审计、多人布局、配置 schema/审计格式）与自选能力一并转入 OPEN-18 随自选切片冻结。裁决记录见 [DASH-HALL-CRUISE-001-decision.md](reviews/DASH-HALL-CRUISE-001-decision.md)。

### OPEN-06：已关闭（2026-10-14）

用户确认关闭。依据：护士台目标视口已由 [nurse-station-phase1.md](../spec/nurse-station-phase1.md) §页面布局约束固定为 **1920×1080**，并经 DASH-NURSE-001~008 独立验收；[nurse-station-phase2.md](../spec/nurse-station-phase2.md) 沿用同视口。未决表原条目属滞后未同步。

### OPEN-07：已关闭（2026-01-15）

运营指标字典已完成（[operations-metrics-dictionary.md](../spec/operations-metrics-dictionary.md) v1.0 frozen），由 Gemini 3.8 Flash 执行 DASH-OPS-METRICS-001 任务包完成。规范明确定义：

**1. 首版必交运营指标清单（4 项）**：
- OPS-01：实时入住率（Occupancy Rate）
- OPS-02：照护任务完成率（Care Task Completion Rate）
- OPS-03：事件处置率（Event Handling Rate）
- OPS-04：床位构成分布（Bed Distribution）

**2. 严谨数学公式与分子分母定义**：
- 入住率：`occupied / totalBeds`，守恒不变量 `occupied + vacant + reserved ≡ totalBeds`
- 照护任务完成率：`completedTasks / totalScheduledTasks`，逾期任务计入分母但不计入分子，已取消任务剔除分母
- 事件处置率：`handledEvents / totalEvents`，误报核实计入已处置（分子），设备硬件滤波未成单信号不计入分母

**3. 边界与异常处理规则**：
- 分母为 0：统一展示 `"—"`，禁止伪造百分比
- 分子大于分母：熔断进入 `invalid-data` 状态
- 守恒不变量破坏：清空展示并报警

**4. 小样本保护规则（5 人阈值）**：
- 入住率：在住人数 $< 5$ 人触发保护
- 照护任务完成率：关联服务人数 $< 5$ 或任务数 $< 5$ 触发保护
- 事件处置率：关联长者人数 $< 5$ 或事件数 $< 5$ 触发保护
- 设备指标（覆盖率/在线率/采样率）豁免保护（纯硬件资产）
- 客户端格式化契约：受保护字段设为 `null` + `isProtected: true`

**5. 快照契约与可靠性预算**：
- 快照有效期：5 分钟（`validUntil = generatedAt + 300s`）
- 过期状态转换：客户端时钟到达 `now >= validUntil` 自动转 `expired`
- 服务端缓存：≤ 30 秒
- 客户端轮询：60 秒
- 接口响应时延 P95：< 300ms
- 代表负载：100 机构并发，单机构 1000 床位

**6. 独立测试算例**：
- 入住率 5 个算例（标准/高饱和/零床位/小样本保护/校验失败）
- 照护任务完成率 5 个算例（标准/全履约/无排班/小样本保护/校验异常）
- 事件处置率 5 个算例（标准/全闭环/无事件/小样本保护/校验失败）

**MySQL 映射缺口声明**：照护任务表未在 `api_health_track` 找到（OPEN-02 范围），首版演示采用合成数据，真实接入待 saas 业务服务提供任务履约公共接口。

### SPEC 重构补充（2026-10-13）

本轮重构新建三个规范文件（均已 frozen 骨架）：

- [error-protocol.md](../spec/error-protocol.md)：统一 HTTP 错误响应协议，填补 DASH-HALL-001/NURSE-001/SWITCH-003/004/006 的验收协议空白
- [device-lifecycle.md](../spec/device-lifecycle.md)：设备 7 状态枚举与绑定模型，填补 DASH-DATA-002 分母定义和 DASH-BIND-001 归属规则
- [data-isolation-model.md](../spec/data-isolation-model.md)：7 层隔离模型与 8 个反例矩阵，填补 DASH-SPACE-001 反例定义

同时修补：

- [institution-boards.md](../spec/institution-boards.md)：补充大厅字段投影约束表（禁止/允许两列，小样本阈值 5 人已裁定）、护士台最小动作集（NA-001~010）
- [perspective-switch.md](../spec/perspective-switch.md) v1.2：密码参数、会话生命周期（方案A已裁定）、多屏模型（机构级共享已裁定）全部冻结

以上补充不改变已冻结切片（hall-ops / hall-feed）的验收编号和实施证据。

### 引用补正（2026-10-13）

- data-isolation-model.md §五 撤权生效时间仍标注"架构推荐（待用户裁定）"属引用滞后：**权限撤销后失效时限 5 分钟**已于 2026-10-13 由用户裁定，见 [OPEN-13 关闭记录](#open-13已关闭2026-10-13)与 [perspective-switch.md v1.2 密码参数表](../spec/perspective-switch.md)。隔离模型的层次与攻击面 frozen 不变；OPEN-04 的"各层实施方案冻结"仍开放；DASH-SCOPE-001 等关联验收按裁定值 5 分钟执行。

当前可继续：护士台 Phase 2（NA-008 历史观察回查）已收口——实施 20261014-131900＋独立审计 20261014-140525 六项 closed，架构终裁 independently-accepted（[验收裁决](../engineering/reviews/DASH-NURSE-PHASE2-001-acceptance.md)；F-01~F-04 已集中补正，OBS-01 挂 OPEN-04）；与 saas 业务契约对齐护士台动作 NA-004~007（OPEN-01）；核查共同 MySQL 映射（OPEN-02/03，待 saas 公共接口资料）；按 data-isolation-model.md 各层冻结隔离实施方案（OPEN-04）。当前不能虚构：实际表/字段、已接入设备数量、已可用业务模块、护士台状态机、生产拓扑或交付时间表。

### 最新进展（2026-01-15）

1. **真实接入契约草稿**：已编写 [backend-integration-contract.md](../spec/backend-integration-contract.md) draft，明确：
   - 六类核心业务实体清单（机构/床位/设备/告警/照护任务/工作人员）
   - 三种接口宿主选项（A：独立 API / B：共用接口 / C：GraphQL）
   - 空间隔离要求（isDemo 字段、演示数据命名约定）
   - 授权模型（会话 token、权限校验）
   - 待 saas 团队确认的 9 个关键问题

2. **运营指标字典补充中**：已派发 DASH-OPS-METRICS-001 给 Gemini 3.8 Flash，将补充：
   - 入住率公式（含边界处理、小样本保护）
   - 照护任务完成率公式
   - 事件处置率公式
   - 小样本保护规则（5 人阈值适用范围）
   - 完成后 OPEN-07 可据此关闭

3. **已独立验收切片**：
   - ✅ DASH-HALL-FEED-001~004（大厅运营 HTTP 供数，independently-accepted）
   - ✅ DASH-HALL-DEVICE-001~006（大厅设备维度 + 切换，independently-accepted）

4. **审计进行中**：
   - 🔄 DASH-NURSE-PHASE1-001~008（护士台对象定位，GLM-5.3 审计中）

DASH-HALL-FEED-001~004 已由独立审计（20261013-110225）四项 closed 并升级 independently-accepted（限定本地切片范围），裁决见 [DASH-HALL-FEED-001-acceptance](../engineering/reviews/DASH-HALL-FEED-001-acceptance.md)。DASH-HALL-DEVICE-001~006 已由独立审计（20261013-143326）发现 3 个 major 问题，经修订（20261013-151800）后全部升级 independently-accepted，最终裁决见 [DASH-HALL-DEVICE-001-final-acceptance](../engineering/reviews/DASH-HALL-DEVICE-001-final-acceptance.md)。

### 2026-10-15：演示数据真实化（用户裁定＋架构冻结）

用户就「演示数据真实化」（无真实部署前提下模拟真实养老机构住户一日 24h 数据、带随机性）作出三项裁定，架构据此完成冻结：

| 裁定项 | 内容 | 落点 |
| --- | --- | --- |
| 数据落点 | **直接写入共同 MySQL（华为云 aqkj @1.94.51.126:3306）**；隔离边界＝独立演示 schema `api_health_track_demo`（用户预建，43 表空结构），真实库零写入、凭据零落盘（对 rule 7「未经明确授权不修改外部系统」的明确授权，授权范围以任务包 DASH-DEMO-CLOUD-001「用户授权与安全边界」为准） | [demo-institution-simulation.md](../spec/demo-institution-simulation.md) v1.1 §四 |
| 演示口径 | 大厅 40/24/12/4（60%）保持，不重开已验收切片；护士台床位列表对齐到 40 床/24 人 | SPEC §2.1 |
| 执行模型 | 本两包实施执行模型由用户派发时按次指定（沿用 2026-10-14 去固定化协议） | 各任务包 |

切片拆分：A＝DASH-DEMO-SIM-001~006（本地仿真引擎＋护士台演示真实化，随即可派）；B＝DASH-DEMO-CLOUD-001~006（共同库演示空间写入，依赖 A 交付，inputs 于 B 派发时按 A 交付后基线生成）。7 名特征夹具住户（P002/P003/P004/P005/P018/P019/P020）与其全部钉死断言零改动。登记 OPEN-17（设备台账口径遗留）。真实接入相关 OPEN-02/03/04 不因本裁定关闭：演示隔离 schema 是演示空间自身的 L1 分区实现，真实接入与身份宿主仍待 saas 公共接口资料。**2026-10-15 架构方实测核验**：SSH 隧道连通；`demo_writer` 仅授权演示库（真实库对其 ER_TABLEACCESS_DENIED，物理不可达）；43 表全部零数据行（alembic 亦空）；运行时事实与关键 DDL 见 [demo-cloud-runtime-2026-10-15.md](../reference/demo-cloud-runtime-2026-10-15.md)；探测全程零凭据落盘（脚本/证据/本文件均不含凭据值）。
