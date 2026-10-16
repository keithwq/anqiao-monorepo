# DASH-UI-SIGNAL-RAIL-001 实施交接报告

- **任务包**：`docs/engineering/task-packages/DASH-UI-SIGNAL-RAIL-001.md`
- **任务包版本**：`DASH-UI-SIGNAL-RAIL-2026-10-15-v1.0`（frozen，ready-to-send）
- **run-id**：`20261015-213904`
- **实际执行模型**：**GLM-5.3**（用户 2026-10-15 按次指定；本次会话全程单模型执行，中途未换模型；执行中途会话渠道切换 [goai/glm-5.3 → tuoji/glm-5.3]，执行模型未变更）
- **状态声明**：`implemented`（实施与验证证据已落盘，等待独立审计；实现者不自签验收）
- **交付目录**：`docs/reference/handoffs/DASH-UI-SIGNAL-RAIL-001/20261015-213904/`

## 一、输入核对

按任务包执行要求 §1，以 SHA-256 核对同级 `DASH-UI-SIGNAL-RAIL-001.inputs.json` 的全部 8 项冻结输入：

| # | 输入 | 哈希核对 |
|---|---|---|
| 1 | AGENTS.md | 一致 |
| 2 | docs/engineering/agent-handoff.md | 一致 |
| 3 | docs/spec/ui-design-language.md（v1.1） | 一致 |
| 4 | docs/spec/hall-operations-overview.md（v1.0） | 一致 |
| 5 | docs/design/tokens.css | 一致（执行结束时复验仍未改动） |
| 6 | docs/engineering/task-packages/DASH-UI-SIGNAL-RAIL-001.md | 一致 |
| 7 | .artifacts/drift/HallOperationsPerspective.20261014-post-audit-drift.vue | 一致（仅版式参考） |
| 8 | docs/reference/cockpit-comparison-2026.md | 一致 |

**结论：8/8 一致，未触发停止条件。** 明细见本目录 `inputs.json`（含冻结值/执行时值逐项对照）。

**输出侧 manifest**（证据状态契约「输入与输出快照/manifest」）：`inputs.json` 的 `finalEditedFiles` 登记本包改动的两个业务文件及其最终 SHA-256（`src/views/HallOperationsPerspective.vue`＝`9A9C0A3D…841B`、`tests/hall-signal-rail.test.ts`＝`308F20B1…653F`），并登记 `progressJsonSha256After`（`4FE160E8…17A8`，与执行前一致，见 `evidence/progress-output.txt`）。

## 二、变更清单（严格限定在任务包允许范围）

| 文件 | 变更 |
|---|---|
| `src/views/HallOperationsPerspective.vue` | ① 新增普通 `<script lang="ts">` 块：导出 SignalRail 七态映射纯函数 `collectSignalRailItems(state)`、快照码 `formatSignalSnapshotCode(id)`、`SIGNAL_RAIL_LABEL`（供组件与测试导入）；② `<script setup>` 新增 `signalRailItems` / `signalSnapshotCode` 两个 computed；③ 模板在 HallChrome（`</header>`）与主内容区（`<main class="stage-main">`）之间插入 `.signal-rail` 单行横轨；④ scoped 样式新增 SignalRail 构件样式（高 34px、圆角 6、1px 发际线、面板底色+品牌色低透明渐变、上间距 10px；含 `prefers-reduced-motion` 归零块）；⑤ **清理 §6.3 媒体查询块中遗留的 `.signal-rail/.signal-label/.signal-code` 三行残留 CSS**（原 1923–1925 行），并在移动端断点加入信号轨正式适配（换行堆叠、快照码隐藏）与 `.hall-stage-viewport` 视口高滚动容器（详见 §五.4 说明） |
| `tests/hall-signal-rail.test.ts` | 新增测试文件（24 项：五项验收的公共接口断言 + 源码机械扫描断言），测试先行（先失败后转绿） |
| `docs/reference/handoffs/DASH-UI-SIGNAL-RAIL-001/20261015-213904/` | 本交付证据目录（report.md、receipt.md、inputs.json、evidence/） |

