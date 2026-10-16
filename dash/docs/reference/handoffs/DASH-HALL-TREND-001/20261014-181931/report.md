# DASH-HALL-TREND-001 实施报告

- **run-id**：20261014-181931
- **包版本**：DASH-HALL-TREND-2026-10-14-v1.0（本包即冻结契约，验收编号 DASH-HALL-TREND-001~004）
- **执行模型**：kimi-for-coding（用户按次选择的执行会话；本会话执行，中途未更换、未遇不可用）
- **环境**：Windows NT 10.0.26200.0，Node v24.13.1，npm 11.13.0，Chrome 154（puppeteer-core 无头 1920×1080）

## 1. 哈希核对（前置检查）

以 PowerShell `Get-FileHash -Algorithm SHA256` 实测，与同级 `DASH-HALL-TREND-001.inputs.json` 逐项比对：

- 冻结输入 8 项（7 份 SPEC/协议 + AGENTS.md）：**8/8 一致**
- 基线工作区 5 项（server / controller / 视图 / 两个测试文件）：**5/5 一致**
- 合计 **13/13 一致**，无哈希漂移；明细见本目录 [inputs.json](inputs.json)。

适用 AGENTS.md 为 `dash/AGENTS.md`（上级目录无 AGENTS.md）；工作协议已遵守：测试先行、只实施明确交接范围、不修改 SPEC/ADR/追踪、不自行签收。

## 2. 假设声明

1. `HallOverviewState` 新增 `trend?: HallOverviewTrend`，**仅在快照携带且趋势校验通过时携带**；loading/error/invalid-data/not-connected 及无趋势快照不携带该字段，既有测试的全部 state `toEqual` 断言零改动通过（与 DASH-HALL-OPS-SMP-001 的 `isProtected` 可选字段同法）。
2. 趋势随快照**一起返回**（server 将 `trend` 置于 snapshot 体内），controller 独立校验后提升到 state 顶层 `trend`（快照本体重建不含趋势，保持 `hall-ops/1` 冻结形状）；大厅投影约束不冲突——趋势只含机构日级聚合 `{date, occupied, occupancyRate}`，无个体/床号/姓名。
3. 畸形趋势（窗口/点数/日期连续性/逐点公式/300s 有效期任一不满足）**整体丢弃为不携带 trend**，不熔断冻结的床位快照契约、不伪造数字（spec 未定义坏趋势语义，此为实现裁量，已用测试钉住）。
4. 趋势的 300s 有效期锚定**趋势自身 generatedAt**，与快照有效期相互独立：过期快照内嵌趋势早于快照过期（过期快照 generatedAt=now−10min，趋势有效期至 now−5min）。
5. 演示序列（T5 确定性合成、无随机）：standard/expired 为围绕基线 24 的固定序列 `[23,25,20,22,24,26,24]`；small-sample 含 3 人日（D-2、D-0）与 0 人日（D-4）；empty 全 0；新增 `trend-protected` 场景全 3 人（合法快照 40/3/35/2）用于验证「暂无趋势数据」占位。
6. 供数故障 → 503 `SERVICE_UNAVAILABLE` 的自动化证据采用注入 fetch 的 provider/controller 级测试（镜像既有 generic-503 模式）：本端点既有 `error` 场景 500 `DEMO_UPSTREAM_ERROR` 由先前几包冻结，按「不得改动既有场景与行为路径」未变更；`space=real` 的 503 证据直接取自本地服务端。
7. 无组件级 DOM 测试设施（vitest node 环境），页面侧行为以「controller 契约测试 + 浏览器 DOM 程序化断言（23 项）」双轨证明，沿用本仓库既有证据模式。

## 3. 编辑清单

任务包授权范围内 5 个文件，均为最小增量修改：

