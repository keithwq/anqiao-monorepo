# DASH-MERGED-POSTDELIVERY-AUDIT-001 — 独立审计报告

- **run-id**：`20261015-075045`
- **审计类型**：独立审计（合并切片后置审计；实施会话与审计会话零共享上下文）
- **审计执行模型**：kimi-k3（DeepSeek Harness coding agent，本独立审计会话执行，中途未更换）
- **审计会话**：`independent-audit-session-DASH-MERGED-POSTDELIVERY-AUDIT-001-20261015-075045`（父代理 `session-27f02bd5-c6eb-4ff9-b53e-0a1ceee4bd2e` 的子代理；独立于实施会话）
- **被审范围**：
  - A) DASH-HALL-DEVICE-TREND-001~004（契约：`docs/spec/device-trends.md` v1.0，`DASH-DEVICE-TRENDS-2026-10-15-v1.0`；实施会话 kimi-k3，run `20261015-021001`）
  - B) DASH-HALL-ADMISSION-001~003（契约：`docs/engineering/task-packages/DASH-HALL-ADMISSION-001.md` v1.0，`DASH-HALL-ADMISSION-2026-10-14-v1.0`；实施会话 grok-4.7，run `20261014-233015`）
  - C) UI 缺陷修复 DASH-UI-LAYOUT-FIX-001（缺陷修复，仅作 findings/检查项记录，不升级业务验收编号；实施会话 kimi-k3，run `20261015-020819`）
- **审计时间**：2026-10-15 07:50 ~ 08:10（+08:00）
- **执行环境**：Windows；Node v24.13.1；npm 11.13.0；Vitest 5.0.4；真实 Chrome（puppeteer-core）；API `127.0.0.1:3188`（`--demo-scenarios`）；预览 `127.0.0.1:5188`（vite preview，基于本次独立 build 的 dist）

## 1. 独立性与方法声明

本会话与实施会话零共享上下文；不把实施报告当作结论依据，只把实施报告、receipt 与 inputs 清单作为**被审输入对照**（交叉核对文件哈希与声明范围）。以下全部结论来自本会话独立执行：

1. 独立运行四项门禁：`npm test`、`npm run lint`、`npm run build`、`npm run progress -- --no-open`，原始日志与退出码落盘。
2. 独立编写并运行 HTTP/单元级探针（`audit-http-probe.mjs`）：重新装载演示设备数据、按冻结口径 DT2/DT3 公式**独立重算**在线率/采样量序列并对照快照；另验证 real 503 / 供数故障 503 / 过期保留 / 空系集 / 非法参数 / 泄漏扫描 / hall-overview 旧路径不回退。
3. 独立编写并运行 ADMISSION 纯函数探针（`audit-admission-probe.mjs`）：Node 24 原生 TS 剥离直接调用生产模块 `projectSaasRoomState` 与 `createHallOverviewController`，独立构造 001/002/003 全部算例与反例。
4. 独立编写并运行 Puppeteer 真实 Chrome 探针（`audit-browser-probe.mjs`）：复现设备趋势页签、双 SVG 折线、单位/窗口/来源标签、error/expired/trend-empty/real 状态；并复现多视口布局（见 §6）。
5. 补充对抗探针（`audit-supplementary-probe.mjs`）：KPI 无 sparkline/环比、2 台设备小样本豁免、无图表库依赖、整包响应个体/床位标识泄漏扫描。
6. 审计前后对被审文件做 SHA-256 快照，确认未修改 SPEC/ADR/progress.json/既有产物；本审计只写授权新目录 `docs/reference/audits/DASH-MERGED-POSTDELIVERY-AUDIT-001/20261015-075045/`。

## 2. 输入与版本核对

- 冻结输入哈希：DEVICE-TREND 契约冻结输入 **8/8** 与派发 manifest（`DASH-HALL-DEVICE-TREND-001.inputs.json`）一致；ADMISSION 契约 **8/9** 一致，唯一差异为 `AGENTS.md`（manifest `1A4EEA58…` vs 当前 `BCD2B9E8…`，属派发后治理文档漂移，见 F-01）。SAAS-MAP 冻结输入（task-package/mapping/report）3/3 一致。
- 实施产物哈希：DEVICE-TREND 三项（`device-perspective.mjs`、`hall-api.mjs`、`hall-device.test.ts`）与实施报告一致；`HallDevicePerspective.vue` 因后续 UI-LAYOUT-FIX 允许编辑面改动而不同（见 F-02）。ADMISSION 三项编辑文件与实施报告全部一致；`server/hall-api.mjs` 因后续 DEVICE-TREND 允许编辑面改动而不同（报告 `FA545594…` → 当前 `99D3FF64…`，该文件本就是 DEVICE-TREND 任务包允许编辑文件）。
- 受保护文件（SPEC、ADR、`progress.json`、`package.json`）审计前后哈希不变。
- 完整哈希清单见 `input-manifest.json`。

