# DASH-HALL-NAV-001 实施交付报告

- 任务包：`docs/engineering/task-packages/DASH-HALL-NAV-001.md`（版本 DASH-HALL-NAV-2026-10-16-v1.0，冻结）
- 口径源：`docs/spec/hall-cruise.md` v1.3 §三、§3.1
- run-id：`20261016-hallnav-nav001`
  （本包未指定 run-id 生成规则；沿用同日既有交付目录 `20261016-<时间戳>` 的日期前缀并追加本切片短标识。
  如需改为纯时间戳口径，请架构方在接收时统一重命名，本包不擅自改名以免证据索引失效。）
- 交付时间：2026-10-16（Asia/Shanghai）
- 状态声明：**implemented（等待独立审计；实现者不自签）**

## 一、执行模型

| 项 | 值 |
| --- | --- |
| 任务包「执行模型」字段 | **未填写**（派发时该字段为空，未写明 `用户按次选择` 的结果） |
| 本次实际执行模型 | DeepSeek Harness（deepseek-flash 模型）执行会话，单会话内完成；未中途更换 |
| 需架构方补齐 | 请在进度/回执登记实际执行模型标识；本包未擅自指定 |

说明：按任务包要求「报告注明实际执行模型」，此处如实记录实际运行为 DeepSeek Harness 会话；由于
派发文本未给出模型名称，本报告不虚构品牌/型号标识，提交架构方补记（属可明确纠正的登记项，非阻断项）。

## 二、哈希核对（前置检查）

方法：PowerShell `Get-FileHash -Algorithm SHA256`，逐文件、逐字节比对 `DASH-HALL-NAV-001.inputs.json`。

| 组 | 结果 |
| --- | --- |
| 派发冻结输入（口径源 4 + 任务包 1 + AGENTS.md 1） | 5/6 一致；`AGENTS.md` 在执行中变化（见下） |
| 基线工作树（20 项，含禁改锚点） | **20/20 一致** |
| 交付后禁改锚点复核 | **14/14 与派发基线逐一相等（零漂移）** |

明细与实测哈希见 [inputs.json](inputs.json)。

### 依赖变化说明：`AGENTS.md`

- 派发冻结哈希：`BCD2B9E8…E03283`
- 执行中实测哈希：`4D562C89…96F3`（文件 mtime 2026-10-16 21:29:56）
- 变化性质：架构方在执行期间追加「用户 2026-10-16 裁定温和简化规范体系（B 方案）」条目及
  [simplification-directive.md](../../../engineering/simplification-directive.md) 指向。
- 判定：按工作协议「依赖变化只检查受影响部分」——该变更仅放宽治理强度（哈希校验范围、验收条目数、
  审计触发条件、报告体量），未改动本包口径源、验收口径与允许编辑面；**不构成阻塞**，本包按任务包原冻结口径执行。
- 任务包本体哈希复核（执行中二次）：`A5500547…EC60AD`，与派发一致，未变。

## 三、编辑清单

### 新增（允许面）

| 文件 | 说明 | sha256 |
| --- | --- | --- |
| `src/features/hall-cruise/nav.ts` | 导航标签映射 + `getHallCruiseNavItems(perspective)` 纯函数（顺序取自冻结序列常量，无第二份真相） | `2B9422CF…D4159` |
| `src/features/hall-cruise/HallCruiseNavBar.vue` | 底部导航栏＋巡航开关（交互全部集中于此） | `11253D32…C14472` |
| `tests/hall-nav.test.ts` | 本包全部新断言 29 条（NAV-001~006） | `2C079E2C…E6A1A5` |

### 修改（允许面）

