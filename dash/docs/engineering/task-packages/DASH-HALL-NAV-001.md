# DASH-HALL-NAV-001 实施任务包（大厅底部导航栏＋巡航开关）

版本：DASH-HALL-NAV-2026-10-16-v1.0。日期：2026-10-16。责任方：实施执行模型由用户按次选择（派发时指定，报告注明实际执行模型；不可用即报告阻塞，中途不换）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-HALL-NAV-001~006 以本文为准，派发即冻结。口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.3 §三、§3.1（frozen）。用户裁定：2026-10-16（导航可点击且点击即关闭巡航；第三项标签随维度显示；开关在导航栏右端；无倒计时；维度切换不保留关闭；大厅可操作）。

## 任务目标

大厅两维度底部常驻导航栏：「全局 · 房间 · 位置/设备 · 画像」四项直达本维度巡航页，右端「巡航 开/关」开关。巡航开时按冻结序列 30 秒自动轮播、导航高亮跟随；点任一导航项即跳到该页并关闭巡航；再打开巡航从当前页重新计时。零服务端改动、零新依赖、零新数据端点。

范围限定（防蔓延）：

- 只做导航组件、开关状态、控制器 `select(pageId)` 扩展与导航栏版式预留；
- 不改序列常量、30 秒停留、页面注册表、四个巡航页面组件的内容与数据行为；
- 不触碰维度切换密码流程、护士台、SignalRail、server/**。

## 冻结输入

- 口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.3；行为边界：[perspective-switch.md](../../spec/perspective-switch.md) v1.2、[institution-boards.md](../../spec/institution-boards.md) v1.2、[ui-design-language.md](../../spec/ui-design-language.md) v1.1
- 输入清单与 SHA-256：`DASH-HALL-NAV-001.inputs.json`（本包同级目录，派发时已生成）
- 基线：`npm test` 310/310（DASH-HALL-CRUISE-001 run 20261016-204221 基线记录）；执行时以实测为准

## 验收范围

### DASH-HALL-NAV-001

导航结构与高亮。

**Given** 本地前端与供数服务运行，进入大厅运营维度或设备维度；
**When** 巡航在任一页位（含总览页位）；
**Then** 底部常驻导航栏：运营维度恰为「全局 · 房间 · 位置 · 画像」对应 `hall-ops-overview / hall-rooms / hall-plan / hall-profile`，设备维度恰为「全局 · 房间 · 设备 · 画像」对应 `hall-device-overview / hall-rooms / hall-device-plan / hall-profile`，顺序与冻结序列一致；右端为巡航开关；当前页对应项 `aria-current="page"` 且仅一项；自动轮播每次前进后高亮同步；无上一页/下一页步进控件、无倒计时/剩余时长/暂停时长显示；`/nurse` 无导航栏。

### DASH-HALL-NAV-002

巡航开关。

**Given** 进入大厅（默认巡航开，`role="switch"`、`aria-checked="true"`、文字「巡航 开」）；
**When** 注入时钟下：开状态推进 30 秒；点开关转关后推进 ≥90 秒；再点开关转开后推进 29.999 秒与 30 秒；
**Then** 开状态 30 秒前进一页；关状态页位不变、`aria-checked="false"`、文字「巡航 关」；转开后从当前页重新计时，29.999 秒仍停当前页，满 30 秒前进到序列下一页（末页回卷首页）。

### DASH-HALL-NAV-003

导航点选直达并关闭巡航。

**Given** 巡航开，停在本维度第 1 页；
**When** 点击「画像」，再点击「房间」，再点击当前高亮项；
**Then** 每次点击立即显示对应页、巡航转关；连续点选均生效且只在本维度序列内；点击当前项页不变、巡航保持关；控制器 `select(pageId)` 对本维度序列外的 pageId（如运营维度传 `hall-device-plan`）无副作用（页位、计时、运行态不变）；被选页面按既有规则拉数，个人画像页手动进入走一次候选选择、停留期对象固定，手动离开后个人内容从 DOM 清除（hall-cruise §6.3）。

### DASH-HALL-NAV-004

不保留关闭状态与无持久化。

**Given** 巡航关、停在第 3 页；
**When** 分别执行：经密码流程成功切换维度；触发 `401 SWITCH_CONTEXT_EXPIRED` 恢复（容器 `handleContextExpired` 原语）；刷新页面；
**Then** 三种情况巡航均恢复为开，并从目标（或默认机构运营）维度第 1 页开始计时；全程 URL 不变（除既有 `?perspective=` 语义）、localStorage/sessionStorage 无新增键；点击导航项与开关不产生任何 `/api` 写请求，导航与开关本身不发数据请求；密码流程 403/429/401 行为与 perspective-switch v1.2 一致。

### DASH-HALL-NAV-005

版式与可点击性。

**Given** 1920×1080 视口，分别停在运营与设备维度全部 4 个页位；
**When** 程序化读取导航栏与既有元素的包围盒并点击每个导航项与开关；
**Then** 导航栏与以下元素包围盒互不相交：各页页脚只读声明、【演示模式】标识、快照元、页眉维度切换入口、运营总览页验证场景按钮；全部页位上导航项与开关可点击且命中生效（不被页面层遮挡）；舞台无溢出（document 滚动尺寸不超过视口）；1280×720 等比缩放下导航栏仍完整可见；导航样式仅用 `docs/design/tokens.css` 既有令牌（新增样式无硬编码色值）、无持续动画（无 infinite 动画）。

### DASH-HALL-NAV-006

门禁与回归。

**Given** 本切片实现完成；
**When** 复跑全部工程门禁与浏览器验证；
**Then** `npm test` 全绿（既有套件零回退，含 hall-cruise / hall-rooms / hall-plan / hall-profile / hall-signal-rail / hall-overview / hall-device / nurse 系列）、`npm run lint` 0 错误、`npm run build` 成功、`node scripts/progress.mjs --no-open` 退出码 0；浏览器程序化断言覆盖 NAV-001~005（允许 `?cruiseDwell=` 缩短停留或注入时钟，产品默认仍 30 秒）；截图落盘：两维度各至少一张「巡航开」与「巡航关」、画像页手动进入一张。

## 允许编辑范围

**可新增**：
- `src/features/hall-cruise/HallCruiseNavBar.vue`（导航栏＋开关；导航项标签映射可放组件内或新建 `src/features/hall-cruise/nav.ts`）
- `tests/hall-nav.test.ts`（承载本包全部新断言）

**可修改**：
- `src/features/hall-cruise/controller.ts`、`src/features/hall-cruise/index.ts`（新增 `select(pageId)` 及导出；既有六方法语义不变）
- `src/features/hall-cruise/HallCruiseContainer.vue`（挂载导航组件、巡航开/关状态、页面层为导航栏预留底部空间；容器自身仍无 `<button>`、`<a>`、`@click`，交互全部在导航组件内）
- `src/views/HallOperationsPerspective.vue`、`src/views/HallDevicePerspective.vue`：**仅**为导航栏预留舞台底部空间的布局调整；不得改动 SignalRail（导出、样式、断言）、`.hall-stage-viewport` 滚动容器块、reduced-motion 块（属 DASH-UI-DEBT-001 范围）、页脚验证场景按钮语义
- `tests/hall-cruise.test.ts`：**仅**两处控制器公共方法集断言（`Object.keys(controller).sort()` 与 `Object.keys(c).sort()`，现值 6 方法）改为含 `select` 的 7 方法；其余断言逐字不动。报告须附该文件改动前后 diff，说明依据 hall-cruise v1.3 §三

**不得修改**：
- `server/**`、`src/components/PerspectiveSwitcher.vue`、`src/views/NurseStation.vue`、`src/App.vue`、`src/styles/base.css`、`docs/design/tokens.css`
- `src/features/hall-cruise/constants.ts`、`src/features/hall-cruise/registry.ts`、`src/features/hall-cruise/HallCruisePlaceholderPage.vue`
- `src/features/hall-rooms/**`、`src/features/hall-plan/**`、`src/features/hall-profile/**`、`src/features/hall-overview/**`、`src/components/nurse/**`
- `docs/**`、`scripts/**`、`docs/traceability/progress.json`、`package.json`（零新依赖）
- 除上述两处断言外的全部既有测试文件与断言

## 执行要求

1. **前置检查**：读适用 AGENTS.md；以 SHA-256 核对 `DASH-HALL-NAV-001.inputs.json`（PowerShell `Get-FileHash` 或 Node `crypto`）；任一不一致即停止并报告阻塞（`DASH-UI-DEBT-001` 若仍在其他会话执行，会改写同批文件）。声明假设、编辑范围与实际执行模型。先跑 `npm test` 记录基线通过数。
2. **测试先行**：按六项验收先写失败测试（注入时钟、开关态、select 序列外无副作用、无持久化、容器仍无按钮），保存失败输出与退出码。
3. **最小实现转绿**；重构后复跑门禁。
4. **回归**：`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全绿，保存原始日志（每个日志含命令、时间戳、结论行，不得为空文件）。
5. **浏览器验证**：1920×1080 与 1280×720，`npm run dev`＋`npm run dev:api`；前端地址用 `http://localhost:5173/`（Vite 当前只监听 localhost，`127.0.0.1:5173` 拒绝连接）；程序化断言＋截图落盘。不得为此新增依赖。

## 必交产物

`docs/reference/handoffs/DASH-HALL-NAV-001/<run-id>/`：

1. `report.md`（包版本、执行模型、哈希核对、编辑清单、`tests/hall-cruise.test.ts` 两处断言前后 diff、六项验收逐项说明、导航组件与 `select` 接口位置、限制）
2. `evidence/`：`test-initial-failure.log`、`test-output.txt`、`lint-output.txt`、`build-output.txt`、`progress-output.txt`、浏览器断言记录与截图
3. `inputs.json`（执行时输入哈希复核）
4. `receipt.md`（摘要、证据索引、声明 implemented 不自签）

## 完成条件

必交文件齐备非空；六项验收逐项覆盖；测试全绿、lint/build/progress 退出码 0；既有套件零回退；声明 implemented 待独立审计。

## 交回方式

```text
DASH-HALL-NAV-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-HALL-NAV-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 已知遗留（不在本包修）：`registry.ts` 中四个已交付页位 `kind` 仍为 `placeholder`（DASH-HALL-CRUISE-001 run 20261016-204221 观察项），导航标签不依赖该字段。
- `DASH-UI-DEBT-001` 与本包同改两个大厅视图文件；本包交付后，DEBT-001 派发前须按新基线重生 inputs。
- 审计按克制原则：可与巡航四切片（CRUISE/ROOMS/GEO/PROFILE）合并一次独立审计。
