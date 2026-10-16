# 大厅巡航：页面池、场景序列与个人画像规格

版本：DASH-HALL-CRUISE-2026-10-16-v1.3。日期：2026-10-16。状态：**frozen**。

v1.3（2026-10-16）修订：**新增底部导航栏与巡航开关**（用户 2026-10-16 裁定：导航为「全局-房间-位置/设备-画像-巡航开关」；导航项可点击直达，点击即自动关闭巡航；开关位于导航栏右端；不显示倒计时或暂停时长；维度切换不保留关闭状态；大厅可操作；第三项标签随维度显示）。§三「无手动切组」改为「仅经底部导航直达本维度序列页」，新增 §3.1。序列常量、30 秒停留、维度密码流程与已交付页面语义不变；DASH-HALL-CRUISE-001~006 等既有验收编号不重开，导航与开关验收见 [DASH-HALL-NAV-001](../engineering/task-packages/DASH-HALL-NAV-001.md)。

v1.1（2026-10-16）补正：**血压移出演示数据**（用户裁定，与 demo-institution-simulation v1.2 联动）——§六 个人画像页的 `vitals.bloodPressure` 与 `trend` 血压双值在演示模式下恒 `null`/空（与护士台观察同源同值，故同为 null）；四角趋势卡结构保留、血压卡恒空态（不显示任何合成数值）；血压展示与解析能力保留，服务未来客户自备血压设备接入。验收语义不变：字段一致性与同源对账照常成立（null 对 null），空态渲染按既有无数据语义。

v1.2（2026-10-16）扩展补正：**血氧一并移出演示数据**（用户裁定「血糖、血氧等 IoT 设备采集的数据是『无数据』，表示我们可以接，但我们没设备，所以没数据」，与 demo-institution-simulation v1.3 联动）——§六 个人画像页的 `vitals.bloodOxygen` 与 `trend` 血氧值在演示模式下恒 `null`/空，四角趋势卡的血氧卡恒空态；血氧展示与解析能力保留，服务未来客户自备血氧仪接入。验收语义不变（同源对账 null 对 null 成立）。

依据：用户 2026-10-15 直接指令（运营/设备两维度自动轮播；页面序列含运营总览、房间情况、地理位置/设备分布、人体详情（个人画像）；个人页进入后固定不轮播、由后端授权候选选择；护士台保持固定不巡航）；交接输入 [DASH-HALL-CRUISE-001-request.md](../engineering/reviews/DASH-HALL-CRUISE-001-request.md)（proposal，2026-10-16 裁决完毕，见 [裁决记录](../engineering/reviews/DASH-HALL-CRUISE-001-decision.md)）；2026-10-14 共识 [feature-consensus-handoff-2026.md](../reference/feature-consensus-handoff-2026.md)；[ADR-0003](../adr/0003-hall-cruise-and-personal-profile.md)。行为边界引用：[双看板规格](institution-boards.md) v1.2（床号/房间号条件放行）、[维度切换规格](perspective-switch.md) v1.2、[错误协议](error-protocol.md)、[数据隔离模型](data-isolation-model.md)、[设计语言](ui-design-language.md) v1.1、[演示机构仿真](demo-institution-simulation.md) v1.2、[设备生命周期](device-lifecycle.md)、[运营指标字典](operations-metrics-dictionary.md)。

本文件是大厅巡航四个实施切片的共同口径源；各切片验收编号与 Given/When/Then 以对应任务包为准：[DASH-HALL-CRUISE-001](../engineering/task-packages/DASH-HALL-CRUISE-001.md)（巡航引擎）、[DASH-HALL-ROOMS-001](../engineering/task-packages/DASH-HALL-ROOMS-001.md)（房间情况页）、[DASH-HALL-GEO-001](../engineering/task-packages/DASH-HALL-GEO-001.md)（地理位置/设备分布页）、[DASH-HALL-PROFILE-001](../engineering/task-packages/DASH-HALL-PROFILE-001.md)（个人画像页）。

## 一、总则与不变量