| 文件 | 改动 | sha256 |
| --- | --- | --- |
| `src/features/hall-cruise/controller.ts` | 新增 `select(pageId)`：序列内直达并进入停止态；序列外无副作用；其余六方法语义不变 | `16484764…B264E0` |
| `src/features/hall-cruise/index.ts` | 追加导出 `select` 类型签名相关与 `nav.ts` 公共面 | `97E276A7…C0619C` |
| `src/features/hall-cruise/HallCruiseContainer.vue` | 挂载导航栏、巡航开关状态、点选/开关处理器、页层底部预留；**容器自身仍无 `<button>`/`<a>`/`@click`** | `4358C3FD…010F94` |
| `src/views/HallOperationsPerspective.vue` | **仅**舞台底部预留（`.hall-stage-inner` 底部内边距 + `--hall-cruise-nav-space`） | `368F63FE…8357A1` |
| `src/views/HallDevicePerspective.vue` | 同上（仅版式预留） | `589A6DC7…D1112F` |
| `tests/hall-cruise.test.ts` | **仅**两处控制器公共方法集断言（6→7 方法，新增 `'select'`） | `2854461E…CECF27` |

### 未修改（逐一哈希复核一致）

`server/**`、`src/components/PerspectiveSwitcher.vue`、`src/views/NurseStation.vue`、`src/App.vue`、
`src/styles/base.css`、`docs/design/tokens.css`、`src/features/hall-cruise/constants.ts`、
`registry.ts`、`HallCruisePlaceholderPage.vue`、`hall-rooms/**`、`hall-plan/**`、`hall-profile/**`、
`hall-overview/**`、`src/components/nurse/**`、`scripts/**`、`docs/traceability/progress.json`、
`package.json`（零新依赖：`package.json` 哈希与派发基线一致）。

`docs/**` 除本 run 交付目录（`docs/reference/handoffs/DASH-HALL-NAV-001/20261016-hallnav-nav001/`）外零写入；
浏览器验证脚本落在工作区 `.tmp_verify/`（非纳入仓库的脚本目录，未新增依赖）。

## 四、`tests/hall-cruise.test.ts` 两处断言前后 diff

完整 diff 与可复算的「零改动证明」见
[evidence/hall-cruise-test-assertions-diff.txt](evidence/hall-cruise-test-assertions-diff.txt)。要点：

- 派发基线：`1D271C09…FFA43`；交付工作树：`2854461E…CECF27`
- 反向重建（仅按「改动前」文本逐字还原这两处）：`1D271C09…FFA43` → **与派发基线逐字节相等**
  ⇒ 等价于「除这两处外该文件零改动」。
- 处 1（第 84 行）：`Object.keys(controller).sort()` 期望值 `reset, start, stop, subscribe` → `reset, select, start, stop, subscribe`
- 处 2（第 225→226 行）：`Object.keys(c).sort()` 期望值同上，6 方法 → 7 方法
- 依据：`hall-cruise.md` v1.3 §三「控制器新增 `select(pageId)`」。
- 其余 28 条用例逐字未动；`hall-cruise.test.ts` 之外的全部既有测试文件哈希与派发基线一致。

## 五、六项验收逐项说明

### DASH-HALL-NAV-001 导航结构与高亮

- 实现：`nav.ts` 的 `getHallCruiseNavItems(perspective)` 直接 `map` 冻结序列常量
  `HALL_CRUISE_SEQUENCES[perspective]`，标签取自 `HALL_CRUISE_NAV_LABELS`；运营＝全局/房间/位置/画像，
  设备＝全局/房间/设备/画像，顺序恒等于冻结序列。当前页项渲染 `aria-current="page"`，其余项不渲染该属性
  （浏览器实测 `current.length === 1`）。
- 无步进控件、无倒计时读数：源码扫描 + 浏览器 DOM 双证（`steps=0`、无「倒计时/剩余时长/暂停时长」文本）。
- 护士台无导航栏：`NurseStation.vue` 零引用（源码扫描），浏览器 `?perspective=nurse` 实测
  `.cruise-navbar` 不存在（截图 `nurse-1920x1080-no-navbar.png`）。
- 证据：`tests/hall-nav.test.ts` 6 条；浏览器 `*-001a…e`、`NAV-001f`。

### DASH-HALL-NAV-002 巡航开关

- 默认开：容器 `onMounted` 内 `controller.start()` 后置 `cruiseRunning = true`（进入大厅即开）。
- 开→关：`handleToggleCruise` 调 `controller.stop()`，`aria-checked="false"`、文字「巡航 关」；
  注入时钟推进 3 个时隙页位不变（单元 + 浏览器双证）。
