# DASH-HALL-CRUISE-001 实施任务包（大厅巡航引擎＋占位页）

版本：DASH-HALL-CRUISE-ENGINE-2026-10-16-v1.0。日期：2026-10-16。责任方：实施执行模型由用户按次选择（派发时指定，报告注明实际执行模型；不可用即报告阻塞，中途不换）。任务类型：实施。

本包同时是本切片的冻结契约：验收编号 DASH-HALL-CRUISE-001~006 以本文为准，派发即冻结。口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.0（frozen）；裁决依据 [DASH-HALL-CRUISE-001-decision.md](../reviews/DASH-HALL-CRUISE-001-decision.md)。

## 任务目标

大厅巡航引擎与巡航容器：机构运营、核心设备两维度按冻结序列（各 4 页）以 30 秒/页自动轮播、无限循环；序列中三个未交付页位（房间情况、地理位置/设备分布、人体详情）渲染「页面建设中」占位。本包零服务端改动、零新依赖、零新数据端点。

范围限定（防蔓延）：

- 只做巡航控制器（公共接口）、两维度巡航容器挂载、占位页与序列常量；
- 不实现房间情况/地理位置/个人画像的任何数据端点或真实页面（后续三包逐页替换占位）；
- 不触碰维度切换密码流程（`server/routes/switch-perspective.mjs` 零改动）、护士台（`/nurse` 零改动）、SignalRail 既有断言、任何 server/** 文件。

## 冻结输入

- 口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.0；行为边界：[perspective-switch.md](../../spec/perspective-switch.md) v1.2、[institution-boards.md](../../spec/institution-boards.md) v1.2、[ui-design-language.md](../../spec/ui-design-language.md) v1.1、[hall-operations-overview.md](../../spec/hall-operations-overview.md) v1.0、[hall-device-perspective.md](../../spec/hall-device-perspective.md) v1.1、[error-protocol.md](../../spec/error-protocol.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)
- 输入清单与 SHA-256：`DASH-HALL-CRUISE-001.inputs.json`（本包同级目录，派发时已生成）

## 验收范围

### DASH-HALL-CRUISE-001

序列冻结与路由不变。

**Given** 本地前端与供数服务运行，打开大厅运营或设备维度；
**When** 读取巡航控制器状态与序列常量；
**Then** 机构运营维度序列恰为 `hall-ops-overview → hall-rooms → hall-plan → hall-profile`、核心设备维度恰为 `hall-device-overview → hall-rooms → hall-device-plan → hall-profile`（页 ID 与 hall-cruise.md §2.2 一致、顺序不可变）；序列为冻结常量，运行时无接口/参数/存储可改；巡航页切换不写 URL、不写 localStorage/sessionStorage；`?perspective=` 路由参数语义与现状一致。

### DASH-HALL-CRUISE-002

自动轮播与循环。

**Given** 注入时钟的巡航控制器（`dwellMs=30_000`）已 start；
**When** 推进 30 秒、再推进 30 秒直至超过一个整轮；
**Then** 页索引逐次 +1，末页后回卷首页，连续推进三轮无跳页、无重复错序；页面停留期间不存在上一页/下一页/跳页控件；既有运营总览页刷新、来源选择与维度切换入口仍可用且语义不变（相关既有测试零回退）。

### DASH-HALL-CRUISE-003

维度与密码不变量。

**Given** 巡航运行中，通过维度切换组件发起切换；
**When** 分别注入密码错误、取消、成功与 `401 SWITCH_CONTEXT_EXPIRED`；
**Then** 切换流程语义与 perspective-switch v1.2 一致（403/429/401 行为不变，本包对 `server/routes/switch-perspective.mjs` 零改动）；切换成功后巡航重置为目标维度序列第 1 页并重新计时；巡航自身不发起维度切换、不跨维度自动跳转；收到 `401 SWITCH_CONTEXT_EXPIRED` 后回到默认维度（机构运营）并重置序列，不继续展示原维度数据。

### DASH-HALL-CRUISE-004

未交付页面的占位语义。

**Given** 巡航进入 `hall-rooms` / `hall-plan` / `hall-device-plan` / `hall-profile` 页位（对应实施包未交付）；
**When** 该页渲染并停留一个完整时隙；
**Then** 显示「页面建设中」占位（含页名、只读声明、演示标识），无任何个人字段与业务数值，不发起任何数据请求（网络断言零请求）；占位页同样占用 30 秒时隙，时序稳定不跳过。

### DASH-HALL-CRUISE-005

护士台不受巡航。

**Given** 打开 `/nurse` 并选中任一床位进入工作区；
**When** 注入时钟推进两个完整巡航周期（≥60 秒）；
**Then** 护士台无巡航容器、无页面序列、无自动切换；选中工作区与操作上下文不变；护士台无维度切换入口（DASH-SWITCH-011 回归保持）。

### DASH-HALL-CRUISE-006

巡航切片门禁与回归。

**Given** 本切片实现完成；
**When** 复跑全部工程门禁与浏览器验证；
**Then** `npm test` 全绿（既有套件零回退，含 hall-signal-rail / hall-overview / hall-api-feed / hall-device）、`npm run lint` 0 错误、`npm run build` 成功、`node scripts/progress.mjs --no-open` 退出码 0；浏览器程序化断言（1920×1080，`npm run dev`＋`npm run dev:api`）：两维度巡航依次展示总览页与三个占位页、页名/只读声明/演示标识/快照元常驻、30 秒推进可观察（允许以缩短 dwell 的测试专用入口或注入时钟脚本断言，产品默认仍 30 秒）；截图落盘。

## 允许编辑范围

**可新增**：
- `src/features/hall-cruise/`（巡航控制器、序列常量、页面注册表、占位页组件；模块路径与导出名由实施者固定并写入报告）
- `tests/hall-cruise.test.ts`（新增，承载本包全部新断言）

**可修改**：
- `src/views/HallOperationsPerspective.vue`、`src/views/HallDevicePerspective.vue`（挂载巡航容器；必须保留 `collectSignalRailItems` / `formatSignalSnapshotCode` / `SIGNAL_RAIL_LABEL` 导出与 SignalRail 既有测试断言不变）

**不得修改**：
- `server/**`（零服务端改动）、`src/components/PerspectiveSwitcher.vue`、`src/views/NurseStation.vue`、`src/features/hall-overview/**`、`src/components/nurse/**`
- `docs/**`、`scripts/**`、`docs/traceability/progress.json`、`package.json`（零新依赖）
- 全部既有测试文件（新断言一律写入新测试文件）

## 执行要求

1. **前置检查**：读适用 AGENTS.md；以 SHA-256 核对 `DASH-HALL-CRUISE-001.inputs.json`（PowerShell `Get-FileHash` 或 Node `crypto`）；若与工作树不一致，停止并报告阻塞（树上可能有其他在途切片交付，如 DASH-DEMO-CLOUD-001 的后续交付）。声明假设、编辑范围与实际执行模型。先跑 `npm test` 记录基线通过数。
2. **测试先行**：按六项验收先写失败测试（注入时钟推进、占位零请求、护士台周期不变等），保存失败输出与退出码。
3. **最小实现转绿**：巡航控制器＋容器＋占位页；重构后复跑门禁。
4. **回归**：`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全绿，保存原始日志。
5. **浏览器验证**：1920×1080 双维度巡航走查＋占位断言，截图落盘。

## 必交产物

`docs/reference/handoffs/DASH-HALL-CRUISE-001/<run-id>/`：

1. `report.md`（包版本、执行模型、哈希核对、编辑清单、六项验收逐项说明、控制器公共接口与序列常量位置、限制）
2. `evidence/`：`test-initial-failure.log`、`test-output.txt`、`lint-output.txt`、`build-output.txt`、`progress-output.txt`、浏览器断言记录与截图
3. `inputs.json`（执行时输入哈希复核）
4. `receipt.md`（摘要、证据索引、声明 implemented 不自签）

## 完成条件

必交文件齐备非空；六项验收逐项覆盖；测试全绿、lint/build/progress 退出码 0；既有套件零回退；声明 implemented 待独立审计。

## 交回方式

```text
DASH-HALL-CRUISE-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-HALL-CRUISE-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 后续三包（ROOMS/GEO/PROFILE）将逐页替换占位：页面注册表须为每页保留稳定页位标识（hall-rooms / hall-plan / hall-device-plan / hall-profile），替换时只改页位→组件映射，不动序列常量与引擎。
- 审计按克制原则备妥待命，不自动派发；可与后续巡航子切片或相邻演示切片合并。
- 占位页文案必须如实（「页面建设中」），不得用任何合成数字填充占位。
