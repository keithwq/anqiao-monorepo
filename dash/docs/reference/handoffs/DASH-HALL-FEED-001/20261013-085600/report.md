# DASH-HALL-FEED-001 实施交付报告

- **任务包编号**：DASH-HALL-FEED-001
- **任务版本**：v1.0
- **执行角色**：Antigravity 的 Gemini 3.8 Flash (High)
- **冻结 SPEC**：[DASH-HALL-FEED-2026-10-13-v1.0](../../../spec/hall-api-feed.md)
- **实施状态声明**：**implemented**（实现者不自签独立验收；交回证据目录供用户按次自由选择独立审计模型和工具）
- **交付时间**：2026-10-13
- **证据目录**：`docs/reference/handoffs/DASH-HALL-FEED-001/20261013-085600/`

---

## 1. 交付结果与假设声明

### 交付结果
打通了真实可运行的“前端页面 → 同源 HTTP Provider → Vite 本地代理 → Node 本地合成供数服务”全链路：
1. **本地 HTTP 供数服务（`server/hall-api.mjs`、`server/start.mjs`）**：
   - 使用 Node 内置 `node:http` 与 `node:crypto`，导出 `createHallApiServer({ now, enableDemoScenarios })`，导入不自动监听。
   - 仅绑定 `127.0.0.1`（默认端口 `3100`，支持 `DASH_LOCAL_API_PORT` 合法性校验与端口占用 `EADDRINUSE` 明确报错）。
   - `GET /api/dash/hall-overview?space=demo` 返回 `200`（`Cache-Control: no-store`，`snapshotId: SIM-SNAPSHOT-<UUID>`，固定合成床位数 `40/24/12/4`）。
   - `GET /api/dash/hall-overview?space=real` 返回 `503` `{ kind: 'not-connected', code: 'REAL_SOURCE_NOT_CONNECTED' }`，不含 `snapshot` 或业务数字，且不调用 `demo` 分支。
   - 缺失/非法/重复 `space`、未知参数（如 `tenantId`/`institutionId`/`deviceId`）、未开启 `--demo-scenarios` 时的 `scenario` 参数或 `real` 携带 `scenario` 一律返回 `400 INVALID_REQUEST`；非 GET 返回 `405 METHOD_NOT_ALLOWED`（含 `Allow: GET`）；未知路径返回 `404 NOT_FOUND`。
2. **前端同源 HTTP Provider 与无兜底集成（`src/features/hall-overview/index.ts`、`src/App.vue`）**：
   - 新增导出 `createHttpHallOverviewProvider({ fetchImpl?, scenario? })`，固定请求 `/api/dash/hall-overview`，使用 `URLSearchParams` 构造参数，传递 `signal` 与 `cache: 'no-store'`。
   - 仅当请求 `space === 'real'` 且响应为 `503` + `{ kind: 'not-connected', code: 'REAL_SOURCE_NOT_CONNECTED' }`（无 `snapshot`）时转换为 `{ kind: 'not-connected' }`；其余非 2xx、非 JSON、网络异常或服务关闭均抛错并由 controller 进入 `error` 且清空数值。
   - `src/App.vue` 改用 `createHttpHallOverviewProvider`，移除浏览器端本地合成快照拼装逻辑，服务失败绝不回退前端本地 demo 样本；保留既有纯函数 provider 导出以兼容公共契约。

### 假设与边界声明
- 真实后台 MySQL 接口、表映射与生产鉴权资料当前未知，本包不连接任何云数据库、不硬编码生产地址或凭据。
- 保留前一切片已签收的大厅页面布局、样式与全部 14 项 controller 行为测试。

---

## 2. 验收四项逐项对账（DASH-HALL-FEED-001 ~ 004）

