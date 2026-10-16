# 大厅运营概览：首个可运行切片

版本：DASH-HALL-OPS-2026-10-12-v1.0。状态：**本切片 frozen，planned**。用户选择“大厅运营概览（只读聚合，优先形成可见页面）”；架构方按该目标确定以下工程范围。商业首版总体仍未冻结。本切片不是全部机构运营指标清单。

## 交付范围与技术决定

一个可本地运行的大厅运营页面，先展示独立合成的床位使用聚合：总床位、在住、空闲、预约保留、入住率。选择这些首屏指标是本切片设计决定；已有 saas 房态聚合及 Kimi 的静态映射可作口径参考，不代表共同 MySQL 已接入。

本轮交付演示供数；真实数据入口明确显示“真实数据未接入”，不返回示例数字。真实 MySQL/身份联调另切片完成，仍属于整个商业首版必交要求。页面只含大厅运营维度：核心设备及专用密码切换在后续切片，不在本轮提供可用切换入口，更不在浏览器比较密码模拟后台校验。护士台不在本轮实现。

本切片使用 Vue 3、TypeScript、Vite，Vitest 做公共行为测试；样式和聚合分布条用 CSS/SVG 即可，不增加地图、3D 或大型图表库。此为架构技术选择，参考同项目旧前端技术路径，避免迁入旧样本与业务代码；兼容版本由执行者安装时固定 lockfile 并记录。工程定义位于 dash 根，应用源码 src/；旧项目全部只读。

浏览器验收目标为 1920×1080 和 1280×720 两个工程视口，不据此断言真实大厅屏幕型号或远距可读性已验证。标题“机构运营概览”，来源徽标、机构显示名、快照时间在首屏可见；四个床位数卡片、入住率与床位构成条使用相同快照。深色高对比、大字体，主要数字至少 32px；不展示老人、床号、风险排行、设备标识或真实客户名称，不加业务写按钮。

## 新前端公共契约（待实现，不是现有后端 API）

导出 `createHallOverviewController({loadOverview, now})`，now 返回 Unix 毫秒；通过注入的只读 `loadOverview(space, { signal })` 取数；模块路径由实施包固定。controller 对外提供异步 `load(space)`、`getState()`、`subscribe(listener)`（返回取消订阅函数）、`dispose()`。state={space,status,snapshot,occupancyRate}，snapshot 无有效数字时为 null；occupancyRate 为0~1的比例或 null，百分比格式化在展示层。初始 demo/loading/null/null，由 UI 调用 load 开始首次读取；订阅立即发出当前状态。UI 只消费 controller 状态；不硬编码另套数字。provider 返回以下之一：

- `{kind:'snapshot', snapshot}`：schemaVersion='hall-ops/1'；space='demo'|'real'；institutionLabel；snapshotId；generatedAt、validUntil 为带时区 ISO 日期；beds={totalBeds, occupied, vacant, reserved}。
- `{kind:'not-connected'}`：本轮真实 provider 唯一正常结果，无业务数字。

外部返回作为 unknown 校验；字符串/日期/结构无效、空间不匹配、数量非安全非负整数、occupied+vacant+reserved≠totalBeds 均进入 invalid-data，清除数值。validUntil 不早于 generatedAt；不采用不明未来快照。入住率=occupied/totalBeds，以一位小数百分比展示，totalBeds=0 时为“—”并显示零床位空态。禁止把缺失转成零或正常。

演示只使用新合成机构“示例养老机构”（合成空间标识 SIM-INSTITUTION-001）。正常算例 totalBeds=40、occupied=24、vacant=12、reserved=4，入住率60.0%；数字不随机跳动。demo provider 使用注入时钟生成本次快照和 5 分钟有效期，该有效期仅为演示工程参数，不是真实监测过期阈值。

本轮 real provider 不发网络请求、不读取数据库或凭据。选 real 后立即清除 demo 数据，显示 not-connected；real 的错误、空/坏数据绝不调用 demo 兜底。真实供数将来须由共同后台授权聚合接口提供，前端状态校验不作为服务端授权证明。

## 状态规则

状态至少含 loading、ready、empty、not-connected、invalid-data、error、expired，并携带当前 space。loading/invalid-data/error/not-connected 不展示上一来源数字；请求失败为 error。当前合法快照在 now≥validUntil 时为 expired，可保留数字但显著标“已过期”，不得呈现为新鲜数据；仅保留同来源数据。有效快照到期时 controller 自动通知订阅者，取消旧请求/快照或 dispose 时清理对应定时器。

每次 load 增加请求序号并取消旧请求，忽略旧成功或失败回调；dispose 后回调无效。用户只可刷新和选择演示/真实来源，不提供机构跨范围选择、敏感钻取或业务写操作。来源选择不等于运营/设备维度切换，也不提供任何新业务权限。

## 编号验收

### DASH-HALL-OVERVIEW-001

给定新建本地应用，打开页面可见运营概览、合成机构和演示来源标识，展示一致快照的四数卡片、比例与分布；无敏感详情或业务写操作。

### DASH-HALL-OVERVIEW-002

公共接口输入 40/24/12/4 得到60.0%；0/0/0/0 得空态与“—”；负数、缺字段、非整数、不相等总量或非法时间得到 invalid-data，无数字冒充有效数据。

### DASH-HALL-OVERVIEW-003

先展示 demo 再选 real，立即清除 demo，真实 provider 返回 not-connected；失败/非法真实响应仍不回退 demo。来源不匹配的响应拒绝。演示产物无旧样本、真实标识或客户台账。

### DASH-HALL-OVERVIEW-004

注入延迟、拒绝、零床位及已过期快照，分别得到 loading/error/empty/expired 及正确文字。过期数字明确标记；不把缺失当零。无需隐藏开发调试条件，测试从注入 provider 触发状态。

### DASH-HALL-OVERVIEW-005

连续选择来源/刷新，在新请求完成后旧成功或失败迟到，当前视图不被覆盖；dispose 后无回调更新。状态、数字、来源和快照始终对应同一有效请求。

### DASH-HALL-OVERVIEW-006

运行项目新建的检查脚本及浏览器，两个目标视口首屏无内容裁切，关键标签可读，刷新/来源选择键盘可操作；提供页面截图和实际本地启动命令。测试与构建通过不单独证明 UI 行为或真实联调。

## 后续依赖

真实后台/身份宿主、MySQL 映射、真实来源隔离与真实刷新预算仍对应 OPEN-02/03/04/05/07；设备维度与密码策略对应 OPEN-12/13；最终商业运行对应 OPEN-09。它们阻断相应真实/密码交付，不阻断这个明确隔离的演示页面。OPEN-01/06/08 仅为本切片确定上述指标、工程视口与技术栈，不将全局未决项全部关闭。
