# DASH-UI-RESKIN-001 实施任务包

版本：DASH-UI-RESKIN-2026-10-13-v1.0。日期：2026-10-13。责任方：Gemini 3.8 Flash（用户 2026-10-13 指定本包执行者）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-UI-RESKIN-001~006 以本文为准，派发即冻结。

## 任务目标

将已实现并独立验收的双看板（大厅运营维度、大厅设备维度、维度切换弹层、护士台 Phase 1）按冻结设计基线换肤，并完成设备生命周期命名对齐（OPEN-15 裁决落地）与护士台审计三项轻微修正（F-01/F-02/F-03）。

三条铁律：

1. **换肤不改变任何已验收行为语义**（状态机、错误码、隔离、口径数值），唯一例外是本包显式声明的三项修正与命名对齐；
2. **设计令牌是唯一视觉真相源**：组件内硬编码十六进制色归零，视觉值一律引用 [tokens.css](../../design/tokens.css)；
3. **命名对齐改口径不改数值**：设备生命周期状态名以 v1.1 新枚举为准，已验收算例数值（覆盖率 9/10、在线率 10/12 等）保持不变。

## 冻结输入

- 设计基线：[ui-design-language.md](../../spec/ui-design-language.md) DASH-UI-DESIGN-2026-01-15-v1.0（frozen）＋ [tokens.css](../../design/tokens.css) ＋ [mockups/](../../design/mockups/) 五张设计稿
- 命名口径：[hall-device-perspective.md](../../spec/hall-device-perspective.md) v1.1（含新旧映射表）、[device-lifecycle.md](../../spec/device-lifecycle.md)
- 行为边界（已验收，回归对象）：[hall-operations-overview.md](../../spec/hall-operations-overview.md) v1.0、[hall-api-feed.md](../../spec/hall-api-feed.md) v1.0、[nurse-station-phase1.md](../../spec/nurse-station-phase1.md) v1.0、[perspective-switch.md](../../spec/perspective-switch.md) v1.2、[error-protocol.md](../../spec/error-protocol.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)、[operations-metrics-dictionary.md](../../spec/operations-metrics-dictionary.md) v1.0
- 修正项裁定：[DASH-NURSE-PHASE1-001-final-acceptance.md](../reviews/DASH-NURSE-PHASE1-001-final-acceptance.md)（F-01/F-02/F-03）
- 输入清单与 SHA-256：`DASH-UI-RESKIN-001.inputs.json`（本包同级目录，派发时已生成；`frozenInputs` 为规范/设计输入，`baselineWorktree` 为被修改源码的当前基线）

## 验收范围

### DASH-UI-RESKIN-001

**Given** 大厅运营维度页、设备维度页、维度切换密码弹层已实现；
**When** 以 1920×1080 视口渲染，与 docs/design/screenshots/ 的 hall-operations.png、hall-device.png、hall-switch.png 同屏对比；
**Then** 结构分区、状态语义、字阶层级与实渲图一致（差异清单逐项说明理由）；全部视觉值命中 tokens.css 令牌，组件内无硬编码十六进制色；1280×720 按 §6.3 等比缩放可读。

### DASH-UI-RESKIN-002

**Given** 护士台 Phase 1 已实现；
**When** 以 1920×1080 视口渲染，与 nurse-station.png 同屏对比；
**Then** 浅色作业体系命中设计基线（顶栏压舱条、列表行高 60px、观察卡字阶、状态点+文字同现）；视觉值全部命中令牌，无硬编码十六进制色。

### DASH-UI-RESKIN-003

**Given** OPEN-15 裁决（以 device-lifecycle 7 态为唯一口径）与 hall-device-perspective v1.1 映射表；
**When** 检查演示台账、聚合接口与生命周期面板；
**Then** `server/data/demo-devices.json`、`server/routes/device-perspective.mjs`、设备维度面板及护士台设备状态展示统一使用 gifted/pending_install/installed_unverified/verified/sampling/suspended/decommissioned；覆盖率 90.0%（9/10）、在线率 83.3%（10/12）等已验收算例数值不变；界面与接口响应中不再出现旧命名（planned/registered/bound/paused/unbound/retired）。

### DASH-UI-RESKIN-004

**Given** 设计基线 §7 状态视觉语言总表；
**When** 逐态触发 loading/empty/invalid-data/error/expired/not-connected(real)/demo/小样本不足；
**Then** 各态按总表呈现且不只靠颜色区分（形状+颜色+文字同现）；每态可截图复现。

### DASH-UI-RESKIN-005

**Given** 终裁文件三项修正裁定；
**When** 触发对应路径；
**Then** F-01：空数据空态文案为「暂无床位数据」（搜索无结果可保留「无匹配的床位记录」）；F-02：URL bed 参数指向不存在床位时工作区显示「床位不存在或已移除」空态，不静默选中其他床位；F-03：体温 0 正常渲染为 0（null/undefined 判断），心率/血氧/血压 0 值行为不回归。

### DASH-UI-RESKIN-006

**Given** 换肤与命名对齐完成；
**When** 回归运行 lint/test/build/progress 及既有行为路径；
**Then** `npm test` 全绿（允许为命名对齐更新测试中的状态名断言，禁止改变数值断言）、`npm run lint` 0 错误、`npm run build` 成功、`node scripts/progress.mjs --no-open` 退出码 0；大厅 FEED 四项、DEVICE 六项、NURSE 八项已验收行为语义不回退（错误码、隔离边界、切换流程、过期/空床/未绑定路径）。