**未修改**：SPEC/ADR/追踪文件（progress.json 执行前后 SHA-256 一致）、`docs/design/tokens.css`、其他视图与组件、server/**、接口与业务口径。未发现需交回架构方的规格缺口。

## 三、实现要点（冻结依据：ui-design-language v1.1 §3 / §4.1 / §2.3）

1. **位置与版式**：信号轨位于 HallChrome 页眉与主内容区之间；1920×1080 实测 `top=94, height=34px（≤36）, 宽 1840（安全边距 40×2 保留）, 与页眉间距 10px（规格 8–10px）`；插入所需垂直空间由主内容区弹性行（`.row-2`，flex:1）吸收，KPI 行 192px、行3 268px、页眉 84px、页脚 40px 等冻结尺寸不变。
2. **字段来源**：全部文案与数值仅消费 `state.status`、`state.space`、`state.snapshot?.snapshotId`；`CARE OS / LIVE SNAPSHOT` 为构件标签常量（非业务数值）；`SNAP://<snapshotId>` 缺失时显示 `SNAP://PENDING`；零硬编码业务数字。
3. **七态映射**：`collectSignalRailItems` 逐格实现 §3 映射表（来源隔离/数据校验/快照窗口 × ready/expired/loading/empty/invalid-data/not-connected/error），状态点颜色类（t-ok/t-warn/t-danger/t-mut/t-brand）与文字同现；`invalid-data` 全轨无「校验通过」字样。
4. **动效合规**：SignalRail 样式零动画（无 keyframes、无 animation 属性、无位移循环）、无 `infinite`；hover 反馈为 `border-color 200ms ease-out`（≤200ms）；`@media (prefers-reduced-motion: reduce)` 下 `animation: none; transition: none`。漂移存档的 `signal-flow` 无限动画、`signal-track/signal-progress` 进度条与无条件「数据校验通过」文案**均未继承**（模板已无 signal-track/signal-progress 元素）。
5. **残留清理**：`@media (max-width: 700px)` 首块中原 1923–1925 行三行残留 CSS 已删除；移动端信号轨适配作为正式实现在末块中提供（换行堆叠、快照码隐藏）。

## 四、五项验收逐项说明

### DASH-UI-SIGNAL-RAIL-001（渲染与字段来源）——通过
- 单元断言（`tests/hall-signal-rail.test.ts`，24 项之一）：ready+demo 下五项齐备——`CARE OS / LIVE SNAPSHOT` 标签、来源隔离/数据校验/快照窗口三状态项、右端等宽（tabular-nums）快照码 `SNAP://SIM-SNAPSHOT-<uuid>`；来源项为琥珀点「演示空间隔离」；`snapshotId` 缺失时显示 `SNAP://PENDING`；状态项文本中无硬编码业务数字。
- 浏览器 DOM 断言（1920×1080 与 1280×720）：`ready` 态实测 `label=CARE OS / LIVE SNAPSHOT | code=SNAP://SIM-SNAPSHOT-…| t-warn 演示空间隔离 / t-ok 数据校验通过 / t-ok 窗口有效`。

### DASH-UI-SIGNAL-RAIL-002（七态映射）——通过
- 单元测试以表格驱动逐格断言 13 组（7 状态 × 空间组合，`not-connected` 仅 real 可达）与 §3 映射表一致；并专项断言 `invalid-data` 全轨不出现「校验通过」、`expired` 校验项为「数据校验通过」、七态枚举完备且每项点色与文字同现。
- 浏览器验证（真实 Chrome）七态逐态触发（标准演示/零床位/过期快照/校验失败/网络错误按钮 + 真实数据切换 + CDP Fetch 请求挂起取 loading 态），1920×1080 与 1280×720 双视口共 14 项 DOM 断言全部与映射表逐格一致（含 `expired` 琥珀「窗口已过期」、`invalid-data` 红「数据校验失败」、`space=real`+ready 蓝点「真实来源」由单元测试覆盖、`not-connected` 灰「真实未接入/未校验/窗口未接入」）。
- **像素级点色抽查**（`evidence/pixel-check.txt`，36/36）：对 5 态（ready/expired/invalid-data/not-connected/error）×3 状态点共 15 个采样点，在既有截图上以 System.Drawing 采样 dot 中心像素，与 tokens.css 令牌色逐通道比对，**全部零偏差**（t-warn=RGB(255,180,84)、t-ok=RGB(46,230,168)、t-danger=RGB(255,92,116)、t-mut=RGB(95,114,143)）；另 21 张截图尺寸/亮度分布有效性检查全部通过。采集脚本 `evidence/scripts/collect-dot-rects.mjs` + `evidence/scripts/pixel-check.ps1`，坐标数据 `evidence/dot-rects.json`。

### DASH-UI-SIGNAL-RAIL-003（无持续动画）——通过
- 源码机械扫描（测试内嵌）：SignalRail 样式无 `animation:` 属性、无 `infinite`、无 `@keyframes`、无位移；唯一 transition 为 `border-color 200ms ease-out`（含 ease-out、≤200ms）；存在 `prefers-reduced-motion` 归零块（`animation: none; transition: none`）；模板无 `signal-track/signal-progress` 元素。
- 运行期 DOM 观察由浏览器验证截图承担（七态 × 双视口，无位移循环、无闪烁扫光；既有 loading 骨架 `skeleton-sweep` 为冻结的既有构件，不在本包范围）。

### DASH-UI-SIGNAL-RAIL-004（版式不回归）——通过（真实 Chrome 多视口，21/21 checks）
- 1920×1080：舞台中心偏差 (0,0)、全部既有元素（chrome/signal-rail/stage-main/kpi-row/row-2/row-3/stage-footer）在舞台内完整可见、相邻构件两两无重叠；信号轨在 chrome 与 main 之间，间距 10px、高 34px。
- 1280×720、1536×864、1366×768、800×600：舞台视觉盒中心偏差全部 ≤1px（实测 0,0）、完整可见、无横向溢出——§6.3 等比缩放行为不变（fitStage 未改动）。
- 390×844、360×640（≤700px）：自然流（stage static、transform none、宽度贴合视口）、无横向裁切、垂直可完整滚动访问。
- 完整诊断：`evidence/signal-rail-diagnostics.json`。

### DASH-UI-SIGNAL-RAIL-005（门禁与令牌）——通过
- 四门禁退出码全部为 0（见 §五）。
- 令牌扫描（测试内嵌）：SignalRail 样式零十六进制颜色字面量，颜色全部来自 `var(--dk-brand/--dk-brand-deep/--dk-ok/--dk-warn/--dk-danger/--dk-ink-2/--dk-ink-3)` 与 `color-mix()` 令牌派生。
- `.signal-rail/.signal-label/.signal-code` 三行媒体查询残留 CSS 已清理（见 §二.⑤）。
- 其他业务文件零改动（变更清单仅 §二 所列允许文件）。

## 五、门禁与证据

| 命令 | 结果 | 退出码 | 原始日志 |
|---|---|---|---|
| `npm test` | **206/206 通过，11 个测试文件**（含本包新增 `tests/hall-signal-rail.test.ts` 24 项） | 0 | `evidence/test-output.txt` |
| `npm run lint` | vue-tsc --noEmit + eslint . **0 错误** | 0 | `evidence/lint-output.txt` |
| `npm run build` | vue-tsc + vite build **成功** | 0 | `evidence/build-output.txt` |
| `npm run progress -- --no-open` | 通过；**progress.json 前后 SHA-256 一致** | 0 | `evidence/progress-output.txt` |
| 浏览器验证（真实 Chrome） | **21/21 checks passed** | 0 | `evidence/browser-verify.log` + `evidence/signal-rail-diagnostics.json` |
| 截图像素抽查（System.Drawing） | **36/36 passed**（21 张截图有效性 + 15 个状态点令牌色零偏差） | 0 | `evidence/pixel-check.txt` + `evidence/dot-rects.json` |

**测试先行证据**：新增测试先于实现执行，`npx vitest run tests/hall-signal-rail.test.ts` 初次运行为 **22 failed / 2 passed（RED，exit 1，2026-10-15 21:23）**；最小实现后转绿 24/24（GREEN）。中途一次 lint 失败（普通 script 与 setup script 的 `HallOverviewState` 类型重复声明，exit 2）已修复（普通块改用 `HallOverviewStateT` 别名）后复验通过；四门禁证据均以**最终代码状态**重跑采集（2026-10-15 22:20）。

**浏览器验证执行方式**：
```text
node docs/reference/handoffs/DASH-UI-SIGNAL-RAIL-001/20261015-213904/evidence/scripts/verify-signal-rail.mjs
```
真实 Chrome（`C:\Program Files\Google\Chrome\Application\chrome.exe`，headless）+ 复用运行中的 `dev:api(3100, --demo-scenarios)` 与 `vite(5173)`。截图 21 张落 `evidence/screenshots/`（`signal-{state}-{viewport}.png` ×14、`layout-{viewport}.png` ×5、`mobile-{viewport}.png` ×2）。

## 六、限制与说明（如实保留，不作通过性修饰）

1. **执行模型无图像输入能力**：本次执行模型（GLM-5.3）不声明图像输入，未能人工目验截图；视觉验收按用户 2026-10-14 常设裁定以程序化证据为准。已补像素级抽查（`evidence/pixel-check.txt`，36/36，15 个状态点与 tokens.css 令牌色逐通道零偏差、21 张截图有效性通过）弥补该缺口；截图仍供独立审计与用户最终统一视觉核验使用。
2. **移动端滚动行为的说明**：`≤700px` 下页面此前实际不可垂直滚动（DASH-UI-LAYOUT-FIX-001 20261015-020819 诊断中 `verticalScrollable:false` 为既有实测，未纳入当时判定）。其根因链（html/body/#app 高度锁定）位于 `base.css`/`App.vue`（本包禁改文件）。本包在允许范围内以组件 scoped 样式将 `.hall-stage-viewport` 在 ≤700px 下设为视口高滚动容器（`height:100dvh; overflow-y:auto; overflow-x:hidden`），使"自然流不横向裁切且可滚动"成立；`.hall-stage` 仍为 static 自然流、transform none、宽度贴合视口（已验收行为不变）。该修复方式与既有移动行为的关系建议纳入独立审计与架构接收关注项。
3. **执行环境**：验证期间复用了用户环境中已在运行的开发服务（3100/5173 端口、API 带 `--demo-scenarios`），未自行启动/终止外部进程；`loading` 态通过 CDP `Fetch` 域挂起 `/api/dash/hall-overview` 请求采集（不改业务代码）。
4. **既有工作树**：包含大量本切片之外的其它项目改动（见 git status）；本包未清理、覆盖或回滚任何既有改动。
5. **状态**：本报告为实施交付，`implemented`；独立审计未执行（按协议不由实现者承担），`independently-accepted` 升级须待独立审计证据与架构裁决。

## 七、交回方式

完成后返回：交付目录绝对路径、五项验收逐项结果、四门禁退出码、实际执行模型。本报告与 `receipt.md`、`inputs.json`、`evidence/` 共同构成交回内容，供架构方接收与独立审计派发。