## 3. 门禁（独立执行）

| 命令 | 结果 | 退出码 | 证据 |
| --- | --- | --- | --- |
| `npm test` | 7 文件 / **119/119 passed** | 0 | `evidence/raw/test-output.txt` |
| `npm run lint` | vue-tsc + eslint 通过 | 0 | `evidence/raw/lint-output.txt` |
| `npm run build` | vite build 成功（41 modules） | 0 | `evidence/raw/build-output.txt` |
| `npm run progress -- --no-open` | 总览刷新，progress.json 未改 | 0 | `evidence/raw/progress-output.txt` |

## 4. 逐项验收结论

### A) DASH-HALL-DEVICE-TREND-001~004（7 项业务验收中的 4 项）

#### DASH-HALL-DEVICE-TREND-001 — **closed**

独立证据：
- HTTP/单元探针：标准演示快照 200，`trend.window='7d'`、恰 7 个 Asia/Shanghai 升序日期点（D-6…D-0，末点=快照自然日）；按冻结口径独立重算 DT2 在线率 `[9/12,11/12,10/12,8/12,10/12,11/12,10/12]` 与 DT3 采样量 `[292,275,340,0,324,308,324]` 与快照逐点一致；D-0 在线率=快照 runtime 在线率、D-0 采样量=当日采样 324；快照与趋势有效期均 300s。
- 浏览器探针（真实 Chrome）：默认「当日」页签 MetricRow 正常；切「近 7 日」页签渲染两条独立 SVG 折线（`aria-label="近 7 日在线率折线"` / `"近 7 日采样量折线"`），每条 7 点 7 标签；单位「单位：%」「单位：次」、窗口「窗口：近 7 日 · 日级聚合」、来源/口径说明含「演示空间」「在线率=在线设备/应在线设备」；7 个日期标签升序。
- 截图：`device-trend-7d-1920x1080.png`、`device-trend-7d-1280x720.png`（实际目视：两条折线、7 点、单位与日期标签可见）。

#### DASH-HALL-DEVICE-TREND-002 — **closed**

独立证据：
- 空设备系集 → 7 点 `onlineRate`/`samplingCount` 全 `null`（整序列无有效值输入）；无采样日（D-3）`samplingCount=0`；既有 `coverageRateFormatted`/`onlineRateFormatted` 分母为 0 时显示 `-`。
- 浏览器探针：`trend-empty` 场景切「近 7 日」显示「暂无趋势数据」占位且不渲染折线。
- 小样本豁免：2 台设备系集在线率仍返回数字（`100.0%`，趋势 D-0 一致），响应不含「人数不足」文案；设备指标不触发 5 人小样本保护。

#### DASH-HALL-DEVICE-TREND-003 — **closed**

独立证据：
- `space=real` → 503 `REAL_SOURCE_NOT_CONNECTED`，响应无 trend/points；单元层 real 聚合快照无 trend 字段。
- 供数故障 `scenario=error` → 503 `SERVICE_UNAVAILABLE`，无旧/演示趋势回退。
- 过期场景 → 200，`generatedAt` 过去、`validUntil` 过去、有效期仍 300s、趋势 7 点保留；浏览器显示「快照已过期」徽标与趋势保留提示。
- 演示/真实隔离与禁止字段：演示快照+趋势整包泄漏扫描通过（无 `residentId/bedId/wardId/simId/profileId/displayName/姓名/床号/金额/费用/B-101/R-101/W-01` 等个体、床位、财务与演示标识）；非法 space → 400 `INVALID_REQUEST`；`--demo-scenarios` 关闭时场景参数 → 400 `INVALID_REQUEST`（既有路由错误语义保留）。
- 浏览器：`space=real` 页面显示「真实数据未接入」+「【真实模式 (未接入)】」徽标，无演示趋势。

#### DASH-HALL-DEVICE-TREND-004 — **closed**