- 关→开：`controller.start()` 从当前页重新计时；29.999s 仍停当前页、满 30s 前进；
  末页回卷首页（`OPS-002g`：`hall-profile → hall-ops-overview`）。
- 自身不发数据请求：浏览器实测点选/开关后静默窗口 `/api` 请求增量为 0（`*-004d`）。
- 证据：`tests/hall-nav.test.ts` 5 条；浏览器 `*-002a…g`。

### DASH-HALL-NAV-003 导航点选直达并关闭巡航

- `select(pageId)`：`sequence.indexOf(pageId)`，`< 0` 直接返回（**无副作用**）；命中则 `reconcile()` 后
  切页、`enteredAt = now()`、`running = false`、清定时器、`frozen = buildState()`、`emit()`。
- 已断言：点「画像」/「房间」/当前项均生效；点当前项页不变且保持关；运营维度传 `hall-device-plan`
  与设备维度传 `hall-plan` 时 `getState()` 与调用前完全相等（`toEqual(before)`），且控制器仍处运行态、
  计时继续正常前进（证明无副作用且未改运行态）。
- 被选页面按既有规则拉数：由各页组件既有生命周期负责，本包未改动其拉数/清理逻辑；
  个人画像页手动进入走既有候选选择，离开时按 v1.3 §6.3 清除（未触碰 `hall-profile/**`）。
- 证据：`tests/hall-nav.test.ts` 8 条；浏览器 `*-003a…e`、`ops-profile-manual-entry.png`。

### DASH-HALL-NAV-004 不保留关闭状态与无持久化

- 关闭态不持久化：容器与控制器均为内存态，刷新即重建（单元用例用「新控制器」等价表达
  `dispose → 新建 → start`，断言回到第 1 页且计时在走）。
- 维度切换/401 恢复：容器 `handleContextExpired` 保持既有 `stop() + reset() + emit` 原语并同步
  `cruiseRunning = false`；宿主视图收到后回默认维度并重建控制器 ⇒ 恢复为开、从第 1 页开始计时。
- URL/storage：`nav.ts`、`HallCruiseNavBar.vue`、`HallCruiseContainer.vue`、`controller.ts`、`index.ts`
  五文件源码扫描无 `localStorage`/`sessionStorage`/`history.pushState|replaceState`/`location.href=`/
  `document.cookie`；浏览器实测 `localStorage`/`sessionStorage` 除预置探针外零新增键，
  URL 仅保留既有 `?perspective=` 语义（`?cruiseDwell=` 为既有验收测试入口）。
- 无写请求：浏览器全程监听，导航与开关未产生任何非 GET 的 `/api` 请求。
- 密码流程 403/429/401：未触碰 `PerspectiveSwitcher.vue` 与 `server/**`（哈希一致），行为与
  perspective-switch v1.2 一致。
- 证据：`tests/hall-nav.test.ts` 5 条；浏览器 `*-004a…d`。

### DASH-HALL-NAV-005 版式与可点击性

- 版式：导航栏 `position: absolute`（`left/right 40px`、`bottom 22px`、高 46px），位于舞台底部；
  两视图 `.hall-stage-inner` `padding-bottom: 76px` + `--hall-cruise-nav-space: 136px`，
  巡航页层 `inset: 0 0 136px 0` 并以其 `::after` 用令牌色收口让出带。
- 互不相交：1920×1080 下导航栏包围盒 `y=1012–1058`；页脚只读声明/验证场景按钮 `y=964–1004`，
  演示标识/快照元/维度切换入口均在页眉区 `y<84` —— 浏览器 `.getBoundingClientRect()` 实测
  逐对判定 **零相交**（`*-005a`）。
- 可点击命中：`document.elementFromPoint` 判定 4 个导航项 + 开关中心点最上层元素均为自身（`*-005b`），
  即未被页面层遮挡；1280×720 下复测仍全部命中（`*-005g`）。
