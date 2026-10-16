# DASH-HALL-PROFILE-001 实施任务包（人体详情·个人画像页）

版本：DASH-HALL-PROFILE-2026-10-16-v1.0。日期：2026-10-16。责任方：实施执行模型由用户按次选择（派发时指定，报告注明实际执行模型；不可用即报告阻塞，中途不换）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-HALL-PROFILE-001~005 以本文为准，派发即冻结。口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.0 §六；依据 [ADR-0003](../../adr/0003-hall-cruise-and-personal-profile.md)。前置依赖：DASH-HALL-CRUISE-001 已交付（巡航容器与 `hall-profile` 占位页位在位）；本包 inputs.json 由架构方于派发前按前序交付后基线生成，未生成前不得派发。

## 任务目标

人体详情·个人画像页（单人模式）：新增大厅专用只读投影端点 `GET /api/dash/hall-profile`（hall-profile/1），服务端从授权候选集合（演示＝17 名引擎住户）确定性选择对象并只返回授权投影；页面按共识视觉（中央线框人体＋四角趋势卡＋底部状态行）渲染，进入后固定不轮播、离开清除；把巡航序列中 `hall-profile` 占位页位替换为真实页面。

范围限定（防蔓延）：

- 只做个人画像页与候选投影；不做多人矩阵模式（OPEN-18）、不做呼吸/体动等引擎未产出的体征；
- `server/sim/**` 与护士台端点零改动（服务端可复用引擎既有导出，禁止改引擎）；7 名特征夹具住户不进入候选、数据零触碰；
- 不改维度切换、房间情况、地理位置页。

## 冻结输入

- 口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.0 §六；行为边界：[institution-boards.md](../../spec/institution-boards.md) v1.2（床号/房间号条件放行、个体体征仅限本页授权投影）、[error-protocol.md](../../spec/error-protocol.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)、[demo-institution-simulation.md](../../spec/demo-institution-simulation.md) v1.1、[ui-design-language.md](../../spec/ui-design-language.md) v1.1
- 输入清单与 SHA-256：`DASH-HALL-PROFILE-001.inputs.json`（派发前由架构方生成）

## 验收范围

### DASH-HALL-PROFILE-001

授权候选投影契约。

**Given** `createHallApiServer({ now: 固定时刻 })`、`space=demo`；
**When** `GET /api/dash/hall-profile`；
**Then** 服务端从 17 名引擎住户（DEMO-P001、P006–P009、P011–P017、P021–P025）中选择，返回 `hall-profile/1`：`subject={ displayLabel（床位代称，不含姓名与姓氏）, bedNumber, floor }`；`vitals` 四项（heartRate/bloodOxygen/temperature/bloodPressure）与同（对象, 固定时刻）的 `/api/nurse/patient/:id/observations` 返回值逐字段一致（测试经导出的选择纯函数定位对象后对账；两接口相互独立）；`trend` 为 24h×48 点×四指标（血压为收缩/舒张双值）；`status={ deviceStatus, bound, lastSampleAt, isExpired, dataQuality }`；含快照元与只读/演示标识；响应 JSON 全文不含姓名/patientId/证件/年龄/性别/护理等级/联系方式/告警文案（扫描零命中）；7 名特征夹具住户（P002/P003/P004/P005/P018/P019/P020）任何时刻不出现。

### DASH-HALL-PROFILE-002

固定不轮播与确定性选择。

**Given** 巡航进入 `hall-profile` 页位；选择函数以可导入纯函数导出（候选序按 `(seed, 自然日)` 确定性洗牌，槽选择序号 = 30 分钟槽 mod 候选数）；
**When** 同槽重复请求与枚举同一自然日全部 48 槽；
**Then** 同（seed, 自然日, 槽）两次请求 subject 与 vitals 逐字节一致；页面停留期间对象保持固定，无上一人/下一人/换人控件；枚举 48 槽全部命中 17 人候选集合、夹具零命中、相邻槽对象不同（洗牌序轮转）；巡航计时到达离开本页后，下一页位不可见任何个人字段。

### DASH-HALL-PROFILE-003

空候选、故障与隔离。

**Given** `--demo-scenarios` 模式下分别请求 `scenario=no-candidates`、`scenario=error`、`space=real`；
**When** 请求并观察页面渲染；
**Then** 空候选：200 + `subject:null`，页面显示「暂无授权展示对象」空态，不虚构个人、不跳过巡航时隙；`scenario=error`：`503 SERVICE_UNAVAILABLE` 数据加载失败态；`space=real`：`503 REAL_SOURCE_NOT_CONNECTED` 且页面不回退演示值；`isExpired=true` 时趋势保留但明确「已过期」标注，不呈现为新鲜数据。