1. 巡航是纯展示层行为：只改变当前显示哪个页面，不产生任何业务写操作、不改变后台数据、不改变授权范围。
2. 巡航仅存在于大厅。护士台保持固定工作台：无巡航容器、无页面序列、无自动切换（DASH-SWITCH-011 语义不变，验收含周期不变断言）。
3. 巡航在当前维度访问上下文内运行，不跨维度自动切换；维度切换唯一入口仍是 [维度切换规格](perspective-switch.md) 的机构专用密码流程，其全部参数（限流 5 次/5 分钟、上下文 120 分钟、密码修改立即失效、默认维度机构运营）零变化。
4. 上下文到期/撤销/密码变更：巡航随页面数据请求收到 `401 SWITCH_CONTEXT_EXPIRED` 后停止展示当前维度数据、回到默认维度（机构运营）并把序列重置到第 1 页（DASH-SWITCH-006）。
5. 真实/演示隔离：巡航页数据全部来自当前空间的授权投影；`space=real` 恒 `503 REAL_SOURCE_NOT_CONNECTED`；真实源失败/缺失/过期显示对应错误、空、过期态，不注入演示值（DASH-SWITCH-008、[隔离模型](data-isolation-model.md)）；演示响应恒 `space='demo'` 且页面带【演示模式】标识。
6. 大厅投影约束按 [institution-boards.md](institution-boards.md) v1.2 执行：床号/房间号仅按「床号/房间号条件放行」条款作为空间/状态锚点出现，不得与姓名、证件、年龄、性别、护理等级、个体风险标签同现；个体体征数值仅允许出现在个人画像页的后端授权候选投影（§六）。
7. 巡航页面遵守 [设计语言](ui-design-language.md) v1.1：深色舞台、状态先于数值、来源/演示/快照元常驻、无持续动画；1280×720 等比缩放（§6.3）。SignalRail 适用面不变（v1.1 §3：仅大厅运营总览页），本切片不扩展到巡航新页面。
8. 首版不新增后端配置存储：巡航序列为前端冻结常量（§二），运行时无接口、无参数、无存储可改序列。

## 二、页面池与默认序列（首版冻结）

### 2.1 页面池（5 页）

| # | 页面 ID | 名称 | 首版归属 | 数据来源 |
| --- | --- | --- | --- | --- |
| 1 | hall-ops-overview | 运营总览 | 机构运营维度序列首页（已实现） | 既有 hall-ops/1 快照 |
| 2 | hall-device-overview | 设备概览 | 核心设备维度序列首页（已实现） | 既有 device-perspective 快照 |
| 3 | hall-rooms | 房间情况 | 两维度共用 | 新增 hall-rooms/1（§四） |
| 4 | hall-plan / hall-device-plan | 地理位置 / 设备分布 | 同一页面的两变体：运营=地理位置，设备=设备分布 | 新增 hall-plan/1（§五） |
| 5 | hall-profile | 人体详情（个人画像） | 两维度共用；仅单人模式 | 新增 hall-profile/1（§六） |

交接输入候选池中的「设备质量」页与其余待补页面不进首版页面池；后续新增页面经 OPEN-18 扩页/自选机制评估，不重开本冻结。

### 2.2 默认巡航序列（frozen）

| 维度 | 序列（顺序不可变） |
| --- | --- |
| 机构运营 | hall-ops-overview → hall-rooms → hall-plan → hall-profile |
| 核心设备 | hall-device-overview → hall-rooms → hall-device-plan → hall-profile |

- 房间情况页两维度共用同一投影；人体详情页两维度共用同一候选机制。
- 每页停留时长恒 **30 秒**（含占位页与个人画像页），到时自动前进到下一页，末页回卷首页，无限循环。
- 巡航页切换不写 URL、不写 localStorage/sessionStorage；`?perspective=` 路由参数语义不变。
- 维度切换成功后，巡航从目标维度序列第 1 页重新开始计时。

## 三、巡航引擎契约（前端公共接口）

模块路径与导出名由任务包 [DASH-HALL-CRUISE-001](../engineering/task-packages/DASH-HALL-CRUISE-001.md) 固定，最小契约如下：

- `createHallCruiseController({ perspective, sequence, dwellMs, now })`：`now` 为注入的 Unix 毫秒时钟；state 至少含 `{ perspective, pageId, pageIndex, enteredAt }`。
- 公开 `start()`、`stop()`、`reset()`（回到当前维度序列第 1 页并重置计时）、`getState()`、`subscribe(listener)`（订阅立即发出当前状态、返回取消订阅函数）、`dispose()`（清除定时器，之后回调无效）。
- 计时独立于页面数据加载：页面 loading/error/expired 不暂停、不延长巡航计时；数据状态由各页面按 [错误协议](error-protocol.md) 自行呈现。
- 手动选页仅经底部导航（§3.1，v1.3）：只能直达本维度序列内的页；不提供上一页/下一页步进、跨维度入口或任何序列变更入口（序列仍为冻结常量）。既有手动操作（运营总览页刷新、来源选择、维度切换）语义不变。
- 控制器新增 `select(pageId)`（v1.3）：切到本维度序列内指定页并进入停止态；`pageId` 不在本维度序列内时无副作用。其余方法语义不变；`start()` 自停止态恢复时从当前页重新计时。
- 未交付页面（对应实施包落地前）渲染「页面建设中」占位：含页名、只读声明、演示标识；无个人字段、不发数据请求、不虚构数值；占位同样占用 30 秒时隙，时序稳定。