- 无溢出：`document.documentElement.scrollWidth/Height` ≤ 视口（1920×1080 与 1280×720 均成立）。
- 1280×720 完整可见：导航栏缩放后包围盒 `x 26.7, y 674.7, right 1253.3, bottom 705.3`，完整落在视口内。
- 令牌与动效：`HallCruiseNavBar.vue` 无硬编码色值（无 `#rgb` 字面量）、无 `infinite`、无 `animation:`
  声明，仅用 `var(--dk-*)`/`var(--s-*)`/`var(--fs-*)`/`var(--motion-fast)` 既有令牌；
  浏览器逐一读取导航栏子树 `animationIterationCount`，无 `infinite`（`*-005d`）。
- 证据：`tests/hall-nav.test.ts` 4 条；浏览器 `*-005a…h`；截图 8 张（见回执证据索引）。

### DASH-HALL-NAV-006 门禁与回归

| 门禁 | 结果 | 日志 |
| --- | --- | --- |
| `npm test` | **339/339 通过，0 失败**（17 文件；基线 310/310 + 本包 29 条） | `evidence/test-output.txt` |
| `npm run lint` | **退出码 0；0 errors、101 warnings**（全部为既有文件风格 warning，新文件零 warning） | `evidence/lint-output.txt` |
| `npm run build` | **退出码 0**（`vue-tsc --noEmit` + `vite build` 成功，67 modules） | `evidence/build-output.txt` |
| `node scripts/progress.mjs --no-open` | **退出码 1 —— 非本切片缺陷，见下** | `evidence/progress-output.txt`、`diagnostics/progress-with-sources-restored.log` |

零回退确认：既有套件（hall-cruise / hall-rooms / hall-plan / hall-profile / hall-signal-rail /
hall-overview / hall-device / nurse 系列 / demo-*）全部通过，无跳过、无新增失败。

**progress 门禁失败归属（交回架构方处置）**

- 报错：`Error: 证据或来源路径为空`（`scripts/progress.mjs:32` → `state.history.forEach(h => requireFile(h.source))`）。
- 定位：`docs/traceability/progress.json` 的 `history[82]`、`history[83]` **缺少 `source` 字段**
  （两者为同一条「DASH-HALL-NAV-001 任务包已冻结」记录的重复追加，时间 `2026-10-16T21:10:00+08:00`，
  即派发时刻由架构方写入；本切片未写入任何 docs 追踪文件）。
- 定量证明：仅把这两条的 `source` 指向已存在的本包任务包后，`node scripts/progress.mjs --no-open`
  退出码 0（`total 121 / implemented 99 / accepted 70 / open 9 / closed 9 / docs 209`），
  诊断脚本随即把 `progress.json` 恢复为**逐字节一致**（`restored byte-identical: true`）。
- 结论：门禁红由派发侧追踪数据缺字段引起，本切片实现与证据无关联失败项；
  请架构方补齐 `history[82]/[83].source`（或去重）后复跑即可转绿。本报告不擅自修改 `docs/traceability/progress.json`。

## 六、导航组件与 `select` 接口位置

| 接口 | 位置 |
| --- | --- |
| 导航栏组件 | `src/features/hall-cruise/HallCruiseNavBar.vue`（props: `perspective` / `pageId` / `running`；emits: `selectPage` / `toggle`；DOM 钩子：`.cruise-navbar`、`.cruise-nav-item[data-nav-page]`、`[data-cruise-switch]`） |
| 标签映射与取项 | `src/features/hall-cruise/nav.ts`：`HALL_CRUISE_NAV_LABELS`、`getHallCruiseNavItems(perspective)` |
| 控制器扩展 | `src/features/hall-cruise/controller.ts`：`HallCruiseController.select(pageId: string): void`（接口声明见 §三 契约注释；实现见函数体） |
| 公共导出 | `src/features/hall-cruise/index.ts`（导出 `getHallCruiseNavItems` / `HALL_CRUISE_NAV_LABELS` / `HallCruiseNavItem`） |
| 挂载与状态 | `src/features/hall-cruise/HallCruiseContainer.vue`：`cruiseRunning`、`handleSelectPage`、`handleToggleCruise`、模板内 `<HallCruiseNavBar>` |
| 版式预留 | `src/views/HallOperationsPerspective.vue` / `HallDevicePerspective.vue`：`.hall-stage-inner { --hall-cruise-nav-space: 136px; padding-bottom: 76px; }` |

