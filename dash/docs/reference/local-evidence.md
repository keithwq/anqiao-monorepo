# 本地参考与核查证据

核查日期：2026-10-12。方法：本地只读文件检查；没有运行旧项目、访问生产或检查真实设备数据。哈希对应读取时的工作树内容，后续若变更需重新核对。本文件不证明旧系统行为正确或已投产。

## 观察与使用边界

| 来源 | 本轮观察 | 对 dash 的使用 |
| --- | --- | --- |
| saas/AGENTS.md、conventions.md | SPEC 优先，编号验收、失败测试后实现、门禁与证据区分 | 参考治理方法；不继承其阶段授权或技术约束 |
| saas/docs/spec/commercial-governance.md | 定义规格、实现、独立验收、生产就绪四类状态 | 建立交接与签收分层；其其他模块 planned 不证明可直接接入 |
| saas/docs/spec/commercial-product.md | 有机构/居家业务与多端能力地图 | 只作背景；用户自行提供 dash 业务清单，不搬作菜单 |
| anqiao-dashboard/src/styles/global.css | 深色背景、青色强调、HUD 令牌；固定 1920×1080 基准画布等比缩放 | 可作为科技视觉参考；未证明桌面/电视/移动阅读效果 |
| anqiao-dashboard/src/views/ScreenOverview.vue | 设备分布、风险时序、排行等模板 | 参考信息层级，不迁入指标、设备或个人样本 |
| anqiao-dashboard/src/views/ScreenTwin.vue | 地图/热图和指标组合模板 | 参考可视化组合；不据此确认地图/3D 必交 |
| anqiao-dashboard/package.json | 声明 Vue、TypeScript、Vite、ECharts、Three.js | 已声明依赖，不代表最新推荐或新项目已选型 |
| anqiao-console/docs/INTEGRATION-SPEC.md | 声明旧 console 为唯一业务后端；生产不允许静默 mock 回退 | 作为待调和的历史系统边界；非当前运行状态证明 |

## 内容哈希（SHA-256）

路径相对于 D:/Project/中科安樵。

| 文件 | SHA-256 |
| --- | --- |
| saas/AGENTS.md | 7AF573B4D910E913ED747B62274F4605ACD7C2B1E1673675B4A78C417DD0D590 |
| saas/docs/engineering/conventions.md | 998760E7AD66AC5DFD7AA38F42C0F90389889AB436EDBC18853395D8E6EB157F |
| saas/docs/spec/commercial-governance.md | 10CA07C59E3FFF9705A3EE6106FAAA6141CE951A47869BD8EDD7984EB00EF289 |
| anqiao-dashboard/src/styles/global.css | 5526FB30485B498745C64B6F6E4999FF143FBD8FDB17C40F694ED45BE98C1F36 |
| anqiao-dashboard/src/views/ScreenOverview.vue | 7D3C76766D867ABE69750D45832B52D74D7A02D1E2EC8110511C9404327B1A4A |
| anqiao-dashboard/src/views/ScreenTwin.vue | 76FBA02EBC9A246C51DC296D9E411F3C8523731A9B4B25A7768C5BD3DEB30E6E |
| anqiao-console/docs/INTEGRATION-SPEC.md | CED863CA774C8CDB1F818A14257BB1586A9DAECD5250E84404BA867C10FF0E6C |

用户本轮明确旧版夹杂真实与 mock 设备，这是重建动机；本轮未独立审计其数据污染规模。旧样本和任何真实来源的可迁移性均未获验收。

## 产品纠正后的补充核查（2026-10-12）

用户明确养老机构驾驶舱、共同后台 MySQL、护士台/大厅两类及凯健（苏州）项目；这些是设计基线，不是本轮数据库实测。先前“养老院只是可不采用的业务例子”等通用定界，已由机构产品范围替代。

| 只读文件 | 核查结果与限制 | SHA-256 |
| --- | --- | --- |
| saas/docs/adr/0004-stack-and-storage.md | 本地默认 SQLite，MySQL 描述为迁移路径；不证明实际共同 MySQL 不存在，也不证明新 saas 已接入 | 8A5D65D96905AFDEC10050E82C6A612F8746FDEB8FD9859B527FD6FE5845C51D |
| saas/docs/spec/commercial-modules.md | COMM-OPS-001 要求来源/分母/快照/权限和对账，可作机构驾驶舱指标设计依据；planned 能力不是已实现供数 | 6B3B1BD5723E3CC5579DF5585C1EEE8810FE870F259BCCF64E9301978B031ACB |
| saas/docs/contract/device-medical-exchange.md | 设备观察与绑定有效期等候选语义可参考；不能把其 MQTT/医疗实施授权继承到 dash | 96B75B9432734FEDE5B9D81D564688CADF8325A1979F7276C424A6BDE3626318 |
| anqiao-console/docs/API-CONTRACT.md | 声明历史服务端硬件代理与 SIM 分流；仅用于后台能力核对，不作为 dash 设备直连方案 | 98A4D840B16ACDE5C2A0A681D78EF2A7184579409B4D2F4E7ADEAAF87BC71AA7 |

另对 anqiao-console/server/db.js 做关键词只读检查，观察到 MySQL/SQLite 模式分支；不据此判断运行环境使用哪一模式。本轮未读取 .env、数据库内容、设备台账或生产凭据。