独立证据：
- 趋势页签并入「运行与数据质量」卡内：浏览器断言 `stage-main > section` 仍为 **3**（KPI 行 / 行2 / 行3），未新增顶层网格行。
- 既有设备切片回归：快照 `schemaVersion='hall-device/1'`、`coverageRateFormatted='90.0%'`、`onlineRateFormatted='83.3%'`、当日采样 324、告警 `{total:5,resolved:3,pending:2}`、状态分布 `{gifted:1,pending_install:1,installed_unverified:1,verified:1,sampling:9,suspended:0,decommissioned:0}` 全部复现；维度切换 POST `/api/switch-perspective` 200 `kind=success`。
- 不启用 KPI 迷你趋势线/环比/预测：KPI 卡内 SVG 数 = 0，文案无「环比/预测」；未新增图表库依赖（package.json 无 chart.js/echarts/d3 等，SVG 手绘）。
- 四门禁独立复跑全绿（§3）。

### B) DASH-HALL-ADMISSION-001~003（7 项业务验收中的 3 项）

#### DASH-HALL-ADMISSION-001 — **closed**

独立证据（`audit-admission-probe.mjs`，直接调用生产 TS 模块）：
- 给定 `data.totalBeds=3, occupied=1, vacant=1, reserved=1`（可带 `floors`、`occupancyRate`），`projectSaasRoomState` 返回 `hall-ops/1` 快照：四数同值、`occupied+vacant+reserved===totalBeds`、`space='demo'`、`institutionLabel='示例养老机构'`。
- 快照键集恰为 `beds/generatedAt/institutionLabel/schemaVersion/snapshotId/space/validUntil`；不包含 `occupancyRate`、`floors`、`floorId`、床号、`profileId`、`displayName`、姓名等（序列化泄漏扫描通过）。

#### DASH-HALL-ADMISSION-002 — **closed**

独立证据：
- 投影 4/1/2/1 后喂给现有 `createHallOverviewController`：`status='ready'`、`occupancyRate=null`、`isProtected=true`、`protectionReason='small-sample'`（不入住率百分比，不展示 saas 的 0.25）。
- 投影 0/0/0/0 后：`status='empty'`、`occupancyRate=null`；controller 判断未改（函数体与冻结基线一致）。

#### DASH-HALL-ADMISSION-003 — **closed**

独立证据：
- 非法输入全部 `{ok:false}` 且不返回床位快照：缺字段、负数、非整数、四数不守恒、正文含 `isDemo`/`space`（顶层或 data 层）、saas 错误信封、beds 明细数组、`REAL_SOURCE_NOT_CONNECTED` 信封。
- 旧路径不回退：既有大厅演示 provider 仍返回 40/24/12/4；真实 provider 仍 `{kind:'not-connected'}`；HTTP 层 `/api/dash/hall-overview?space=demo` 仍 40/24/12/4、`?space=real` 仍 503 `REAL_SOURCE_NOT_CONNECTED`。
- 投影函数不发 HTTP、不读环境变量（调用路径无网络依赖）。

### C) DASH-UI-LAYOUT-FIX-001（findings/检查项，不升级业务验收编号）

#### CHECK-UI-LAYOUT-CENTERING — **closed（检查项）**

独立证据（`audit-browser-probe.mjs`，真实 Chrome 程序化测量 `getBoundingClientRect` + `getComputedStyle`）：

| 视口 | 舞台视觉盒（两视图一致） | scale | 中心偏差 | 完整可见 | 横向溢出 |
| --- | --- | --- | --- | --- | --- |
| 1920×1080 | `(0,0) 1920×1080` | 1.0000 | 0.00px | 是 | 无 |
| 1280×720 | `(0,0) 1280×720` | 0.6667 | 0.00px | 是 | 无 |
| 1536×864 | `(0,0) 1536×864` | 0.8000 | 0.00px | 是 | 无 |
| 1366×768 | `(0.3,0) 1365.3×768` | 0.7111 | 0.00px | 是 | 无 |
| 800×600 | `(0,75) 800×450` | 0.4167 | 0.00px | 是 | 无 |
| 2560×1440 | `(320,180) 1920×1080` | 1.0000 | 0.00px | 是 | 无 |
| 3840×2160 | `(960,540) 1920×1080` | 1.0000 | 0.00px | 是 | 无 |
| 360×640 / 390×844（移动） | `position:static`、`transform:none`、舞台宽=视口宽 | — | — | 自然流可滚动 | 无（scrollWidth=clientWidth） |