### 3.1 底部导航栏与巡航开关（v1.3）

| 维度 | 导航项（左→右，顺序 = 冻结序列） | 右端 |
| --- | --- | --- |
| 机构运营 | 全局（hall-ops-overview）· 房间（hall-rooms）· 位置（hall-plan）· 画像（hall-profile） | 巡航开关 |
| 核心设备 | 全局（hall-device-overview）· 房间（hall-rooms）· 设备（hall-device-plan）· 画像（hall-profile） | 巡航开关 |

- 适用面：仅大厅两维度，全部巡航页位常驻（含总览页位）；护士台无导航栏。
- 当前页对应导航项高亮（`aria-current="page"`），随自动轮播与手动选页同步。
- 巡航开关两态「巡航 开 / 巡航 关」（`role="switch"` + `aria-checked`）；进入大厅默认开。
  - 开：按冻结序列每 30 秒自动前进（§2.2 不变）。
  - 开→关：停在当前页，不再自动前进。
  - 关→开：从当前页重新计时 30 秒，之后按序列前进。
- 点击任一导航项：立即显示该页并把巡航转为关（点当前页项同样转关、页不变）；关状态下可连续点选。
- 不显示倒计时、剩余时长或暂停时长。
- 不保留关闭状态：维度切换成功、收到 `401 SWITCH_CONTEXT_EXPIRED` 回默认维度、页面刷新/重新加载后，巡航恢复为开并从目标维度第 1 页开始。开关状态与当前页不写 URL、localStorage、sessionStorage。
- 点击导航项和开关属于展示控制：不发业务写请求，自身不发数据请求；被选页面按其既有规则拉数（进入即拉取、离开即清理）。个人画像页手动进入同样走一次候选选择，停留期对象固定；手动离开照常执行 §6.3 清除规则。
- 交互集中在独立导航组件；巡航容器自身仍无按钮与点击处理。
- 版式：导航栏不得遮挡各页既有页脚只读声明、【演示模式】标识、快照元、页眉维度切换入口与运营总览页验证场景按钮；全部页位可点击（不被页面层盖住）；1920×1080 无溢出，1280×720 等比缩放一致；仅用 `docs/design/tokens.css` 既有令牌，无硬编码色、无持续动画。

## 四、房间情况页（hall-rooms）

### 4.1 供数契约 hall-rooms/1

`GET /api/dash/hall-rooms?space=demo|real`（仅 GET；未知参数 `400 INVALID_REQUEST`；`scenario` 仅 `--demo-scenarios` 模式接受）

```text
{ kind:'snapshot', snapshot:{
  schemaVersion:'hall-rooms/1', space, institutionLabel, snapshotId,
  generatedAt, validUntil,
  floors:[{ floorId:'2F', label:'2F 东区',
    totals:{ totalBeds, occupied, vacant, reserved },
    rooms:[{ roomId, label, bedCount,
      occupancy:{ occupied, vacant, reserved },
      beds:[{ bedNumber, assignment:'occupied'|'vacant'|'reserved',
              sensing:'sampling'|'other'|'none',
              presence:'in-bed'|'out-of-bed'|null }] }] }] } }
```

### 4.2 字段与脱敏（institution-boards v1.2 条件放行）

- 允许：楼层、房间号、床号、床位分配状态、在住床位的感知覆盖（sensing）与在床/离床（presence，仅 sampling 床位，无任何身份绑定）。
- 禁止：姓名、patientId/patientName、证件、年龄、性别、护理等级、个体体征数值、个体风险/告警标签。响应全文不得出现禁止字段（DASH-VIEW-001 投影扫描按 v1.2 条件放行口径执行）。

### 4.3 演示数据与不变量