| 文件 | 修改内容 |
| --- | --- |
| `server/hall-api.mjs` | **仅新增**：`trend-protected` 场景（ALLOWED_SCENARIOS + 快照分支）；`shanghaiDayString`/`demoTrendRate`/`buildDemoTrendOccupiedSeries`/`buildDemoTrend` 确定性趋势构造；standard/empty/expired/small-sample 快照**新增** `trend` 字段（invalid/error 行为路径零改动） |
| `src/features/hall-overview/index.ts` | `HallOverviewTrendPoint`/`HallOverviewTrend` 类型；`state.trend?` 可选字段；`validateTrend`（窗口/7 点/日期连续/逐点公式/300s）；`load()` 快照分支挂载 trend（empty/ready/expired 全部分支）；`HallOverviewDemoScenario` 增加 `'trend-protected'` |
| `src/views/HallOperationsPerspective.vue` | 趋势面板由静态占位改为真实渲染：网格线+百分比轴、折线（仅连接有效点）、逐点标签（脱敏日 "—"+虚线点）、小样本提示「人数不足 5 人，暂不公开展示」、全无效序列占位「暂无趋势数据」；头部窗口标签「窗口 近 7 日 · 日级聚合（DASH-TRENDS-2026-10-14-v1.0）」与口径 caption；页脚新增验证按钮「7 日趋势全保护」；新增样式 |
| `tests/hall-overview.test.ts` | 新增 DASH-HALL-TREND-001~004 公共接口测试（11 例） |
| `tests/hall-api-feed.test.ts` | 新增趋势 HTTP 契约测试（7 例：standard 形状/300s/D-0、real 503 无趋势、SERVICE_UNAVAILABLE 映射、small-sample 脱敏、trend-protected 供数与 400 门、过期保留） |

未修改：`docs/` 既有文件、`scripts/`、`server/routes/`、`server/data/`、`server/hall-api.d.mts`、其他 src 文件（含护士台）、守恒不变量、SMP 既有行为、既有场景（standard/empty/expired/invalid/error 的响应体与状态路径零改动）。本目录交付物为任务包必交产物（新建）。

**实现后哈希**（版本绑定；dash/ 无 git 提交身份，按 delivery-evidence 规则以哈希清单为索引）：

```
FA545594C28595115792C007CA6211B3C155B3F8F11438BD7D1EA2C241782DE8  server/hall-api.mjs
7F2F0506B52CECD325DCD4A6E5374879F4FCA6DC675EE612E5C2521E581EB851  src/features/hall-overview/index.ts
A4A5C0E0BDEE4430DCB3014FD04BA952526B754AB8A5438408B92156D84EDAF7  src/views/HallOperationsPerspective.vue
D26D99BA78AB9BCD171A5E50B77193450C3342E81A1A42512B0D11E7968E42F6  tests/hall-overview.test.ts
D1EC2752D6CBF2B33FEC433980C7DE9461B104F8A8BBEBE47440E31E7E5FEB3B  tests/hall-api-feed.test.ts
```

## 4. 测试先行记录

1. 先写失败测试后运行 `npm test`：**11 failed / 80 passed（91），退出码 1**（`evidence/test-initial-failure.log`）。失败面恰为本包趋势用例（TREND-001×2、002×3、003×1、004×1、HTTP 侧×4）；全部既有用例（80）与 real-503/400 门/SERVICE_UNAVAILABLE 映射在实现前即通过（回归锚点）。
2. 最小实现转绿：**91 passed / 91，退出码 0**（`evidence/test-output.txt`）。

## 5. 四项验收逐项说明

### DASH-HALL-TREND-001（趋势数据与快照契约）— 通过

- Controller：`trend.window='7d'`、`points` 恰 7 点、每点键集恰 `{date, occupied, occupancyRate}` 且 `occupancyRate === occupied/40`（toCloseTo 1e-12）、`validUntil − generatedAt = 300000ms`、D-0=快照日（Asia/Shanghai，UTC+8 固定偏移）（`tests/hall-overview.test.ts` TREND-001 用例）。
- HTTP：standard 快照 `trend` 形状断言同上 + 无 `sparkline`/`mom`/`kpiTrends` 字段（`tests/hall-api-feed.test.ts`）。
- 页面：折线 7 点＋窗口标签「近 7 日」渲染（浏览器 STD-TREND-WINDOW-LABEL / STD-TREND-7-POINTS / STD-TREND-RATES / STD-TREND-LINE-ALL-VALID）。
- T4：ready 态 state 恰 5 键（仅新增 `trend`）、响应体无 sparkline 字段、页面 KPI 卡无 svg/sparkline 元素、无环比数值（TREND-T4-NO-SPARKLINE / TREND-T4-NO-MOM-VALUE；「— 无环比口径」为既有占位声明文字，非数值）。

### DASH-HALL-TREND-002（小样本保护）— 通过

