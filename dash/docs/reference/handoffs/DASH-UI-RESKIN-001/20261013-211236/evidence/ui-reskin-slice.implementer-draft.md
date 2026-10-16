# UI 换肤与命名对齐切片规格

版本：DASH-UI-RESKIN-2026-01-15-v1.0。状态：**frozen（设计约束）**。依据：[前端 UI 设计语言与版式基线](ui-design-language.md)（DASH-UI-DESIGN-2026-01-15-v1.0）、[设计令牌源](../../docs/design/tokens.css)、[设计资产门户](../design/README.md)、[设备生命周期](device-lifecycle.md)（OPEN-15 已裁）、各相关界面 frozen SPEC（hall-operations-overview、hall-api-feed、hall-device-perspective、perspective-switch、nurse-station-phase1、error-protocol、data-isolation-model）。

> **验收编号权威**：本切片的 Given/When/Then 验收编号以冻结实施任务包 [DASH-UI-RESKIN-001.md](../../../docs/engineering/task-packages/DASH-UI-RESKIN-001.md) 的 **DASH-UI-RESKIN-001~006** 为准（有冻结限制的派发即冻结契约）；本文提供实施必须遵守的设计约束与验收锚点，不另行定义验收编号。

## 0. 定位与排队

- 本切片是**纯视觉与展示口径**切片：实施代码的视觉呈现对齐冻结设计基线（五张实渲图），**不改变任何已验收行为语义**（状态机、错误码、隔离、权限边界）——行为变化一律走新切片（见 [ui-design-language §8 不变量](ui-design-language.md#8-不变量)）。唯一显式例外：任务包 DASH-UI-RESKIN-005 的 F-01/F-02/F-03 修正与 DASH-UI-RESKIN-003 的命名对齐（OPEN-15 落地）。
- 排队规则（[设计资产门户](../design/README.md#重要边界防误读)）：NURSE 审计收口后派发；设计基线已 frozen。NURSE 审计已由 [DASH-NURSE-PHASE1-AUDIT-001 收口终裁](../engineering/reviews/DASH-NURSE-PHASE1-AUDIT-001-acceptance.md) 与 [DASH-NURSE-PHASE1-001 最终验收裁决](../engineering/reviews/DASH-NURSE-PHASE1-001-final-acceptance.md) 完成（八项 independently-accepted），本切片满足前置。
- 范围裁决（2026-01-15 架构方冻结）：**全量换肤**，非仅关键组件。冻结依据：[ui-design-language §8](ui-design-language.md#8-不变量)「设计令牌是唯一视觉真相源；实施切片不允许在组件内硬编码十六进制色」与 §6.2「全量视觉令牌命中」——半量换肤无法达成「硬编码色归零」验收，故裁定全量。
- 独立审计模型与工具由用户按次自由选择；本切片只固定验收范围、独立性与证据要求（见 [交接协议 §效率与审计收敛](../engineering/agent-handoff.md#效率与审计收敛)）。

## 1. 冻结输入（实施不得更改）

| 输入 | 版本/路径 | 说明 |
| --- | --- | --- |
| 设计语言与版式基线 | [ui-design-language.md](ui-design-language.md) DASH-UI-DESIGN-2026-01-15-v1.0 | 原则/令牌/版式/验收映射/不变量 |
| 设计令牌源 | [docs/design/tokens.css](../../docs/design/tokens.css)（frozen） | 唯一视觉真相源；品牌替换只改 `:root` |
| 高保真设计稿与实渲图 | `docs/design/mockups/*.html` + `docs/design/screenshots/*.png`（1920×1080） | 同屏对比验收锚点（见 §3） |
| 大厅运营维度 | [hall-operations-overview.md](hall-operations-overview.md) v1.0 | 页面结构/状态机/已验收行为 |
| 大厅 HTTP 供数 | [hall-api-feed.md](hall-api-feed.md) v1.0 | 供数状态与来源分支（视觉呈现） |
| 大厅设备维度 | [hall-device-perspective.md](hall-device-perspective.md) v1.1 | 页面结构/指标/切换；v1.1 命名口径（OPEN-15） |
| 维度切换密码弹层 | [perspective-switch.md](perspective-switch.md) v1.2 | 弹层结构/五状态视觉 |
| 护士台 | [nurse-station-phase1.md](nurse-station-phase1.md) v1.0 | 页面骨架/行高/字号/状态语义 |
| 错误协议 | [error-protocol.md](error-protocol.md) v1.0 | 错误状态视觉（§四） |
| 设备生命周期 | [device-lifecycle.md](device-lifecycle.md) v1.0 | 7 状态枚举唯一口径（OPEN-15） |
| 隔离模型 | [data-isolation-model.md](data-isolation-model.md) v1.0 | 真实/演示隔离展示义务 |
| 修正项裁定 | [DASH-NURSE-PHASE1-001-final-acceptance.md](../engineering/reviews/DASH-NURSE-PHASE1-001-final-acceptance.md) | F-01/F-02/F-03 裁定并入本切片 |

## 2. 范围（全量换肤 + 命名对齐 + 三项修正）

### 2.1 换肤对象（全量）

| 界面 | 现有实现文件 | 设计稿实渲图 | 对应包验收 |
| --- | --- | --- | --- |
| 大厅 · 机构运营 + 核心设备 + 切换弹层 | `src/views/HallOperationsPerspective.vue`、`src/views/HallDevicePerspective.vue`、`src/components/PerspectiveSwitcher.vue` | `hall-operations.png`、`hall-device.png`、`hall-switch.png` | DASH-UI-RESKIN-001 |
| 护士台 · 浅色作业区 | `src/views/NurseStation.vue` + `src/components/nurse/*` | `nurse-station.png` | DASH-UI-RESKIN-002 |
| 设备生命周期命名对齐（OPEN-15） | `server/data/demo-devices.json`、`server/routes/device-perspective.mjs`、设备维度面板、护士台设备状态展示 | 7 态 v1.1 口径 | DASH-UI-RESKIN-003 |
| 状态视觉语言总表 | 跨全部视图/组件 | `states.png`（逐态） | DASH-UI-RESKIN-004 |
| 护士台审计轻微修正 | `src/components/nurse/*`（空态文案、bed 空态、体温 0） | — | DASH-UI-RESKIN-005 |
| 全局基底与字体 | `src/App.vue`、`src/main.ts`、各组件 | tokens.css 的 `--font-stack`、间距、动效预算 | DASH-UI-RESKIN-001/002/006 |

### 2.2 必须达成的视觉目标（对每界面）

1. **令牌命中**：所有视觉属性（颜色、圆角、间距、字号、动效）从 `tokens.css` 变量引用；在 `src/main.ts`（或入口）引入 `docs/design/tokens.css`。禁止在组件内硬编码十六进制色 / `rgb()·rgba()·hsl()`（验收锚点：全量视觉令牌命中 + 硬编码色归零，见 [ui-design-language §6.2](ui-design-language.md#62-视觉可用验收候选的落位) 与 §8）。
2. **结构一致**：实现截图与对应设计稿实渲图**同屏对比**，结构一致（布局、层级、留白、发际线/短标等视觉语法），差异须逐条列出作为定向复核对象（[ui-design-language §6.2](ui-design-language.md#62-视觉可用验收候选的落位)）。
3. **状态齐全**：按 [ui-design-language §7 状态视觉语言总表](ui-design-language.md#7-状态视觉语言总表实施必须逐态实现) 逐态实现 loading / empty / invalid-data / error·5xx / expired / not-connected(real) / demo / 小样本不足，且各状态不只靠颜色区分（形状+文字同现）。
4. **工程语法收敛**：
   - 图标：替换为 1.5px 线性 SVG；**禁用 emoji 作为信息载体**（emoji 仅可作无障碍评级无关装饰且可被屏幕阅读器跳过，见 [ui-design-language §2.3](ui-design-language.md#23-通用)）。
   - 动画：状态迁移 ≤200ms ease-out；数值变化 400ms 补间；**无操作期间无持续动画**（删除旋转 spinner；loading 用一次性微光扫过骨架，不循环闪）。
   - 字体：`font-variant-numeric: tabular-nums`；使用 tokens 字体栈，不引入离线不可用网络字体。

### 2.3 命名对齐（OPEN-15 裁决落地，属于本切片）

- 设备生命周期 7 状态枚举统一为 [device-lifecycle.md](device-lifecycle.md) 口径：`gifted / pending_install / installed_unverified / verified / sampling / suspended / decommissioned`。
- 修改范围：`src/views/HallDevicePerspective.vue` 与相关组件中的旧命名（planned/registered/bound/paused/unbound/retired）展示口径、`server/data/demo-devices.json` 台账 `deviceStatus` 值、聚合代码（[hall-device-perspective v1.1 映射表](hall-device-perspective.md#v11-修订说明2026-01-15open-15-裁决)），并在设备生命周期面板按新口径展示。
- 触发 DASH-HALL-DEVICE-001 生命周期面板展示口径的**定向复核**（不推翻既有验收，仅验证新口径展示）；该复核结果并入本切片交付。
- 铁律：**改口径不改数值**——已验收算例数值（覆盖率 9/10、在线率 10/12 等）保持不变。

### 2.4 三项修正（并入本切片）

| 修正 | 内容 | 裁定来源 |
| --- | --- | --- |
| F-01 | 空数据空态文案为「暂无床位数据」（搜索无结果可保留「无匹配的床位记录」） | [final-acceptance](../engineering/reviews/DASH-NURSE-PHASE1-001-final-acceptance.md) |
| F-02 | URL bed 参数指向不存在床位时，工作区显示「床位不存在或已移除」空态，不静默选中其他床位 | 同上（行为定义随终裁生效，SPEC 文本随下一护士台切片版本补记） |
| F-03 | 体温 0 正常渲染为 0（null/undefined 判断），心率/血氧/血压 0 值行为不回归 | 同上 |

### 2.5 不在本切片范围

- 真实 MySQL 接入 / 真实数据联调（受 OPEN-02/03 约束，等待 saas 公共接口资料；本切片不改变「真实未接入」呈现）。
- 护士台 Phase 2 写操作（NA-004~008 按钮保持灰色占位，仅做视觉令牌化，不实现行为；验收编号 DASH-NURSE-OP-001/002 待另切片冻结）。
- 任何状态机、错误码、隔离、权限边界的行为变更（除 §2.4 显声明的三项修正）。
- 新增设计稿之外的功能或布局。

## 3. 1920×1080 实渲截图与设计稿同屏对比验收锚点

- 锚点文件：`docs/design/screenshots/hall-operations.png`、`hall-device.png`、`hall-switch.png`、`nurse-station.png`、`states.png`（puppeteer 1920×1080 实渲，与 `mockups/*.html` 视觉一致，见 [设计资产门户](../design/README.md)）。
- 实施交付截图须**同帧 1920×1080 实渲染**（本地 `npm run dev` + 无头 Chrome/puppeteer-core 截取，或等效方式），与设计稿 PNG **同屏并排对比**（左右同帧或上下同帧，缩放一致，非缩略拼贴）。
- 对比结论按画面输出**差异清单**：结构一致项、令牌命中项、状态齐全项、差异项（含原因与是否需定向复核）。
- 护士台仅承诺 1920×1080；大厅 1280×720 按 [ui-design-language §6.3](ui-design-language.md#63-1280720-缩放规则) 等比缩放验证（transform scale 2/3，不重排栅格）。
- 执行模型无图像输入能力时（如 GLM 系列），允许以程序化方式核验（DOM 结构断言 + 像素级 diff + 令牌命中扫描），报告中须如实声明「未经人眼/多模态目视」；截图仍须全部落盘，供架构方与独立审计目视复核。

## 4. 验收编号映射（以任务包为准）

实施验收编号为 **DASH-UI-RESKIN-001~006**，Given/When/Then 与完成条件以 [DASH-UI-RESKIN-001.md](../../../docs/engineering/task-packages/DASH-UI-RESKIN-001.md) 为准。本文各设计约束与包验收的对应关系：

| 包验收编号 | 本文设计约束落点 |
| --- | --- |
| DASH-UI-RESKIN-001（大厅三画面换肤） | §2.1、§2.2 令牌命中/结构一致、§3 同屏锚点、§5 不变量 |
| DASH-UI-RESKIN-002（护士台换肤） | §2.1、§2.2、§3、§5（浅色体系 `--lt-*`、60px 行高/20px bold 等 frozen 数值不变） |
| DASH-UI-RESKIN-003（命名对齐） | §2.3 新旧映射、改口径不改数值 |
| DASH-UI-RESKIN-004（状态总表逐态） | §2.2.3 与 [ui-design-language §7](ui-design-language.md#7-状态视觉语言总表实施必须逐态实现) |
| DASH-UI-RESKIN-005（三项修正） | §2.4 修正明细 |
| DASH-UI-RESKIN-006（回归） | §5 不变量、§6 工程要求（lint/test/build/progress、硬编码色扫描归零）、§2.5 行为边界 |

## 5. 不变量（实施必须保持）

- tokens.css 是唯一视觉真相源；组件内禁止硬编码十六进制色。（[ui-design-language §8](ui-design-language.md#8-不变量)）
- 设计稿中数值是合成占位或与已冻结算例一致，不是业务数据承诺；本次换肤不得改变任何业务数据语义。
- 换肤不改变任何已验收行为语义（状态机、错误码、隔离）；行为变化必须走新切片（唯一例外见 §2.4）。
- 护士台不出现大厅维度切换入口，也不要求大厅密码（DASH-SWITCH-011）。
- 大厅不出现投影约束表禁止字段，包括设计稿灰尘稿（占位也只用聚合数）。
- 大厅 1280×720 等比缩放（scale 2/3），护士台仅承诺 1920×1080。
- 实施者只写自己切片的新增/授权文件，不修改 SPEC、ADR、追踪签收状态（见 [AGENTS.md 工作协议](../AGENTS.md) 与 [证据状态契约](delivery-evidence.md)）。

## 6. 工程与证据要求

### 6.1 测试先行
- 先编写**失败**的静态检查测试（`tests/ui-reskin.test.ts` 或等效）：场景化为断言「不存在组件内十六进制色 / rgba / emoji / 旋转 spinner / 缺少 tokens.css 引用」→ 现在应红，换肤后转绿。TODO 不是失败证据。
- 命名枚举断言（DASH-UI-RESKIN-003）与三项修正（DASH-UI-RESKIN-005）同样先写失败测试。
- 既有 40 项测试须保持绿（回归）。

### 6.2 静态检查命令（实施包必须建立）
- `npm run lint`：0 错误 0 警告。
- 新增可重复的硬编码色/emoji/spinner 扫描（脚本或 eslint 规则），归零为验收条件，输出原始日志（`hardcoded-color-scan.txt`）。

### 6.3 浏览器验证与截图
- 每画面按 §3 规则输出 1920×1080 实渲染截图 + 与设计稿 PNG 同屏对比图/差异清单。
- 状态画廊逐态截图（DASH-UI-RESKIN-004）；设备生命周期面板截图（供 OPEN-15 定向复核）。
- 大厅补充 1280×720 缩放画面各 1 张（§3）。

### 6.4 必交产物（实施，按任务包为准）
在 `docs/reference/handoffs/DASH-UI-RESKIN-001/<run-id>/`：`report.md`、`evidence/`（test/lint/build/progress 原始日志、初始失败测试输出、全部截图、同屏对比差异清单、`hardcoded-color-scan.txt`）、`inputs.json`、`receipt.md`（声明 implemented，不自签验收）。

## 7. 完成条件

- 必交文件真实存在且非空；DASH-UI-RESKIN-001~006 六项在报告中逐项覆盖，每项有独立证据。
- `npm test` 0 失败（含新增静态验收测试与既有回归）；lint/build/progress 退出码 0。
- 硬编码色扫描归零或有逐项豁免说明。
- 同屏对比差异清单逐画面给出；命名对齐（DEVICE-001 展示口径）定向复核结论并入。
- 声明 implemented，等独立审计；不自行升级确认为 accepted。

## 8. 已知边界与开放约束

- OPEN-02/03 仍开放：真实接入契约与真实联调不在本切片；本切片只保证「真实未接入」呈现正确。
- 护士台 Phase 2（NA-004~008 写操作）不在本切片；按钮保持占位。
- 设计稿中「近 7 日入住趋势」等待冻结面板维持占位，不新增口径（OPEN-07 已关闭，趋势口径未定）。