- 房间台账 `server/data/demo-floor-plan.json`（本切片新建）：2F 东区 10 个房间（2F-01…2F-10），每房 4 张连续床号（201–204 / 205–208 / … / 237–240），恰覆盖 40 床、每床恰属一房间；`demo-beds.json` 零改动，房间归属由新台账表达。
- 守恒不变量：全层 totals 与各房间 occupancy 求和逐项相等；standard 场景下与同时刻 hall-overview 快照（40/24/12/4）逐项相等；不满足即 invalid-data，清数值显示校验失败。
- presence：仅 `deviceStatus='sampling'` 床位给出 in-bed/out-of-bed，由演示确定性函数 `f(seed, bedNumber, 30 分钟槽)` 生成（非引擎体征派生；同参同值）；其余在住床位 `presence=null`（界面显示「无感知」）；空床/预留无 presence。感知覆盖与床位行 deviceStatus 同源（护士台床位列表口径）；本页不引用设备维度 13 台聚合，OPEN-17 不因本页重开。
- 小样本保护：床位占用与感知计数不触发 5 人阈值（非健康指标、无身份绑定，与设备指标同属豁免类）；机构级入住率等指标仍按 [运营指标字典](operations-metrics-dictionary.md) 执行。
- 状态与隔离：`scenario=error` → `503 SERVICE_UNAVAILABLE`；`space=real` → `503 REAL_SOURCE_NOT_CONNECTED`；非法结构（计数不等/负值/未知字段/床不属于房）由前端校验进 invalid-data。

## 五、地理位置/设备分布页（hall-plan / hall-device-plan）

### 5.1 形态裁定

室内楼层平面图（SVG）。机构室内空间问题以楼层平面承载；不使用 2D 地理地图、不引入外网地图服务、不使用真实地理坐标（VIS-08 的正面形态：房间/床位/设备分布属明确空间问题）。演示机构单层 2F 东区。

### 5.2 供数契约 hall-plan/1

`GET /api/dash/hall-plan?space=demo|real&perspective=operations|device`（仅 GET；`perspective` 缺省或非法 → `400 INVALID_REQUEST`）

- 两变体共用同一楼层几何：恰 1 层（2F 东区）、10 个房间矩形（x/y/w/h，SVG 视口内非负、不越界），与 §4.3 台账同源。
- operations 变体：房间状态计数（与 hall-rooms 同快照逐项相等）＋床锚点（床号与平面位置）。
- device 变体：设备点位数组（deviceId、SIM 标识、名称、坐标、deviceStatus、online）；点位数与设备台账一致（演示 13 台钉死口径）；状态分布与在线/离线计数与同时刻 `/api/device-perspective` 聚合逐项相等。
- 字段约束同 §4.2；房间号/床号仅作空间锚点；设备点位标注设备标识与状态，不标注任何住户。
- 状态与隔离：同 §4.3（`scenario=error`、`space=real`、invalid-data 规则一致适用）。

### 5.3 平面台账与派生

`server/data/demo-floor-plan.json` 由房间情况切片创建（楼层/房间/床成员与几何）；本页切片仅追加设备点位映射；`demo-devices.json` 与 `server/routes/device-perspective.mjs` 聚合逻辑零改动。

## 六、人体详情·个人画像页（hall-profile）

### 6.1 授权候选选择（后端接口）

`GET /api/dash/hall-profile?space=demo|real`（`scenario=no-candidates|error` 仅 `--demo-scenarios` 模式）

- 服务端从**授权候选集合**中选择展示对象并只返回授权投影；前端不得拉取全量住户自行筛选（共识 §4.10）。
- 演示空间候选集合 = 17 名引擎住户（DEMO-P001、P006–P009、P011–P017、P021–P025）；**7 名特征夹具住户（P002/P003/P004/P005/P018/P019/P020）不进入候选**，其数据与钉死断言零触碰。
- 选择 = 可导出的确定性纯函数 `f(候选集, seed, Asia/Shanghai 自然日, 30 分钟槽)`：同参同对象（同槽稳定展示）、跨槽可变；不依赖客户端参数。
- 真实空间候选集合由后台授权配置定义，依赖 saas 公共接口（OPEN-02/03）；本切片 `space=real` 恒 `503 REAL_SOURCE_NOT_CONNECTED`，不伪造。
- 候选为空：200 + `subject:null`，页面显示「暂无授权展示对象」空态；不虚构个人、不跳过巡航时隙。

### 6.2 投影契约 hall-profile/1