- Controller：在住 3 人日 `occupancyRate=null`（D-2、D-0）；在住 0 人完整日 rate=0（显示 0.0%，字典 §1.4.2）；totalBeds=0 逐点 null（§1.4.1）；整序列 3 人 → 7 点全 null（占位输入）（TREND-002 用例）。
- HTTP：small-sample 快照趋势含脱敏日与 0 人日；trend-protected 快照 7 点全 3 人全 null（feed 用例）。
- 页面：小样本日 "—"＋提示「人数不足 5 人，暂不公开展示」、0.0% 日、折线跳过脱敏点（5 有效点连接）、无 7.5%/"3人" 泄露（SMP-TREND-* 断言）；全保护序列占位「暂无趋势数据」且无折线（TP-TREND-EMPTY / TP-TREND-NO-LINE）。

### DASH-HALL-TREND-003（隔离与故障契约）— 通过

- `space=real` → 503 `REAL_SOURCE_NOT_CONNECTED`，响应体无 `trend`/`points`（feed 用例 + 既有 DASH-HALL-FEED-002）；controller 侧 not-connected 态零业务数据（TREND-003）。
- 供数故障 → 503 `SERVICE_UNAVAILABLE` 映射 controller `error` 态、无 `points`、不回退演示（注入 fetch 双处测试）。
- 快照过期 → 状态 `expired` 且**保留已读趋势**（7 点全在），页面显著标注「快照已过期」横幅+徽章，不静默清空（EXP-TREND-* 断言）。

### DASH-HALL-TREND-004（回归与工程门禁）— 通过

- SMP/字典锚点在趋势挂载下不回退：60.0%（TC-OCC-01）、SMP 脱敏（TC-OCC-04）、空态（TC-OCC-03）全绿（TREND-004 用例 + 既有 SMP-001~004 用例零改动通过）；守恒不变量与 0/5 边界由既有 80 例证明。
- 工程门禁：`npm test` 91/91、退出码 0；`npm run lint`（vue-tsc + eslint）0 错误、退出码 0；`npm run build` 成功、退出码 0；`node scripts/progress.mjs --no-open` 退出码 0（四份日志见 evidence/）。

## 6. 浏览器验证（1920×1080）

- 实际启动命令：`DASH_LOCAL_API_PORT=3101 npm run dev:api -- --demo-scenarios` + `DASH_LOCAL_API_PORT=3101 npm run dev -- --port 5174 --strictPort`（5173 被遗留 vite 进程占用，未处置；验证改用 5174，与既有进程隔离）。
- 程序化断言 **23/23 通过**（`evidence/browser-verification.json` / `.log`），网络记录确认页面实际请求 `scenario=small-sample`/`expired`/`trend-protected`。
- 截图：`screenshot-trend-standard-1920x1080.png`（7 点折线+窗口标签+60.0% 回归）、`screenshot-trend-small-sample-1920x1080.png`（"—"+提示+0.0%+KPI 脱敏）、`screenshot-trend-expired-1920x1080.png`（过期标注+趋势保留）、`screenshot-trend-protected-1920x1080.png`（暂无趋势数据占位）。

## 7. 限制与说明

1. **状态：implemented，待独立审计**；本报告不构成自审签收。按用户 2026-10-14 审计派发克制约定，不自动派发独立审计，由架构方按需决定。
2. T4（KPI 迷你趋势线/环比）与 T5（真实投影）按要求未启用/未实现；T2（迟到修正）不回溯改写，未实现。护士台/设备维度趋势不在本包，未触碰。
3. 视觉按用户常设裁定以程序化证据为准；截图落盘供最终统一人工核验（本轮执行模型具备图像输入能力，已人工目检标准/小样本两张截图：渲染正确、脱敏无泄露）。
4. `dash/` 在 git 仓库 `D:\Project\中科安樵`（HEAD 0e3b466）中未入库，版本绑定依赖本报告 SHA-256 清单。
5. 验证期间发现本机 5173 端口存在遗留 vite 进程（PID 19100，非本会话启动）；未予处置，验证改用 5174 完成。缺口交回架构方知悉。
6. 无规范缺口需要补交：实现严格对齐 operations-trends v1.0（T1~T5）与字典 §1.4/§1.5/§4.4；若后续 SPEC 有异议，交回架构方裁决。