| 验收编号 | SPEC 要求摘要 | 实施与验证结果 | 证据文件 |
| :--- | :--- | :--- | :--- |
| **DASH-HALL-FEED-001** | 启动本地供数与前端，浏览器网络请求命中新 GET 接口；页面展示服务返回的 40/24/12/4 与 60.0%；独立 HTTP 客户端取得相同快照口径；前端正常链路不再本地生成 demo 数字。 | 实际启动 `npm run dev:api`（`127.0.0.1:3100`）与 `npm run dev`（`localhost:5173`）；独立 HTTP 客户端直连与经代理请求均返回 200 及 `40/24/12/4` 快照（`SIM-SNAPSHOT-<uuid>`）；无头 Chrome 捕获真实 `/api/dash/hall-overview?space=demo` 请求，页面渲染 `40,24,12,4` 与 `60.0%`；`App.vue` 已移除全部本地数字构造。 | `http-evidence.json`<br>`browser-verification.json`<br>`hall-feed-1920x1080-demo.png`<br>`hall-feed-1280x720-demo.png` |
| **DASH-HALL-FEED-002** | 从 demo 切 real，后台返回 503 指定标记、前端清除 demo 并显示真实未接入；real 不调用 demo；非法 space、重复参数、未知 tenantId 及非 GET/未知路径得到指定拒绝，无业务数据或副作用。 | 浏览器从 demo 切 real 触发 `GET /api/dash/hall-overview?space=real`，收到 503 `REAL_SOURCE_NOT_CONNECTED`，页面清空卡片并显示“真实数据未接入”；单测 `nowSpy` 证明 real 分支不调用 demo；缺失/非法/重复 `space`、`tenantId`/`institutionId`/`deviceId` 返回 400，POST/PUT/DELETE/PATCH 返回 405（`Allow: GET`），未知路径返回 404，均无 `snapshot`。 | `tests/hall-api-feed.test.ts`<br>`http-evidence.json`<br>`hall-feed-1920x1080-real-not-connected.png`<br>`hall-feed-1280x720-real-not-connected.png` |
| **DASH-HALL-FEED-003** | 供数服务关闭、非 JSON、普通 503/500 均显示 error 且无 demo 兜底；测试模式触发空/过期/坏数据得到正确状态；测试模式未开启或 real 带 scenario 拒绝；客户端参数不能开启模式；公开 provider 测试覆盖 signal 传递及旧 HTTP 迟到不覆盖新来源。 | 停止 `dev:api` 后浏览器在两视口刷新均进入 `error` 且清空全部数字，无 demo 兜底；单测验证非 JSON、普通 503、500 均进入 `error`；`--demo-scenarios` 模式下浏览器触发 `empty`/`expired`/`invalid`/`error` 均展示对应状态；未开启模式或 `real` 带 `scenario` 或 `enableDemoScenarios=true` 查询参数均返回 400；单测验证 `AbortSignal`、`cache: 'no-store'` 及慢请求迟到不覆盖新状态。 | `tests/hall-api-feed.test.ts`<br>`browser-verification.json`<br>`hall-feed-1920x1080-empty.png`<br>`hall-feed-1920x1080-expired.png`<br>`hall-feed-1920x1080-invalid-data.png`<br>`hall-feed-1920x1080-upstream-error.png`<br>`hall-feed-1920x1080-backend-stopped-error.png`<br>`hall-feed-1280x720-backend-stopped-error.png` |
| **DASH-HALL-FEED-004** | 保留前一切片已签收界面与有效回归，lint/test/build/progress 通过；1920×1080 和 1280×720 用浏览器核对正常供数、切 real 和断开后台；提供实际启动命令、HTTP/浏览器原始证据和可恢复输入版本。 | 既有 14 项测试 + 新增 10 项 HTTP 供数测试共 24 项全部通过；`lint`、`test`、`build`、`progress` 退出码均为 0；1920×1080 与 1280×720 均完成正常供数、切 real、断开后台的浏览器断言与截图且无滚动裁切；已保存修改前后源码快照与 `manifest.json`。 | `lint.log` / `test-green.log` / `build.log` / `progress.log`<br>`manifest.json`<br>`snapshot-before/` & `snapshot-after/` |

---

## 3. 改动与新增文件清单

未修改任何 SPEC、ADR、AGENTS、追踪文件或脚本工具；允许范围内的改动如下：

1. `server/hall-api.mjs`（新增）：导出 `createHallApiServer({ now, enableDemoScenarios })` 与 `resolveLocalApiPort(rawPort)`。
2. `server/hall-api.d.mts`（新增）：`server/hall-api.mjs` 的 TypeScript 类型声明。
3. `server/start.mjs`（新增）：显式启动本地 `127.0.0.1` 供数服务，解析 `--demo-scenarios` 参数，校验 `DASH_LOCAL_API_PORT` 并处理端口冲突 `EADDRINUSE`。
4. `src/features/hall-overview/index.ts`（修改）：新增导出 `createHttpHallOverviewProvider` 及类型定义，完整保留既有 `createHallOverviewController`、`createDemoHallOverviewProvider`、`createRealHallOverviewProvider`、`createDefaultHallOverviewProvider`。
5. `src/App.vue`（修改）：切换为使用 `createHttpHallOverviewProvider`，移除浏览器端本地合成数字与场景拼装逻辑，无本地 demo 兜底。
6. `src/node-env.d.ts`（新增）：最小 Node 环境类型声明，确保无需新增外部 npm 依赖即可通过 `vue-tsc --noEmit`。
7. `vite.config.ts`（修改）：导出 `buildLocalApiProxy`，将 `server.proxy` 与 `preview.proxy` 的 `/api/dash` 同步指向 `http://127.0.0.1:${apiPort}`，并固定 Vitest 仅扫描 `tests/**/*.test.ts`。
8. `package.json`（修改）：新增 `"dev:api": "node server/start.mjs"` 脚本，`package-lock.json` 未发生变更。
9. `tsconfig.json` & `eslint.config.js`（修改）：纳入 `server/**/*.d.mts` 类型检查与 `server/**/*.mjs` 的 Node 全局变量规则。
10. `tests/hall-api-feed.test.ts`（新增）：10 项针对 HTTP 服务、provider 集成、参数拒绝、故障无兜底、场景模式、取消竞态与端口校验的公共行为测试。