- 允许字段：`subject={ displayLabel（床位代称，如「222 床 · 在住长者」，不含姓名与姓氏）, bedNumber, floor }`；`vitals={ heartRate, bloodOxygen, temperature, bloodPressure }`（与同（对象, 时刻）的护士台观察值同源同值；对账仅用于测试/审计，两接口相互独立）；`trend`（24h×48 点×四指标，血压为收缩/舒张双值）；`status={ deviceStatus, bound, lastSampleAt, isExpired, dataQuality }`；快照元（generatedAt/validUntil/snapshotId）；只读与演示标识。
- 禁止字段：姓名、patientId、证件、年龄、性别、护理等级、联系方式、费用、个体告警/风险标签与告警文案（只显示数值与单位，不加异常判定文案）。
- 该端点不复用、不代理护士台端点，是独立的大厅授权投影；服务端内部可复用仿真引擎既有导出，`server/sim/**` 零改动。

### 6.3 页内行为（固定不轮播）

- 巡航进入本页时发起一次候选选择；展示对象在本页停留期内**保持固定**；无上一人/下一人/换人控件（用户 2026-10-14 共识 §1、2026-10-15 指令）。
- 巡航计时到达后离开本页进入下一页；再次进入时重新走候选选择（跨槽可为不同对象）。
- 首版仅**单人模式**；多人状态矩阵不进本切片（随 OPEN-18 冻结）。
- 清除规则：离开本页、切换维度、权限/会话失效或组件卸载时，个人内容（代称/床号/体征/趋势）从 DOM 与组件状态清除，不残留于全局状态或本地存储；序列常量与页面注册保留。

### 6.4 视觉

按 [设计语言](ui-design-language.md) v1.1 与共识 §2 参考：中央正面线框人体 SVG（纯装饰，不绑定数据承诺、不引入 3D 库）＋四角趋势卡（心率/血氧/体温/血压双值）＋底部状态行（实时监护状态、最近采样时间、数据新鲜度、链路灯、只读声明）。旧项目样本、JS、台账不迁入。

## 七、验收编号映射

| 切片 | 验收编号 | 冻结契约 |
| --- | --- | --- |
| 巡航引擎 | DASH-HALL-CRUISE-001~006 | [任务包 DASH-HALL-CRUISE-001](../engineering/task-packages/DASH-HALL-CRUISE-001.md) |
| 房间情况页 | DASH-HALL-ROOMS-001~004 | [任务包 DASH-HALL-ROOMS-001](../engineering/task-packages/DASH-HALL-ROOMS-001.md) |
| 地理位置/设备分布页 | DASH-HALL-GEO-001~004 | [任务包 DASH-HALL-GEO-001](../engineering/task-packages/DASH-HALL-GEO-001.md) |
| 个人画像页 | DASH-HALL-PROFILE-001~005 | [任务包 DASH-HALL-PROFILE-001](../engineering/task-packages/DASH-HALL-PROFILE-001.md) |
| 底部导航与巡航开关（v1.3） | DASH-HALL-NAV-001~006 | [任务包 DASH-HALL-NAV-001](../engineering/task-packages/DASH-HALL-NAV-001.md) |

## 八、与未决事项的关系

- OPEN-16（大厅自选页面＋个人画像原型交接）**已关闭（2026-10-16）**：原型评估完成并转写为本规格；个人画像与大厅禁止字段（个体体征）的冲突按 §六 授权候选投影与 institution-boards v1.2 条件放行解决。
- **OPEN-18（新登记）**：大厅自选配置能力——页面勾选/排序、每页停留时长、元素有限自定义、多人矩阵模式、配置归属（机构管理员/展示设备管理员）与作用域（机构/单屏）、发布/回滚/撤销/审计。不阻塞本切片；冻结前任何自选实现均非授权。
- OPEN-17（演示设备台账口径）不因本规格重开：房间情况页感知来源与护士台床位列表同源（床位行 deviceStatus），不引用设备维度 13 台聚合。
- OPEN-02/03（真实接入与身份宿主）：真实空间的房间/平面/个人投影与授权候选配置依赖 saas 公共接口资料；在此之前所有新端点 `space=real` 恒 503。
- OPEN-09（商业交付与运行条件）不变。

## 九、后续扩展（本切片不做，不构成承诺）

自选配置（OPEN-18）、多人状态矩阵、呼吸率/体动等新体征维度（仿真引擎未产出，不虚构）、SignalRail 扩展到巡航新页面、设备历史趋势下钻、房间/床位钻取授权页面。
