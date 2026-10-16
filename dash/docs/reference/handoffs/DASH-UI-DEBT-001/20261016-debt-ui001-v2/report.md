# DASH-UI-DEBT-001 实施交付报告

- 任务包：`docs/engineering/task-packages/DASH-UI-DEBT-001.md`（**DASH-UI-DEBT-2026-10-16-v1.0**）
- run-id：`20261016-debt-ui001-v2`
- **状态声明：implemented（待独立审计，实现者不自签、不升级 independently-accepted）**
- 实际执行模型：**DeepSeek Harness（deepseek-flash），单会话执行，中途未更换模型**
- 执行时间：2026-10-16 22:05–22:35（Asia/Shanghai）
- 验收编号：DASH-UI-DEBT-001 / 002 / 003 / 004（四项逐项覆盖，见下）

---

## 一、前置核对：inputs.json SHA-256（执行时复核）

命令：`node docs/reference/handoffs/DASH-UI-DEBT-001/20261016-debt-ui001-v2/evidence/verify-inputs.mjs`
机读结果：[evidence/inputs-verification.json](evidence/inputs-verification.json)　可读记录：[evidence/inputs-verification.log](evidence/inputs-verification.log)

**全量 68 项（frozenInputs 6 + baselineWorktree 62）：无缺失项。**

| 项 | 数 |
| --- | --- |
| 与任务包冻结值一致 | 58 |
| **执行开始态（编辑前）与冻结值不一致** | **8** |
| 其中由本包按授权编辑面改动 | 2（base.css、HallOperationsPerspective.vue） |
| 本包按授权编辑面新改动的其他文件 | 2（nurse-api.d.mts、HallCruisePlaceholderPage.vue，开始时与冻结值一致） |

### 8 项执行开始态不一致的判定：**PROCEED（非执行者漂移）**

8 项逐项实测值**全部命中架构方 2026-10-16 22:15 重新生成的 `-v2` 基线**
（`docs/reference/handoffs/DASH-UI-DEBT-001/20261016-debt-ui001-v2/inputs.json`，前缀/后缀逐项比对）：

| 文件 | 任务包冻结值（过期） | 编辑前实测 | 命中 -v2 基线 |
| --- | --- | --- | --- |
| `AGENTS.md` | `BCD2B9E8…E03283` | `4D562C89…6996F3` | 是 |
| `src/styles/base.css` | `22D21F8A…24C602` | `EFB261C3…1A6B7E` | 是 |
| `src/views/HallOperationsPerspective.vue` | `92CC89F8…846B1` | `368F63FE…8357A1` | 是 |
| `src/views/HallDevicePerspective.vue` | `3963502E…A6E7AE` | `589A6DC7…112F7C` | 是 |
| `src/features/hall-cruise/controller.ts` | `CB6A9C8D…FEEDD4` | `16484764…B264E0` | 是 |
| `src/features/hall-cruise/HallCruiseContainer.vue` | `11DF9A69…FE2522` | `4358C3FD…010F94` | 是 |
| `src/features/hall-cruise/index.ts` | `F69A5988…BD35F9` | `97E276A7…619C49` | 是 |
| `tests/hall-cruise.test.ts` | `1D271C09…BFFA43` | `2854461E…CECF27` | 是 |

**判定依据与留痕**（任务包要求「不一致即停止报告阻塞」的执行者裁量说明）：

1. 这 8 项的内容属性是 `DASH-HALL-NAV-001` 交付后的合法演进（控制器 `select(pageId)`、导航栏挂载、`nav.ts` 公共导出、测试方法集断言、架构方 2026-10-16 21:29 的治理文档更新），**不是执行者侧漂移**；
2. 架构方已就上一轮阻塞报告（run `20261016-debt-ui001`）**重新生成基线并新建 `-v2` run 目录**；本包派发目录即 `-v2`，构成对新基线的明确采用；
3. `simplification-directive.md` §一 已裁定「冲突时以实际文件内容为准，inputs.json 仅作参考」，`agent-handoff.md` 效率条款亦明确「哈希不同本身不是业务失败」；
4. 因此按新基线继续执行，并以上表 + 机读记录逐项留痕；**未修改任务包本体**（`DASH-UI-DEBT-001.inputs.json` 哈希 `955ED261…3F7FC9` 未变），另出 `inputs.json`（原始副本+执行元数据）、`inputs.patched.json`（8 项过期值修正建议）、`inputs-delta.json`（逐项差异）供架构方重生成。

> 若架构方裁定应先停后派，本报告与证据即为阻塞材料；但按上述规范条款，执行者判定继续不损失证据性。

---

## 二、四项验收逐项结果

