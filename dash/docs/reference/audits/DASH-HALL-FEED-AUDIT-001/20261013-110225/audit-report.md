# DASH-HALL-FEED-AUDIT-001 独立审计报告

## 1. 对象、版本与执行标识

- 审计对象：DASH-HALL-FEED-001「大厅运营概览 HTTP 供数」实现切片
- 冻结 SPEC：`DASH-HALL-FEED-2026-10-13-v1.0`（`docs/spec/hall-api-feed.md`）
- 审计任务包：`DASH-HALL-FEED-AUDIT-001` v1.0
- 被审交付：`docs/reference/handoffs/DASH-HALL-FEED-001/20261013-085600/`
- 被审实施会话：交付报告仅标明 `Antigravity 的 Gemini 3.8 Flash (High)`，未提供显式 session ID；未虚构 ID，详见 `findings.json` LIMIT-001。
- 本次审计会话：`20261013-110225-kimi-k3-independent-subagent`
- 执行时间：2026-10-13 11:02（+08:00）起
- 模型/工具：kimi-k3；DeepSeek Harness functions；Node v24.13.1/npm 11.13.0；puppeteer-core + 系统 Chrome
- 仓库根：`D:/Project/中科安樵/dash`
- 输入绑定：`DASH-HALL-FEED-AUDIT-001.inputs.json` 的 17 个被审文件 SHA-256 全部与当前文件匹配。工作树存在其它既有项目改动；未修改其内容及任何源码/SPEC/追踪文件。

## 2. 方法与独立证据

独立启动 `npm run dev:api`（127.0.0.1:3100）与 `npm run dev -- --port 5173 --strictPort`，运行独立 Node HTTP 客户端；使用 puppeteer-core 连接系统 Chrome 在 1920×1080、1280×720 验证实际网络与 DOM 状态；停止 API 后复验 error；再以 `npm run dev:api -- --demo-scenarios` 验证四种演示场景。所有原始脚本、stdout/stderr、JSON、截图均在本目录 `raw/`。

截图已实际用 `read_image` 目视检查（非伪造）：正常演示显示 40/24/12/4、60.0%；真实未接入显示清空卡片；其余状态截图已生成并纳入证据。

## 3. 四项结论

### DASH-HALL-FEED-001 — **closed**

- HTTP 独立客户端：直接与 Vite 代理各返回 200、`kind=snapshot`、`schemaVersion=hall-ops/1`、`space=demo`、`institutionLabel=示例养老机构`、床位 40/24/12/4，守恒成立，`snapshotId` 为 `SIM-SNAPSHOT-` + UUID，时间带时区且 validUntil≥generatedAt，`Cache-Control: no-store`。
- 浏览器实际请求：`GET http://localhost:5173/api/dash/hall-overview?space=demo`，DOM 渲染四数与 60.0%，两视口无溢出。
- 证据：`raw/audit-http-check.out.json`（27 HTTP assertions, 0 failures）、`raw/browser-phase1.out.json`、`raw/screenshot-1920-demo.png`、`raw/screenshot-1280-demo.png`。

### DASH-HALL-FEED-002 — **closed**

- real 直接/代理均为 503 `{kind:not-connected, code:REAL_SOURCE_NOT_CONNECTED}`，无 snapshot/床位数字；demo→real 浏览器清空数字并显示“真实数据未接入”。
- 缺失/空/非法/重复 space、未知 tenantId/institutionId/deviceId、非 GET（POST/PUT/DELETE/PATCH）及未知路径均按要求拒绝；405 带 `Allow: GET`；演示/真实分支隔离。
- 证据：`raw/audit-http-check.out.json`、`raw/browser-phase1.out.json`、`raw/screenshot-1920-real-not-connected.png`、`raw/screenshot-1280-real-not-connected.png`。

### DASH-HALL-FEED-003 — **closed**

- API 停止后浏览器两视口均进入 error，数字清空，无 demo 兜底；网络事件为代理 502。
- `--demo-scenarios` 下 empty/expired/invalid/error 分别得到 0/0/0/0 空态、过期快照、invalid-data、500/error；real+scenario 与未开启 scenario 均在 HTTP 检查中返回 400；客户端参数不能开启服务端模式。
- `npm test` 的 10 项 feed 测试含非 JSON/普通 503/500、AbortSignal、cache=no-store、竞态迟到覆盖保护，全部通过。
- 证据：`raw/browser-phase2-stopped.out.json`、`raw/browser-phase3-scenarios.out.json`、`raw/audit-http-check.out.json`、`raw/test.log`。

### DASH-HALL-FEED-004 — **closed**

- `npm run lint` 退出 0；`npm test` 退出 0（2 files, 24 passed, 0 failed；14+10）；`npm run build` 退出 0；`npm run progress -- --no-open` 退出 0。
- 两视口正常供数、real、断后台均完成浏览器断言；截图实际生成并目视检查。进度脚本真实计数：total 28、implemented 10、accepted 0、production 0、open 9、closed 4、docs 46。
- 证据：`raw/lint.log`、`raw/test.log`、`raw/build.log`、`raw/progress.log`、`raw/browser-phase1.out.json`、`raw/browser-phase2-stopped.out.json`及截图。

## 4. 反例与边界检查

- 绑定隔离：源码服务启动明确 `server.listen(port, '127.0.0.1')`；未发现 `0.0.0.0` 监听。
- 源码搜索：未发现生产 URL、MySQL 驱动/连接、云凭据、密钥；出现的 MySQL 仅为 UI 边界说明文字，不是连接实现。
- real 不调用 demo：独立 real 请求未触发 `now` 合成时钟；响应无 snapshot/数字。
- 非 503 不当作 not-connected：provider 仅接受 real + 503 + 指定 kind/code 且无 snapshot；普通 503、500、非 JSON、网络失败均进入 error。
- 客户端不能开启 `--demo-scenarios`：`enableDemoScenarios=true` 查询参数及未开启 scenario 均 400；real+scenario 400。
- 真实后台/生产授权/MySQL 未验证，且本切片 SPEC 明确不在范围；本报告不将本地 closed 解读为真实接入或 production-ready。

## 5. 覆盖计数与限制

- 独立 HTTP：27 条断言，0 failures。
- 独立浏览器：5 条正常/切源/视口断言 + 2 条停服断言 + 4 条场景断言 = 11 条，0 failures；实际网络事件覆盖 demo、real、停服 502、四场景。
- 工程门禁：lint/test/build/progress 4/4 退出 0；测试 24/24 passed，0 failed/skipped/todo。
- 证据限制：实施报告无显式 implementation session ID；生产后台、真实 MySQL、鉴权和设备数据未访问，保持未验证。

## 6. 签收建议

就冻结的本地 HTTP 供数切片范围，四项均建议 **closed，可签收本地切片交付**。签收不应升级为真实接入、生产就绪或 MySQL/授权验收；这些仍需后续真实适配器任务及生产证据。架构方应依据本报告和 `audit-record.json` 决定追踪状态。

## 7. 产物绝对路径

`D:\Project\中科安樵\dash\docs\reference\audits\DASH-HALL-FEED-AUDIT-001\20261013-110225\`

- `audit-report.md`
- `audit-record.json`
- `findings.json`
- `audit-evidence.json`
- `raw/`（脚本、日志、HTTP/浏览器 JSON、截图）