- 运营与设备两个视图在桌面 7 组视口共 14 项测量全部 ≤1px 中心偏差且完整可见；移动 2 组 × 2 视图共 4 项全部无横向溢出。
- 截图（实际目视核对）：`device-1920x1080.png`（1:1 居中）、`device-1280x720.png`（等比缩放居中）、`operations-mobile-390x844.png`、`device-mobile-390x844.png`。
- 对应完成条件 1/2 全部满足；条件 3 门禁见 §3 全绿；未修改 progress.json 签收状态（审计前后哈希不变）。

## 5. 发现（findings）

| ID | 级别 | 内容 | 影响 |
| --- | --- | --- | --- |
| F-01 | minor（观察） | `DASH-HALL-ADMISSION-001.inputs.json` 中 `AGENTS.md` 哈希 `1A4EEA58…` 与当前工作树 `BCD2B9E8…` 不一致，属派发后治理文档更新（progress.json 历史记录多次 AGENTS.md 更新）。ADMISSION 验收语义来自冻结任务包本身（哈希未变），不受影响。 | 不阻断；按交接效率规则 4「哈希不同本身不是业务失败」处理。 |
| F-02 | minor（观察） | `src/views/HallDevicePerspective.vue` 当前哈希 `4FAFFC38…` 与 DEVICE-TREND 实施报告 `C5DBB6FE…` 不同，原因=后续 UI-LAYOUT-FIX-001 在同一允许编辑文件上改动 `fitStage()`。本审计针对当前树做全部行为复现并全绿。 | 不阻断；两个任务包的编辑范围均允许该文件。 |

无阻断项、无反例未覆盖项。

## 6. 覆盖计数

- 业务验收：**7/7 逐项 closed**（DEVICE-TREND-001~004 ×4、ADMISSION-001~003 ×3），无 open / probe_error。
- 独立执行探针：HTTP/单元 19/19、ADMISSION 17/17、浏览器 27/27、补充对抗 5/5，合计 **68/68 断言通过**（均独立于实施者产物）。
- 门禁：4/4 退出码 0。
- UI 布局检查项：18/18（桌面 14 + 移动 4）通过，记为 findings 级 CHECK-UI-LAYOUT-CENTERING closed。
- 未修改任何代码、SPEC、ADR、`progress.json` 或既有产物；审计期间保护文件哈希前后一致。

## 7. 限制与边界（如实声明）

- 本审计覆盖本地演示只读路径；真实设备/入住投影仍待 OPEN-02/03，未做真实联调，也不冒充真实接入验收。
- 视觉证据采用程序化 DOM/几何断言与截图落盘；按用户常设裁定不做逐切片人工视觉审核。
- 截图均实际目视核对（两条折线、7 点、单位/日期标签、状态面板、舞台居中与移动无溢出）。
- 浏览器/HTTP 服务为本地隔离端口（3188/5188），未影响其他会话占用端口。

## 8. 签收建议

1. 7 项业务验收（DASH-HALL-DEVICE-TREND-001~004、DASH-HALL-ADMISSION-001~003）**建议签收**（closed，本地演示只读切片；升级 independently-accepted 的裁决与 acceptanceDecision 由架构方按证据状态契约生成）。
2. DASH-UI-LAYOUT-FIX-001 缺陷修复**建议接受**为已修复（findings/检查项 closed）；按任务包性质不新增业务验收编号、不写入 progress 验收状态。
3. F-01/F-02 为观察级 minor，不构成阻断；由架构方按既有治理流程知悉即可（不要求整轮回转）。
4. 真实投影、迟到修正与 saas 公共接口联调随 OPEN-02/03 另切片独立验收，不在本审计范围。

---

### 证据文件索引（均在本 run 目录）

- 报告：`audit-report.md`；结构化记录：`audit-record.json`；输入清单：`input-manifest.json`
- 原始日志：`evidence/raw/{test,lint,build,progress}-output.txt`、`evidence/raw/{http,admission,browser,supplementary}-probe.log`
- 结构化探针结果：`evidence/raw/{http,admission,browser,supplementary}-probe.json`
- 探针脚本：`evidence/scripts/{audit-http,audit-admission,audit-browser,audit-supplementary}-probe.mjs`
- 截图：`evidence/screenshots/`（device-trend-7d-1920x1080 / 1280x720、device-error / expired / trend-empty / real-notconnected、device-1920x1080 / 1280x720、operations/device-mobile-390x844 等）
