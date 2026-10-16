# 大厅运营概览 HTTP 供数切片

版本：DASH-HALL-FEED-2026-10-13-v1.0。状态：本切片 frozen，planned。基于已签收的大厅运营演示页面，架构方按用户“推进下一包”确定本轮范围：页面真正经本地后台接口取数；真实来源安全地报告未接入。此服务是本地联调底座，不决定生产后台归属、不建立独立业务数据库，不代替共同后台 MySQL 接入。

## 交付与依赖边界

浏览器 → 同源 HTTP provider → Vite 本地代理 → Node 本地供数服务 → 独立合成聚合。正常演示仍为40总床位/24在住/12空闲/4保留，入住率60.0%；演示数据集中在后台生成，实际页面不再由浏览器拼装业务数字。真实请求本轮无 MySQL、设备或硬件云访问，返回明确未接入。房态真实接口资料未知，不虚构已运行地址、表映射或账号。

本轮沿用 hall-ops/1 快照结构、controller 的来源/序号/取消/校验/过期语义，以及两个已冻结视口。增加 HTTP provider，不改已有纯 provider 的公共契约；App 使用 HTTP provider。前一包“本轮real provider无网络”属于其当时范围，本轮新增 provider 可调用本地 HTTP，但仍不接真实来源。

使用 Node 内置 HTTP 与 crypto，服务仅绑定127.0.0.1，无外网监听、业务写动作、持久化、会话/密码或身份模拟。演示端点只提供合成聚合；这不证明未来大厅真实权限或多租户授权已实现。后续真实适配器必须复用确定的后台身份与 MySQL 业务投影，不依据浏览器参数授予真实访问。

## 新接口契约（本包要求创建，非已有生产接口）

`GET /api/dash/hall-overview?space=demo|real`

| 请求 | HTTP 与返回 |
| --- | --- |
| space=demo | 200，`{kind:'snapshot',snapshot}`，schemaVersion='hall-ops/1'，space='demo'，institutionLabel='示例养老机构'，固定合成床位数 |
| space=real | 503，`{kind:'not-connected',code:'REAL_SOURCE_NOT_CONNECTED'}`；不含snapshot或数字，不调用demo分支 |
| space缺失/非法/重复，或未知查询参数 | 400，`{kind:'error',code:'INVALID_REQUEST'}`；不含snapshot |
| 该路径非GET | 405，Allow: GET，`{kind:'error',code:'METHOD_NOT_ALLOWED'}` |
| 未知路径 | 404，`{kind:'error',code:'NOT_FOUND'}` |

JSON响应使用UTF-8、Cache-Control:no-store，不输出堆栈、密钥或请求原文。用户不能通过tenantId、institutionId、设备标识或其它查询参数改变来源/机构；拒绝未知参数。demo快照由服务端注入时钟生成，5分钟演示有效期，snapshotId 使用 `SIM-SNAPSHOT-` + randomUUID；该唯一性不是生产快照方案。

只在显式 `--demo-scenarios` 本地测试模式且space=demo时接受scenario=standard/empty/expired/invalid/error。standard含省略scenario；empty=0/0/0/0；expired提供合法过期快照；invalid提供总量不等的坏快照；error=500 `{kind:'error',code:'DEMO_UPSTREAM_ERROR'}`。real带scenario须400，不能用测试场景产生真实数字。未开启模式时scenario参数一律400。无通过URL开启该服务端模式的入口。

## 前端契约与状态

从 `src/features/hall-overview/index.ts` 导出 `createHttpHallOverviewProvider({fetchImpl?, scenario?})`，仍实现既有 HallOverviewProvider。固定同源路径，URLSearchParams构造参数；signal传给fetch，cache=no-store。可注入fetch和演示场景以做行为测试，默认使用实际fetch。

200返回的解析对象仍作为unknown交给现有controller校验；不在适配器拼装缺失数字。仅503且JSON符合指定not-connected/code、当前请求为real，转换为 `{kind:'not-connected'}`。其他非2xx、网络失败、非JSON均抛错，由controller进入error并清值；不能把任意503或服务器不可用称为真实未接入，更不能退回旧前端demo provider。

用户选来源/刷新时现有controller立即清值；成功/失败回调按现有请求序号处理。App保持当前来源、快照、数字和状态一致；非法响应invalid-data，过期响应expired。同源代理只指向本地服务；真实生产API地址未配置，不硬编码旧console、硬件云或数据库连接。

## 编号验收

### DASH-HALL-FEED-001

启动本地供数与前端，浏览器实际网络请求命中新GET接口；页面展示服务返回的40/24/12/4与60.0%。独立HTTP客户端取得相同快照口径；前端应用正常链路不再本地生成demo数字。

### DASH-HALL-FEED-002

从demo切real，后台真实分支返回503指定标记、前端清除demo并显示真实未接入；real请求不调用demo。非法space、重复参数、未知tenantId及非GET/未知路径得到指定拒绝，均无业务数据或副作用。

### DASH-HALL-FEED-003

供数服务关闭、非JSON、普通503/500均显示error且无demo兜底；测试模式触发空/过期/坏数据得到正确状态。测试模式未开启或real带scenario时拒绝；客户端参数不能开启模式。公开provider测试覆盖signal传递及旧HTTP成功/失败迟到不覆盖新来源。

### DASH-HALL-FEED-004

保留前一切片已签收界面与有效回归，lint/test/build/progress通过；1920×1080和1280×720用浏览器核对正常供数、切real和断开后台。提供实际启动命令、HTTP/浏览器原始证据和可恢复输入版本；独立审计一次集中提交问题，仅复核变更及受影响行为。

## 真实接入仍未交付

真实供数仍依赖共同后台宿主、无密钥API/schema资料、机构投影与受限身份；它们只阻断真实适配器，不阻断本轮明确的本地HTTP工程。首版最终验收仍必须包含真实接入；本切片不能记为完成MySQL或授权联调。