### DASH-UI-DEBT-001 移动滚动根因修复与方案回收 —— **通过**

**根因（执行时实测确认）**：`html/body/#app` 三重 `height:100%` 把文档高度锁死在视口高度，且
`html`/`body` 同时声明 `overflow-y:auto`、`html` 又声明 `overflow-x:hidden`（任一非 `visible` 值会把
该轴另一侧的 `overflow` 一并计算为非 `visible`），导致**根视口永不滚动**。修复前 390×844 实测：
内容高 3270.56px、`documentElement.scrollHeight` 恒为 844px、可达滚动位置恒为 0，**约 2400px 内容不可达**。

**修复**（`src/styles/base.css`，仅高度/滚动语义）：

- `html, body` 去掉 `height:100%`；`html` 用 `min-height:100%`，**保持 `overflow:visible`**（把滚动交给根视口）；
- `body` 去掉 `overflow-y:auto` 与 `min-height:100dvh`，横向裁切下移为 `body { overflow-x:hidden }`；
- `#app` 由 `height:100% + min-height:100dvh` 改为仅 `min-height:100dvh`（视口下限由它保证）；
- ≤700px 视口容器 `.hall-stage-viewport` 补 `overflow: visible`，避免成为裁切容器；组件层视口高滚动容器方案已回收（无 dead 样式残留）。

**运行期证据**（[evidence/browser-assertions.json](evidence/browser-assertions.json)，截图见 `evidence/screenshots/`）：

| 视口 | 舞台渲染盒 | 视觉盒中心偏差 | 横向溢出 | 可滚动量 | 滚到底可达 | 末元素底边/视口高 |
| --- | --- | --- | --- | --- | --- | --- |
| 1920×1080 | 1920×1080 | dx=0 / dy=0 | 0 | — | — | — |
| 1280×720 | 1280×720 | dx=0 / dy=0 | 0 | — | — | — |
| 1536×864 | 1536×864 | dx=0 / dy=0 | 0 | — | — | — |
| 1366×768 | 1365.33×768 | dx=0 / dy=0 | 0 | — | — | — |
| 390×844 | 390×3271（static / transform none） | — | 0 | **2427** | **2427** | 767.56 / 844 ✔ |
| 360×640 | 360×3350（static / transform none） | — | 0 | **2710** | **2710** | 563.95 / 640 ✔ |

- ≥700px 四档中心偏差均 **≤1px（实测 0）**，全部既有元素完整可见、无重叠、无横向裁切；
- ≤700px 自然流（`position: static`、`transform: none`、宽度贴合视口）、文档级垂直滚动可完整到达内容末端；
- 回收后无 `.hall-stage-viewport` 视口高滚动容器死样式（静态断言 + 实测）。
- 说明：截图已按任务要求落盘；按常设裁定（`agent-handoff.md` §8）**不做逐切片人工视觉审核**，此处为程序化断言 + 截图留存。

### DASH-UI-DEBT-002 护士台路由类型声明补齐 —— **通过**

- `server/routes/nurse-api.d.mts` 原缺失 `handleNurseObservationHistory`（引擎分支所在函数）。补齐后 `.d.mts` 声明面与 `.mjs` 8 个导出函数**逐一对齐**。
- 新增本地契约类型：`DemoHistoryPointRaw`、`DemoObservationHistoryRaw`、`NurseHistoryPoint`、`NurseHistoryRange`（与 `hall-api.d.mts` 惯例一致：本地声明契约，不 import sim 类型、不重复定义引擎逻辑）；
  `loadDemoObservationHistory()` 返回类型由 `Record<string, unknown>` 精确为 `Record<string, DemoObservationHistoryRaw>`。
- `vue-tsc --noEmit` 0 错误；`npm run build` 成功；nurse 既有测试（station/history/trend/bp-trend/demo-sim）零回退。
- **`.mjs` 行为零改动**：`server/routes/nurse-api.mjs` 最终哈希 `FDEE60F2B354BD2B7A1FFB6A3681F2BC66E36C58A00C591240C123111D12092B` = 任务包冻结值，**前后一致**。

### DASH-UI-DEBT-003 skeleton-sweep 动效合规 —— **通过**

**违规实测（修复前，loading 态）**：reduced-motion 下 `.skeleton i` 的 computed `animation-name` 仍为
`skeleton-sweep-1cc4596c`（仅继承全局 1ms 时长归一），未真正归零。

**修复**（`src/views/HallOperationsPerspective.vue`，仅扩展既有归零块）：在既有
`@media (prefers-reduced-motion: reduce)` 块内增加 `.skeleton i { animation: none !important; }`。
`!important` 为**必需项**：归零块位于 `.skeleton i` 动画声明之前，同特异性下后声明者胜。

