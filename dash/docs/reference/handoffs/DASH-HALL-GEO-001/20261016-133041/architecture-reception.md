# DASH-HALL-GEO-001 架构接收记录

日期：2026-10-16。核对会话：当前架构 agent。核对对象：`docs/reference/handoffs/DASH-HALL-GEO-001/20261016-133041/`。实施执行模型（report/receipt 注明）：**deepseek-v4.1-flash**（goai 路由，DSH harness 执行子代理会话，架构于受控并行模式拉起，中途未换）。

性质：架构接收核对，非独立审计；只允许挂接 implemented。

## 一、必交产物与门禁（含并行豁免）

report/receipt/inputs/evidence 齐备非空：test-initial-failure.log（红，Cannot find module）、test-output.txt（**隔离 hall 系 8 文件 173/173 全绿**；全量 282/293，**11 失败 100% 落在并行在途 BPREM 文件 tests/demo-bprem.test.ts**，两轮复跑稳定、既有套件零回退）、lint（本面隔离 0 error/21 warning exit 0；全量被 BPREM 红文件 9 个 TS 错误阻塞）、build（本面 `npx vite build` 59 modules 成功）、progress exit 0、浏览器 **21/21 PASS**（运营/设备两变体走查＋error/real/invalid 态＋快照元常驻＋离开卸载＋**隔离端口 3111/5176**——5173/3100 被并行会话占用未 kill，自启服务已关闭）、6 张截图。

**门禁豁免（架构裁定）**：GEO-004「四门禁全绿」的**全量**部分当前被并行 BPREM 的红测试文件阻塞（非本包缺陷）；按受控并行豁免，以隔离本面门禁＋交付后全量复跑为闭合依据——**BPREM 交付后由架构方全量复跑四门禁（npm test/lint/build/progress）确认整树归零**，作为 GEO-004 的收尾证据（记录于历史）。

## 二、哈希与禁改区（架构会话独立复算）

- frozenInputs 8/8 与派发一致；baselineWorktree 34 项：**29 个禁改锚点全部保持派发哈希**；恰 4 个允许锚点按声明变更（hall-api.mjs/.d.mts 挂载、demo-floor-plan.json 追加 13 台 devicePoints、HallCruiseContainer.vue 两页位映射）；registry.ts 未改（执行者说明：容器硬编码页位映射，与 ROOMS 同模式——接受，registry 驱动留后续扩展）。
- 新增面恰为允许范围：hall-plan.mjs、src/features/hall-plan/×2、tests/hall-plan.test.ts（19 项）。
- 禁改区（device-perspective 聚合 13 台钉死值、demo-devices/beds、hall-rooms 投影、NurseStation、nurse 组件、sim 面、scripts、progress.json、package.json、既有测试）零改动。

## 三、四项验收覆盖

GEO-001 双变体投影契约（共用楼层几何、400 INVALID_REQUEST、PII 零命中）、GEO-002 与钉死口径逐项对账（device 变体在线 10/离线 2 与 device-perspective 逐项相等；operations 变体房间四状态与 hall-rooms 逐项相等 40/24/12/4；40 床一致）、GEO-003 页面集成与形态约束（SVG 平面两变体、无 2D 地图/外网坐标、状态机、离开清理）、GEO-004 校验与门禁（非法平面 invalid-data、隔离恒 demo、本面门禁绿＋全量待 BPREM 收尾复跑）——单测 19 项＋浏览器 21/21 逐项承载，与 report 逐项说明一致。

## 四、如实留档（不阻断）

1. 全量门禁被并行 BPREM 红文件阻塞（非本包缺陷），闭合路径见 §一豁免。
2. `planSpace/planScenario/planPerspective` 为程序化验证入口（与 cruise/rooms 同模式），产品无手动控件，接受。
3. 浏览器双服务并行占用处理正确（未 kill 他人进程、隔离端口验证、自启服务已关）。

## 五、结论

接收通过（含并行豁免项），**DASH-HALL-GEO-001~004 挂接 implemented**（specVersion：任务包 DASH-HALL-GEO-2026-10-16-v1.0）。全量门禁复跑收尾记录于 BPREM 交付后。巡航链合并审计待命（将覆盖 ROOMS/GEO/PROFILE/BPREM/DEBT，按并行模式证据特征归属甄别核对）。