### DASH-HALL-PROFILE-004

个人内容清除规则。

**Given** 巡航停留在 `hall-profile` 页位且已展示对象；
**When** 分别触发巡航推进离开、维度切换成功、组件卸载 dispose；
**Then** 个人字段（代称/床号/体征/趋势）从 DOM 与组件状态清除（断言下一页位与重新挂载的占位/其他页不可见、不残留于全局状态或 localStorage/sessionStorage）；序列常量与页面注册保留；再次进入重新走候选选择（跨槽可为不同对象）。

### DASH-HALL-PROFILE-005

个人页视觉与门禁。

**Given** 巡航运行、本切片实现完成；
**When** 巡航进入 `hall-profile` 页位并复跑全部工程门禁；
**Then** 页面布局＝中央正面线框人体 SVG（纯装饰，不绑定数据承诺、不引入 3D 库）＋四角趋势卡（心率/血氧/体温/血压双值）＋底部状态行（实时监护状态、最近采样时间、数据新鲜度、链路灯、只读声明）；无个体告警/风险标签与判定文案；只读与【演示模式】标识常驻；占位替换完成；`npm test` / `npm run lint` / `npm run build` / `node scripts/progress.mjs --no-open` 全绿，既有套件零回退。

## 允许编辑范围

**可新增**：
- `server/routes/hall-profile.mjs`（hall-profile/1 构建、候选选择纯函数导出、投影校验）
- `src/features/hall-profile/`（页面控制器与组件；组件亦可置于 `src/components/hall/`）
- `tests/hall-profile.test.ts`（新增，承载本包全部新断言）

**可修改**：
- `server/hall-api.mjs`（仅新增 hall-profile 路由分发）、`server/hall-api.d.mts`（仅补类型）
- `src/features/hall-cruise/`（仅 `hall-profile` 页位：占位→真实页面的一处映射改动）

**不得修改**：
- `server/sim/**`（引擎零改动；profile 路由只调用既有导出）、`server/routes/nurse-api.mjs`、`server/data/demo-beds.json`、`server/data/demo-patients.json`、`server/data/demo-observations.json`、`server/data/demo-observation-history.json`、`server/routes/device-perspective.mjs`、`server/routes/switch-perspective.mjs`
- 7 名特征夹具住户的任何数据行与钉死行为
- `src/views/NurseStation.vue`、`src/components/nurse/**`
- `docs/**`、`scripts/**`、`docs/traceability/progress.json`、`package.json`（零新依赖）
- 全部既有测试文件

## 执行要求

1. **前置检查**：读适用 AGENTS.md；SHA-256 核对本包 inputs.json；不一致即停止报告阻塞。声明假设、编辑范围与实际执行模型。先跑 `npm test` 记录基线。
2. **测试先行**：按五项验收先写失败测试（含护士台观察同源对账、候选集枚举、清除断言），保存失败输出与退出码。
3. **最小实现转绿**：候选纯函数＋路由＋页面＋页位替换；重构后复跑门禁。
4. **回归**：四门禁全绿，保存原始日志。
5. **浏览器验证**：1920×1080 巡航走查个人画像页（含空候选/故障/真实未接入/过期态），截图落盘。

## 必交产物

`docs/reference/handoffs/DASH-HALL-PROFILE-001/<run-id>/`：`report.md`、`evidence/`（test-initial-failure.log、test-output.txt、lint-output.txt、build-output.txt、progress-output.txt、浏览器断言记录与截图）、`inputs.json`（执行时复核）、`receipt.md`（声明 implemented 不自签）。

## 完成条件

必交文件齐备非空；五项验收逐项覆盖；四门禁退出码 0；既有套件零回退；声明 implemented 待独立审计。

## 交回方式

```text
DASH-HALL-PROFILE-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-HALL-PROFILE-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 该端点不复用、不代理护士台端点；投影字段白名单实现（服务端只组装允许字段），不得把护士台响应整包透传后前端隐藏。
- displayLabel 不得包含姓氏（不得使用「李XX」类脱敏姓名），格式如「222 床 · 在住长者」。
- 审计按克制原则备妥待命，可与巡航/房间/平面切片合并一次「大厅巡航」审计执行。
