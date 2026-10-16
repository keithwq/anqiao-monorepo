# 驾驶舱对比与升级建议（2026）

> 目的：对比当前 dash、同级旧项目与公开标杆，形成不改变业务边界的视觉升级依据。本文不修改旧项目，不把旧项目中的设备台账或样本迁入当前 dash。

## 1. 取证边界

- 当前项目：Vue 3 + Vite；大厅采用 1920×1080 设计坐标系、深空蓝黑与青色主强调；大厅有机构运营/核心设备两个维度，真实/演示来源隔离。
- 旧项目 A：`D:\Project\中科安樵\suqian-dashboard`；具备 ECharts、全国地图、设备拓扑、数字孪生、告警中心和控制台。
- 旧项目 B：`D:\Project\中科安樵\anqiao-dashboard`；在旧项目 A 基础上增加 Three.js、机构项目配置、地图/孪生和实时遥测视图。
- 公开标杆资料：现有 `cockpit-benchmarks.md` 已记录 Power BI、Tableau、阿里云 DataV-Board 7.0、Grafana 官方文档/截图及 URL；本机当前通用 web_search provider 未注册，无法新增搜索结果，因此不将未核验的宣传内容当作事实。
- 线上老项目首页：`http://1.94.51.126/suqian-dash/` 返回标题“宿迁医保局长护险首批试点”；`http://1.94.51.126/dashboard/` 当前请求重定向/返回 404 变体，不能据此宣称线上画面已核验。旧项目以同级本地仓库静态代码为主要证据。

## 2. 三方对比

| 维度 | 当前 dash | 旧项目 A/B | 可借鉴标杆 | 结论 |
|---|---|---|---|---|
| 视觉表达 | 深色、克制、来源和口径清楚 | HUD、地图、拓扑、扫描线、雷达、孪生更强 | DataV 主题编排、Grafana 控制状态 | 当前可信但略“文档化”，应吸收 HUD 层而不是照搬霓虹 |
| 信息层次 | KPI→构成→趋势→照护/来源，结构清楚 | 设备、地图、事件、排行密度高 | Power BI 强调概览到细节；Tableau 强调联动上下文 | 当前缺少“系统状态/运行信号”这一层，信息节奏偏平 |
| 实时感 | 快照时间、有效期、供数状态 | 5 秒遥测、设备状态、动态地图和孪生 | Grafana 强调时间范围、刷新、聚焦与暂停 | 可加入“快照运行轨/来源隔离/校验”信号，但不能假造实时指标 |
| 数据可信 | 真实/演示隔离、状态机、无虚构回退 | 旧版曾同时承载真实设备与演示/业务样本，语义复杂 | Power BI RLS/OLS、Tableau trust、Grafana 分享生命周期 | 当前的隔离与状态语义是优势，不应为视觉效果削弱 |
| 图表 | 环形、折线、条形，解释位充足 | ECharts 图表种类与地图更丰富 | Tableau 联动、Power BI drillthrough | 当前需要更多“结构化变化”：状态分段、轻量趋势、事件节奏，而不是更多装饰图 |
| 操作与场景 | 大厅/护士台边界明确；密码切换 | 旧版控制台有告警、设备、患者、全国地图等操作入口 | 标杆产品强调过滤上下文和返回路径 | 不把旧后台能力直接塞进大厅；将交互保留在护士台/后台 |

## 3. 当前不足（按优先级）

### P0：信息可信但视觉节奏偏平

四张 KPI 卡和三个大面板都使用同一种“卡片 + 细边框 + 左侧青色短标”，缺少第二层节奏。观众会看到很多同权重矩形，而不是“当前状态→核心结果→变化→解释”的阅读路径。

**建议**：新增一条轻量运行信号轨，显示来源隔离、校验、窗口状态和快照编号；增加面板内的结构分组/趋势标记，但不新增未经冻结的业务指标。

### P1：科技感主要来自颜色，缺少系统语言

当前已有网格、渐变和少量发光，但页面没有旧版那种“运行中的系统”线索：拓扑节点、轨道、状态码、扫描节奏、数据链路层次。单纯提高发光会变成 DataV 常见的霓虹堆叠。

**建议**：使用低对比网格纹理、内描边、运行信号轨、等宽快照码、克制 hover 光晕；禁止持续大面积动画、3D 城市和闪烁轮播。

### P1：趋势面板信息量不足

当前近 7 日趋势仍是设计占位，且明确标注待冻结；视觉上占据较大面积，实际信息很少，造成“空”。

**建议**：在口径冻结前保持“待冻结”透明标识；布局上补充时间窗口、当前点、变化方向的结构化说明槽，不渲染伪造数据。口径冻结后再接历史快照投影。

### P1：旧项目的空间/事件能力没有被转化为商业驾驶舱语言

旧项目 A/B 有地图、设备状态矩阵、告警流水、设备画像、全国态势和孪生等丰富模块，但这些属于设备/后台场景，不能原样塞进大厅。当前需要吸收的是“运行态势的层次与反馈”，不是旧台账或业务样本。

### P2：操作反馈仍偏工具化

刷新、来源切换、维度切换入口功能明确，但缺少统一的“当前上下文”表达。Power BI/Tableau/Grafana 的可借鉴点是：范围、时间、来源、状态和返回路径始终可解释。

## 4. 采用的升级方向

1. **保留色调**：继续使用 `--dk-bg/#070D1C`、`--dk-panel/#101B31`、青/蓝品牌色、绿/黄/红语义色；不引入紫蓝 AI 渐变或第二套主题。
2. **增加系统层，不增加业务事实**：在页眉和内容之间增加运行信号轨，表达已存在的状态字段，不生成实时数值。
3. **表面加深而非加亮**：面板增加极低对比网格纹理、内高光、色调一致阴影和 hover 状态；保证投屏远观时文字仍是主视觉。
4. **分层阅读**：KPI 继续负责结果；运行信号负责可信度；构成/趋势负责变化；照护与来源负责解释。
5. **动效克制**：仅信号轨进度微动和交互 hover；遵循 reduced-motion，避免无人值守持续动画。

## 5. 本轮实现

- 在大厅运营页加入 `CARE OS / LIVE SNAPSHOT` 运行信号轨：数据校验、来源隔离、有效/过期窗口、快照码。
- 面板加入低对比网格材质、内高光、色调阴影和 hover 层次。
- 未修改旧项目，未迁移旧设备台账、患者样本或真实接口。
- 未改变大厅/护士台边界、来源隔离、状态机和维度切换行为。

## 6. 公开依据

- Power BI dashboard 概念与设计指南：<https://learn.microsoft.com/en-us/power-bi/create-reports/service-dashboards>、<https://learn.microsoft.com/en-us/power-bi/create-reports/service-dashboards-design-tips>
- Tableau dashboard actions 与设备布局：<https://help.tableau.com/current/pro/desktop/en-us/actions_dashboards.htm>、<https://help.tableau.com/current/pro/desktop/en-us/dashboards_dsd_create.htm>
- 阿里云 DataV 7.0 控制台/发布：<https://help.aliyun.com/zh/datav/datav-7-0/user-guide/features-of-datav-7>、<https://help.aliyun.com/zh/datav/datav-7-0/user-guide/publish-and-snapshot-management>
- Grafana 看板观看与最佳实践：<https://grafana.com/docs/grafana/latest/visualizations/dashboards/use-dashboards/>、<https://grafana.com/docs/grafana/latest/visualizations/dashboards/build-dashboards/best-practices/>