## 允许编辑范围

**可修改**：
- `src/views/HallOperationsPerspective.vue`、`src/views/HallDevicePerspective.vue`、`src/views/NurseStation.vue`
- `src/components/PerspectiveSwitcher.vue`、`src/components/nurse/BedList.vue`、`src/components/nurse/PatientWorkspace.vue`、`src/components/nurse/ObservationCard.vue`
- `src/App.vue`、`src/main.ts`（引入令牌源文件）
- `server/routes/device-perspective.mjs`、`server/data/demo-devices.json`（命名对齐）
- `tests/*.test.ts`（命名断言同步；数值断言不变）
- 可新增样式入口文件（如 `src/styles/`）与硬编码色扫描脚本

**不得修改**：
- `docs/spec/`、`docs/adr/`、`docs/design/`、`docs/traceability/`、`docs/engineering/` 下任何文件
- `server/routes/nurse-api.mjs`、`server/routes/switch-perspective.mjs`、`server/hall-api.mjs` 的行为语义（错误码、隔离、切换校验）
- `server/data/demo-beds.json`、`demo-patients.json`、`demo-observations.json`、`demo-device-alerts.json`
- 数值口径：运营聚合与设备聚合的分子/分母/算例结果

## 执行要求

### 1. 前置检查
- 读取适用 AGENTS.md
- 以 SHA-256 核对 `DASH-UI-RESKIN-001.inputs.json`（PowerShell `Get-FileHash` 或 Node `crypto`，自行计算比对），声明假设、允许编辑范围与依赖
- 声明实际执行模型；固定为 Gemini 3.8 Flash，不可用则报告阻塞，不换模型
- 执行模型无图像输入能力时（如 Gemini/GLM 系列）：同屏对比（RESKIN-001/002）允许以程序化方式核验（DOM 结构断言 + 像素级 diff + 令牌命中扫描），报告中须如实声明"未经人眼/多模态目视"；截图仍须全部落盘，供架构方与独立审计目视复核

### 2. 测试先行
为 DASH-UI-RESKIN-003/005 先写失败测试（命名枚举断言、F-01 文案、F-02 空态行为、F-03 体温 0 渲染），保存失败输出与退出码；再最小实现转绿。视觉项（001/002/004）以截图与同屏对比为验收证据。

### 3. 实现
- 在 `src/main.ts`（或单一样式入口）引入 `docs/design/tokens.css` 为唯一令牌来源，不复制分叉令牌值
- 大厅深色体系（`--dk-*`）、护士台浅色体系（`--lt-*`）按设计基线构件规格落位
- 命名对齐按 v1.1 映射表逐处替换；演示台账各设备状态迁移到新枚举且分布不破坏已验收算例
- 完成 F-01/F-02/F-03 三项修正
- 硬编码色扫描归零：`grep -rInE "#[0-9A-Fa-f]{3}([0-9A-Fa-f]{3})?\b" src --include="*.vue" --include="*.ts" --include="*.css"` 应无输出（如有豁免，报告中逐项说明理由）

### 4. 转绿与回归
`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全部通过，保存原始日志。

### 5. 浏览器验证与同屏对比
启动 `npm run dev:api`（127.0.0.1:3100）与 `npm run dev`（localhost:5173），1920×1080 视口：
- 五个画面各至少 1 张实现截图，与 docs/design/screenshots/ 对应实渲图同屏对比，输出差异清单（含理由）
- 状态画廊逐态截图（RESKIN-004）
- 设备维度生命周期面板截图（供 OPEN-15 定向复核使用）
- 1280×720 大厅两页各 1 张缩放截图

### 6. 证据收集
测试/lint/build/progress 原始日志、失败测试初始输出、全部截图、差异清单、硬编码色扫描输出、输入哈希核对结果。

## 必交产物

在 `docs/reference/handoffs/DASH-UI-RESKIN-001/<run-id>/` 创建：

1. **report.md**：包版本、执行模型、输入哈希核对、实际编辑文件清单、六项验收逐项说明、同屏对比差异清单、已知限制
2. **evidence/**：test/lint/build/progress 日志、初始失败测试输出、截图（五画面 + 状态逐态 + 生命周期面板 + 720p）、`hardcoded-color-scan.txt`
3. **inputs.json**：执行时输入哈希复核结果
4. **receipt.md**：执行摘要、证据索引、状态声明 implemented（不自签验收）

## 完成条件

- 必交文件真实存在且非空；六项验收逐项覆盖
- 测试全绿、lint/build/progress 退出码 0
- 硬编码色扫描归零或有逐项豁免说明
- 声明 implemented，等待独立审计

## 交回方式

```
DASH-UI-RESKIN-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-UI-RESKIN-001/<run-id>/report.md
证据目录：docs/reference/handoffs/DASH-UI-RESKIN-001/<run-id>/evidence/
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
同屏对比：五画面完成，差异清单 <N> 项
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/设计资产/追踪，规范缺口交回架构方。

## 后续（不属本包）

- 本包交付后由独立审计复现六项验收；OPEN-15 触发的 DEVICE-001 生命周期面板展示口径定向复核以本包证据为对象，不推翻了了既有六项签收。
- 护士台 Phase 2（NA-004~008 写路径）为另一切片，验收编号 DASH-NURSE-OP-001/002，待 saas 业务契约对齐后冻结。
