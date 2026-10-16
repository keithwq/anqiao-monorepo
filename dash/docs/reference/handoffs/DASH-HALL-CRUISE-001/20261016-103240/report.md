# DASH-HALL-CRUISE-001 实施交付报告（巡航引擎＋占位页）

- 任务包：`docs/engineering/task-packages/DASH-HALL-CRUISE-001.md`
- 包版本：**DASH-HALL-CRUISE-ENGINE-2026-10-16-v1.0**（派发即冻结）
- 口径源：`docs/spec/hall-cruise.md` v1.0（frozen）；行为边界：perspective-switch v1.2 / institution-boards v1.2 / ui-design-language v1.1 等
- 交付 run-id：`20261016-103240`（上海时区）
- 日期：2026-10-16

## 一、实际执行模型

**deepseek-v4.1-flash（goai 路由，DSH harness 执行子代理会话）**。全程未更换；如不可用应在交付目录写阻塞报告（本次可用，未阻塞）。本报告如实注明执行模型，供架构方核对「实施执行者」指派与独立审计分离。

## 二、前置检查与哈希核对

1. 读 `AGENTS.md`（真相层级：SPEC > ADR/glossary > 行为测试 > 代码；证据状态契约；禁改区规则）。
2. 通读任务包全文与冻结输入。
3. SHA-256 逐项核对 `DASH-HALL-CRUISE-001.inputs.json`：
   - **frozenInputs 9 项**：全部与派发时哈希一致（`docs/spec/hall-cruise.md` 等 8 份规格 + `AGENTS.md`）。
   - **baselineWorktree 14 项**：派发时 14/14 一致。
   - 实施结束后基线复核：**12 项仍与派发哈希逐字节一致**（App.vue、NurseStation.vue、PerspectiveSwitcher.vue、hall-overview/index.ts、server/hall-api.mjs、tokens.css、base.css、4 份既有测试、package.json）；**仅两个允许编辑视图哈希变化**（`src/views/HallOperationsPerspective.vue` → `92CC89F8…84B1`、`src/views/HallDevicePerspective.vue` → `3963502E…7AE`），符合 inputs.json 备注（可编辑文件锚点、编辑须保留 SignalRail 导出与既有断言）。
   - 执行时哈希复核副本落盘交付目录 `inputs.json`。
4. 基线测试：实施前 `npm test` = **206/206 通过（11 文件）**；实施后 = **236/236 通过（12 文件）**，既有套件零回退。

## 三、编辑清单

**新增（6 文件，`src/features/hall-cruise/`）**：
| 文件 | 内容 |
| --- | --- |
| `constants.ts` | 页 ID 常量 `HALL_CRUISE_PAGE_IDS`（6 页位）、冻结序列 `HALL_CRUISE_SEQUENCES`（Object.freeze）、`HALL_CRUISE_DWELL_MS = 30_000`、`HALL_CRUISE_DEFAULT_PERSPECTIVE = 'operations'` |
| `registry.ts` | 页面注册表 `HALL_CRUISE_PAGE_REGISTRY`（6 页位 id/name/kind）、`getCruisePageDef`、`isPlaceholderPageId` |
| `controller.ts` | 巡航控制器 `createHallCruiseController`（§三公共接口） |
| `HallCruiseContainer.vue` | 巡航容器：启动控制器、总览页位透出宿主视图、占位页位全舞台占位层覆盖；`handleContextExpired` 原语 |
| `HallCruisePlaceholderPage.vue` | 占位页组件（页面建设中、页名、只读声明、演示标识、快照元—） |
| `index.ts` | 公共导出面（任务包要求模块路径固定，本切片定为 `src/features/hall-cruise/`） |

**新增测试（1 文件）**：`tests/hall-cruise.test.ts`（30 断言，承载本包全部新断言；既有测试文件零改动）。

**修改（2 文件，允许编辑面）**：`src/views/HallOperationsPerspective.vue`、`src/views/HallDevicePerspective.vue` —— 仅挂载 `<HallCruiseContainer>`（含 `?cruiseDwell=` 测试入口解析）；保留 `collectSignalRailItems` / `formatSignalSnapshotCode` / `SIGNAL_RAIL_LABEL` 导出与 SignalRail 既有断言不变（hall-signal-rail 24 断言全绿）。