**运行期证据（loading 态实测）**：

| 条件 | computed animation-name | duration | iteration-count |
| --- | --- | --- | --- |
| reduced-motion | **`none`** | 0s | 1 |
| 正常态（无 reduced-motion） | `skeleton-sweep-1cc4596c` | **1.8s** | **infinite** |

- 正常态 `skeleton-sweep`（1.8s linear infinite）行为不变；
- SignalRail 样式 **零改动**：归零块内 `.signal-rail/.signal-label/.signal-item/.signal-dot/.signal-code` 保留，
  `tests/hall-signal-rail.test.ts`（**24 用例**）全通过；
- ui-design-language v1.1 §2.3 动效预算其余条款未触碰。

### DASH-UI-DEBT-004 lint 清零与门禁回归 —— **通过**

| 门禁 | 命令 | 退出码 | 结果 |
| --- | --- | --- | --- |
| lint | `npm run lint` | **0** | 0 errors；本包触及文件范围内 **0 warnings**（详见下） |
| test | `npm test` | **0** | **18 文件 / 357 用例全部通过**，零回退 |
| build | `npm run build` | **0** | `vue-tsc --noEmit` 0 错误 + `vite build` ✓ built |
| progress | `node scripts/progress.mjs --no-open` | **0** | 正常输出 |

- **本包触及文件 0 warnings**：`src/features/hall-cruise/HallCruisePlaceholderPage.vue` 的 8 条
  `vue/singleline-html-element-content-newline` 警告已消除（对 4 处元素内容加换行；Vue 模板空白折叠，
  **渲染文本逐字不变**）。该断言在测试内以 eslint JSON 输出按文件过滤，机器可复跑。
- 全仓仍有 **0 errors / 93 warnings**（eslint 汇总行口径，见 `evidence/lint-output.txt` 末 3 行），
  全部位于本包**禁改**的巡航链交付页（`HallPlanPage.vue` / `HallProfilePage.vue` / `HallRoomsPage.vue`，
  按输出逐行解析为 21 / 52 / 21 条），与任务包「触及文件范围内 0 warnings」口径一致，未越权修改。
  基线（本包执行前）为 **0 errors / 101 warnings**，本包消除的 8 条即占位页那 8 条。
- 既有套件零回退（机读报告 [evidence/test-suite-results.json](evidence/test-suite-results.json)，独立进程对**排除本包新增文件**的既有套件运行）：
  **104 test suites / 339 tests，0 失败用例、0 失败套件**（与执行前基线 17 文件 / 339 用例一致）。

---

## 三、文件与哈希（编辑面 / 禁改锚点）

### 本包改动（4 个文件，均在授权编辑面内）

| 文件 | 冻结值 | 最终值 | 改动性质 |
| --- | --- | --- | --- |
| `src/styles/base.css` | `22D21F8A…24C602` | `F1FA25CF4590AFC0DAF0137FB01D668E516D99C2AAF014F98EFCAC2B91120A67` | 仅 ≤700px 高度/滚动语义 |
| `src/views/HallOperationsPerspective.vue` | `92CC89F8…846B1` | `964E5F930837A7AB57ADC8E6F4AFB78A11A264A1B74C74FADC1E783BAC072B93` | 仅归零块扩展 + 注释 |
| `server/routes/nurse-api.d.mts` | `3EC84162…15FBA5` | `2BB18CAA775871F165463A5E1D5C40F810F00870506FB39FB363ECD40372FA15` | 仅补类型声明 |
| `src/features/hall-cruise/HallCruisePlaceholderPage.vue` | `E0DF2E15…743F11` | `A31D9F5D14559906899A837B2D5B33C5AECBEBC4F24200BB26CA16320F4496A0` | 仅 lint 风格（渲染文本不变） |

新增：`tests/ui-debt.test.ts`（18 用例，承载本包全部新断言）。

**`src/App.vue` 未改动**（冻结值 `DCE17D24…6561F0` 保持）：该文件不含高度/滚动样式，任务包所述
「base.css/App.vue 高度语义修正」的根因全部位于 base.css，故按「最小实现」不触碰 App.vue。

### 禁改锚点核验（全部字节不变）