## 七、限制与遗留

1. **执行模型字段未登记**（见 §一）：请架构方补记，非业务缺陷。
2. **本包不自签**：以上为实施者自证，独立性与反例由独立审计会话承担；未审计前不得升级
   `implemented` 以上状态。
3. **范围外未做（有意）**：不改序列常量、30 秒停留、页面注册表、四个巡航页面内容与数据行为；
   不触碰维度密码流程、护士台、SignalRail、`server/**`；零新依赖、零新端点、零服务端改动。
4. **已知遗留（不在本包修）**：`registry.ts` 四个已交付页位 `kind` 仍为 `placeholder`
   （DASH-HALL-CRUISE-001 观察项）——导航标签不依赖该字段，本包未改 `registry.ts`。
5. **`DASH-UI-DEBT-001` 同改两个大厅视图文件**：本包交付后，DEBT-001 派发前须按新基线重生 inputs；
   本包对两视图的改动仅限舞台底部预留（新增 `--hall-cruise-nav-space` 与 `.hall-stage-inner` 底部内边距），
   未改 SignalRail 导出/样式/断言、未改 `.hall-stage-viewport` 滚动容器块、未改 reduced-motion 块、
   未改页脚验证场景按钮语义。
6. **浏览器验收口径**：为在可观测时间内验证轮播，使用既有 `?cruiseDwell=` 测试入口把停留缩短为
   1000ms（产品默认恒 30s，`HALL_CRUISE_DWELL_MS = 30000` 未改，单元测试仍按 30 秒断言）。
7. **巡航页位下的宿主页脚可见性**：巡航页层（房间/平面/画像）在让出带内不绘制内容，宿主运营/设备总览页
   页脚在该带内可见（`evidence/footer-layer-probe.log` 记录几何）。该现象系巡航页层非全高覆盖的既有表现
   （本包前已是 `inset: 0` 的透明页脚叠加），非本包引入；导航栏与全部既定元素的**包围盒互不相交、
   导航项与开关全部可点击命中**已达成。如需彻底隐藏，属另一切片（改动 `.cruise-page-layer` 覆盖语义），
   本包不擅自扩围。
8. **未提交**：按工作协议，未 `git commit`、未部署、未修改外部系统。
9. **浏览器验证的环境说明**：首次验证时工作区已有在跑的 `:5173`/`:3100`（非本会话启动）；
   验证中途两者均停止，最终一轮由本会话以 `npm run dev:api -- --demo-scenarios` 与 `npm run dev`
   受管后台任务重启后完成（前端地址仍为任务包指定的 `http://localhost:5173/`），
   复跑结果同为 60/60；验证结束后已停止这两个临时进程。本会话未启动替代服务器。
10. **验证工具落盘**：可复跑的验证脚本随交付副本落在
    `tools/verify-hall-nav.mjs`、`tools/probe-footer-layers.mjs`、`tools/progress-diagnostic.mjs`
    三个文件（非允许编辑面的源码，属本 run 证据可复现副本，零新增依赖）；工作区另存 `.tmp_verify/` 同名脚本。

## 八、程序化验证覆盖对照

| 验收 | 单元/源码断言（`tests/hall-nav.test.ts`） | 浏览器断言（`evidence/browser-assertions.json`） |
| --- | --- | --- |
| NAV-001 | 6 条 | `*-001a`~`001e`、`NAV-001f` |
| NAV-002 | 5 条 | `*-002a`~`002g`、`*-004d` |
| NAV-003 | 8 条 | `*-003a`~`003e` |
| NAV-004 | 5 条 | `*-004a`~`004d` |
| NAV-005 | 4 条 | `*-005a`~`005h` |
| NAV-006 | 1 条 + 门禁 CLI | 见 §五 NAV-006 表 |
| 合计 | 29 条（全绿） | 60/60 通过（运营/设备各 30） |