**零改动面**：server/**（含 switch-perspective.mjs、hall-api.mjs）、PerspectiveSwitcher.vue、NurseStation.vue、hall-overview/**、nurse 组件、docs/**（既有文档）、scripts/**、progress.json、package.json（零新依赖）、全部既有测试文件。

## 四、控制器公共接口与序列常量位置

- 序列常量：`src/features/hall-cruise/constants.ts` —— `HALL_CRUISE_SEQUENCES.operations = ['hall-ops-overview','hall-rooms','hall-plan','hall-profile']`；`.device = ['hall-device-overview','hall-rooms','hall-device-plan','hall-profile']`；`Object.freeze` 双层冻结，运行时无接口/参数/存储可改。
- 页面注册表：`src/features/hall-cruise/registry.ts` —— 每页保留稳定页位标识（hall-rooms / hall-plan / hall-device-plan / hall-profile），后续替换包只改页位→组件映射，不动序列常量与引擎。
- 巡航控制器：`src/features/hall-cruise/controller.ts`：
  - `createHallCruiseController({ perspective, sequence, dwellMs=30_000, now=Date.now, setTimer?, clearTimer? })`
  - state：`{ perspective, pageId, pageIndex, enteredAt }`
  - 公共方法：`start()` / `stop()`（冻结展示）/ `reset()`（回当前维度序列第 1 页并重新计时）/ `getState()` / `subscribe(listener)`（立即发出当前状态，返回取消函数）/ `dispose()`（清除定时器，之后回调无效）
  - 计时模型：页面位置是注入时钟的确定性纯函数（elapsed/dwellMs 取整前进，末页回卷、无限循环）；不漂移、不跳错序；计时独立于页面数据加载。
  - 可选 `setTimer/clearTimer` 为测试注入扩展（最小契约之外的文档化扩展），产品默认全局 setInterval/clearInterval。
- 容器/占位组件：`HallCruiseContainer.vue` / `HallCruisePlaceholderPage.vue`（纯展示，无任何切页控件）。

## 五、六项验收逐项说明

### DASH-HALL-CRUISE-001（序列冻结与路由不变）—— 通过
- `tests/hall-cruise.test.ts` DASH-HALL-CRUISE-001 组（5 断言）：两维度序列逐项相等且顺序不可变；双层 `Object.freeze`；控制器公共接口恰为 6 方法（无运行时改序入口）；巡航模块源码零 URL/localStorage/sessionStorage 写入、不解析 `?perspective=`（App.vue 语义现状回归扫描）。
- 浏览器：巡航切页后 `location.href` 保持入口地址、localStorage/sessionStorage 键数 0（PASS）。

### DASH-HALL-CRUISE-002（自动轮播与循环）—— 通过
- 单测（注入时钟 dwellMs=30_000）：start 停首页、每推进 30s `pageIndex`+1、末页回卷、14 步三轮无跳页/无重复错序、29.999s 停留/满 30s 才前进、容器模板无上一页/下一页/跳页控件与 @click、运营总览刷新/来源选择/维度切换入口保留（模板回归扫描）。
- 浏览器（?cruiseDwell=1200 测试入口）：运营维度 overview→rooms→plan→profile→回卷 overview 全程可观察（PASS）；无 cruiseDwell 参数时 3.2s 仍停第 0 页（产品默认 30 秒不变，PASS）。

### DASH-HALL-CRUISE-003（维度与密码不变量）—— 通过（端到端 401 触发面见「限制」）
- 单测：两维度各自从本维度序列第 1 页开始；公共接口无切换方法、运行中 perspective 全程不变；设备维度两轮只出现设备序列页位（绝无 hall-plan/hall-ops-overview）；`reset()` 回第 1 页并重新计时（enteredAt=重置时刻、未满 30s 不前移）；stop 冻结展示、停止态 reset 仍回第 1 页；`HALL_CRUISE_DEFAULT_PERSPECTIVE='operations'` 且 401 恢复组合（停原维度→默认维度运营序列第 1 页重新计时）；容器 `handleContextExpired` 原语 + 设备视图 `recoverDefaultPerspective` 转发存在。
- 浏览器：密码流程回归（错误密码 403 弹窗提示且保持运营维度、取消关闭弹层保持维度、demo123 成功切到设备维度且巡航在设备序列第 1 页重新计时、URL 变 `?perspective=device`）全 PASS。`server/routes/switch-perspective.mjs` 零改动（哈希未变）。
- 巡航自身不发起维度切换、不跨维度自动跳转：单测 + 容器无切换代码。

### DASH-HALL-CRUISE-004（未交付页面的占位语义）—— 通过
- 单测：4 页位注册为 placeholder（名称 房间情况/地理位置/设备分布/人体详情）；占位源码含「页面建设中」+ 页名 + 只读声明 + 演示标识、无个人字段/业务数值/床号/体征（词表+数字正则扫描）；巡航模块全部源码零 fetch/XHR/WebSocket；占位同样占用 30s 时隙、进入/停留/离开边界稳定、四占位页位完整出现。
- 浏览器：两个维度共 6 次占位时隙断言（页面建设中、页名、只读、【演示模式】、快照时间—）全 PASS；占位时隙窗口零 /api 请求（operations count=0、device count=0）。

### DASH-HALL-CRUISE-005（护士台不受巡航）—— 通过
- 单测：NurseStation.vue 零 hall-cruise 引用、无 巡航/轮播 标记；hall-cruise 特性仅被两个大厅视图引用；无 PerspectiveSwitcher（DASH-SWITCH-011 回归）。
- 浏览器（新增）：`/nurse` 无 `.hall-cruise-container`/`.cruise-page-layer`/`.perspective-switcher`；两个完整巡航周期后仍无巡航容器（不变性）。截图 `browser-nurse-cruise-free.png`。
- 既有 nurse 套件（nurse-station/trend/bp-trend/history/demo-sim 共 77 断言）全绿。

### DASH-HALL-CRUISE-006（巡航切片门禁与回归）—— 通过
| 门禁 | 命令 | 结果 | 日志 |
| --- | --- | --- | --- |
| 测试 | `npm test` | **236/236 通过，0 失败**（12 文件） | `evidence/test-output.txt` |
| Lint | `npm run lint` | **0 错误**（vue-tsc --noEmit + eslint） | `evidence/lint-output.txt` |
| Build | `npm run build` | **成功**（vue-tsc + vite build） | `evidence/build-output.txt` |
| 进度 | `node scripts/progress.mjs --no-open` | **退出码 0** | `evidence/progress-output.txt` |
| 浏览器 | 1920×1080，`npm run dev`＋`npm run dev:api` | **30/30 断言全 PASS，退出码 0** | `evidence/browser-assertions.json` + 10 张截图 |

测试先行红阶段证据：`evidence/test-initial-failure.log`（exit 1，`Cannot find module '../src/features/hall-cruise/index.ts'`）。

## 六、限制与边界（交回架构方）

1. **401 SWITCH_CONTEXT_EXPIRED 端到端触发面不在本切片**：本切片 server/** 零改动（`switch-perspective.mjs` 处理的是 POST 密码校验；hall 数据端点当前不产生 `401 SWITCH_CONTEXT_EXPIRED`，该触发属真实源授权契约，OPEN-02/03）。前端侧已交付并单测引擎原语：`reset()`（回第 1 页重计时）、`HALL_CRUISE_DEFAULT_PERSPECTIVE='operations'`、容器 `handleContextExpired`（stop+reset+上抛事件）、设备视图 `recoverDefaultPerspective`（转发为回默认维度）。**端到端「收到 401 自动回默认维度」的最终装配在 App.vue 层**（App.vue 为冻结基线锚点，不在本包允许编辑面）——建议架构方在真实源接入切片或后续包中评估 App 层装配，本包不越界暗改。
2. **占位页「演示标识」语义**：占位页无数据空间，按 hall-cruise §三「含…演示标识」渲染与既有大厅页一致的【演示模式】chip；快照元区域如实显示「—」（不虚构数值）。若架构方要求占位页不显示【演示模式】，属文案口径调整，改注册表/占位组件即可，不动引擎。
3. **巡航容器架构**：采用覆盖层方案——总览页位（各维度序列首页）透出既有宿主视图内容（保留全部既有模板结构与 SignalRail 断言），占位页位渲染全舞台占位层（`.hall-cruise-container` absolute inset 0，占位层 z-index 2、pointer-events auto；宿主视图始终挂载其下）。这是对既有视图侵入最小的方案，且满足「巡航依次展示总览页与三个占位页」。
4. **`?cruiseDwell=<ms>` 测试入口**：仅浏览器程序化验证用（验收允许「缩短 dwell 的测试专用入口」）；产品默认恒 `HALL_CRUISE_DWELL_MS = 30_000`（单测 + 浏览器断言双重证明）。
5. **护士台周期不变断言形态**：浏览器无法在护士台注入巡航时钟（护士台本无巡航），005 以「结构零引用 + 两周期观察不变 + 既有 nurse 套件全绿」组合覆盖。
6. **命名与模块路径**：本包固定 `src/features/hall-cruise/`，公共导出见 `index.ts`；后续替换包按任务包备注只改 `registry.ts` 页位→组件映射。
7. 未修改 SPEC/ADR/追踪签收状态（progress.json 未动）；规格缺口/边界如上，交回架构方裁决。