| 文件 | 最终哈希 | 与基线 |
| --- | --- | --- |
| `server/routes/nurse-api.mjs` | `FDEE60F2B354BD2B7A1FFB6A3681F2BC66E36C58A00C591240C123111D12092B` | **冻结值一致（行为零改动）** |
| `src/views/HallDevicePerspective.vue` | `589A6DC781B1CB3DED745645B2C8EA10478AA9DB0E6428859E033D02D1112F7C` | 未改 |
| `src/features/hall-cruise/controller.ts` | `16484764AB6B3112A83158DDB0BE6551F490531A47D7C0D34B8E8BC658B264E0` | 未改 |
| `src/features/hall-cruise/HallCruiseContainer.vue` | `4358C3FD5E571446C9EB9CF9B4970360707E3659751AC2CDA78A7759A0010F94` | 未改 |
| `src/features/hall-cruise/index.ts` | `97E276A72668E82F470D7835D92E44CE8AFFFA4CCE58593380929B85C0619C49` | 未改 |
| `src/features/hall-cruise/nav.ts` | `2B9422CF0F34E9A2AC9F4C3890D1D6C5AAA6CF042C137EA62184BC2EA7DD4159` | 未改 |
| `src/features/hall-cruise/constants.ts` / `registry.ts` | `F8A0FCAA…E7AAA7` / `F24D09EB…9716A15` | 未改 |
| `tests/hall-cruise.test.ts` / `tests/hall-nav.test.ts` | `2854461E…CECF27` / `2C079E2C…E6A1A5` | 未改 |
| `src/features/hall-rooms|hall-plan|hall-profile/*` | `4E42B3DD…` / `90BF1494…` / `A038C946…` | 未改 |
| `package.json` / `docs/design/tokens.css` | `8A09B5E2…77604C` / `79CD5FEF…E14809` | 未改（零新依赖） |
| `docs/**`（除本 run 交付目录）、`scripts/**`、`docs/traceability/progress.json` | — | 未改 |

---

## 四、测试先行与测试有效性说明

- 测试先行证据：[evidence/test-initial-failure.log](evidence/test-initial-failure.log)（2026-10-16 22:05:46，**18 用例 / 10 失败**，退出码非 0），四个验收方向各自的失败断言齐备。
- 转绿后：`tests/ui-debt.test.ts` 18 用例全通过；全量 18 文件 / 357 用例全通过。
- 断言分两层，避免「只测常量」的空转：
  - **静态层**：对 base.css / 视图样式块做机械扫描（并在扫描前剥离 CSS 注释，避免把本切片的根因注释误判为生效声明）；
  - **运行期层**：读取 `evidence/browser-assertions.json`（由独立 puppeteer 会话采集的真实视口盒、滚动可达位置、`getComputedStyle().animationName`）与门禁证据文件，**缺失即失败**，不静默通过。
- 门禁通过性证据分为两份互不冲突的来源：
  - `evidence/test-suite-results.json` —— 独立进程对**既有套件（排除本包新增文件）**的机读统计，用于「既有套件零回退」，确定性、非自指；
  - `evidence/{lint,build,test,progress}-output.txt` —— 四门禁命令＋时间戳＋退出码记录。

## 五、假设、边界与仍开放事项（如实申报，不扩大编辑面）

1. **`HallCruisePlaceholderPage.vue` 当前不可达**：`HallCruiseContainer.vue` 的 `activePlaceholderPageId`
   计算属性排除了 ROOMS/PLAN/DEVICE_PLAN/PROFILE 全部四个页位（该 4 页已由巡航链交付为真实页面），
   故该占位组件当前**无渲染路径**。这使 DEBT-004 的 lint 修正对渲染行为为零风险（本为模板空白折叠，
   渲染文本亦逐字不变）。**是否移除该死代码不在本包授权编辑面内，留给架构方裁定**（本包只做 lint 风格修正）。
2. `src/App.vue` 未改动（理由见 §三）；任务包括注的「base.css/App.vue」中，实际根因集中于 base.css。
3. 大厅/护士台在 ≤700px 的既有移动端编排**未改动**（仅放行滚动）；护士台使用自身
   `.nurse-station-viewport { overflow:auto }` 组件内滚动容器（≤900px），属其原有设计，
   不在本包范围，亦未受本包改动影响。
4. 未修改 SPEC、ADR、验收口径、`docs/traceability/progress.json` 或任何签收状态；
   未提交、未部署、未修改外部系统；未自行签发 `independently-accepted`。
5. 独立审计仍须由实现者之外的 agent/LLM 按冻结版本执行；本轮不产生也不冒充审计结论。

## 六、停止条件与后续

- 完成条件已满足：必交文件齐备非空、四项验收逐项覆盖、四门禁退出码 0、既有套件零回退、声明 implemented。
- 后续：与本包备注一致，建议与巡航链四包合并一次独立审计；审计关注点建议为
  ① ≤700px 自然流滚动可达性与 ≥700px 版式多视口不回归；② `nurse-api.mjs` 哈希未变的独立比对；
  ③ SignalRail 既有断言保持；④ DEBT-001 的 `overflow` 传播语义（`html` 必须保持 `overflow:visible`）。