---

## 4. 红/绿 TDD 日志与回归检查记录

### (1) 首次公共 HTTP 行为失败测试（红灯）
- 在 `tests/hall-api-feed.test.ts` 编写针对 `GET /api/dash/hall-overview?space=demo`（期望 200）与 `space=real`（期望 503 无 snapshot）的真实本地随机端口 HTTP 测试。
- 最小桩服务返回 HTTP 501，执行 `npm test` 产生真实 HTTP 行为断言失败（`AssertionError: expected 501 to be 200`，退出码 `1`）。
- 原始输出保存在：`test-initial-failure.log`。

### (2) 实现转绿与全量测试（绿灯）
- 完成 `server/hall-api.mjs`、`server/start.mjs` 与 `createHttpHallOverviewProvider` 实现并补齐拒绝、故障、场景、竞态及端口测试后，执行 `npm test`：
  - `tests/hall-overview.test.ts`：14 passed（完整保留前包 controller 回归）
  - `tests/hall-api-feed.test.ts`：10 passed（本包新增 HTTP 供数与 provider 集成测试）
  - 合计：**2 test files, 24 passed, 0 failed, 0 skipped, 0 todo**（退出码 `0`，见 `test-green.log`）。

### (3) 工程门禁与进度脚本检查
- `npm run lint`：`vue-tsc --noEmit && eslint .` 退出码 `0`（见 `lint.log`）。
- `npm run build`：`vue-tsc --noEmit && vite build` 退出码 `0`（见 `build.log`）。
- `npm run progress -- --no-open`：退出码 `0`（见 `progress.log`）。

---

## 5. 本地启动方法与多进程验证记录

### 标准双终端启动方式
1. **终端 1（启动本地 HTTP 供数服务，默认监听 `http://127.0.0.1:3100`）**：
   ```bash
   npm run dev:api
   ```
   - 如需开启本地演示测试场景（`standard`/`empty`/`expired`/`invalid`/`error`）：
     ```bash
     npm run dev:api -- --demo-scenarios
     ```
   - 如需调整本地 API 端口（前端 Vite 代理自动同步）：
     ```powershell
     $env:DASH_LOCAL_API_PORT="3200"; npm run dev:api
     ```
2. **终端 2（启动前端 Vite 开发服务，默认 `http://localhost:5173`，代理 `/api/dash` 至本地 API）**：
   ```bash
   npm run dev
   ```

### 本次实际运行进程与证据文件
- `dev-api-normal.log`：`npm run dev:api` 实际启动日志（监听 `http://127.0.0.1:3100 (demoScenarios=false)`）。
- `dev-api-scenarios.log`：`npm run dev:api -- --demo-scenarios` 实际启动日志（监听 `http://127.0.0.1:3100 (demoScenarios=true)`）。
- `vite-dev.log`：`npm run dev -- --port 5173 --strictPort` 实际启动日志（监听 `http://localhost:5173/`）。
- `http-evidence.json`：12 项独立 HTTP 请求与原始响应头/响应体记录。
- `browser-verification.json` & `browser-verification.log`：15 项浏览器与网络断言、浏览器捕获的 `/api/dash/hall-overview` 网络请求列表、各阶段进程退出记录。
- `manifest.json`、`snapshot-before/`、`snapshot-after/`：`inputs.json` 全量哈希核验及修改前后代码/配置可恢复快照。

---

## 6. 遗留事项与边界说明

1. **真实 MySQL 数据源未接入**：本切片 `space=real` 按冻结 SPEC 由本地服务返回 `503 REAL_SOURCE_NOT_CONNECTED`，前端清除演示数据并显示“真实数据未接入”。真实后台宿主、MySQL 表/视图投影及生产鉴权仍待后续资料到位后由架构方冻结新适配器（对应 OPEN-02/03/04/05/07）。
2. **核心设备维度、切换密码与护士台未涉及**：按任务包停止条件，本包不涉及核心设备维度、机构专用切换密码（OPEN-12/13）及护士工作台。
3. **独立审计交接**：本报告及同目录证据已固定，执行者不自签独立验收，请用户按需选择独立审计模型与工具进行复核。
