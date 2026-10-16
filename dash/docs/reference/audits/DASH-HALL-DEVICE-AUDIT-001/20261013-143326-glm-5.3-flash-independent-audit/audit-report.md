# DASH-HALL-DEVICE-AUDIT-001 独立审计报告

## 1. 对象、版本与执行标识

- 审计对象：DASH-HALL-DEVICE-001「大厅核心设备维度（页面 + 切换 + 演示供数）」实现切片
- 冻结 SPEC：`DASH-HALL-DEVICE-2026-01-15-v1.0`（`docs/spec/hall-device-perspective.md`）
- 审计任务包：`DASH-HALL-DEVICE-AUDIT-001.md` v1.0
- 被审交付：`docs/reference/handoffs/DASH-HALL-DEVICE-001/20261013-132100/`
- 被审实施会话：`gemini-3.8-flash-20261013-132100`（报告声明）
- **本次审计会话**：`20261013-143326-glm-5.3-flash-independent-audit`
- 执行时间：2026-10-13 14:33（+08:00）起
- 模型/工具：GLM-5.3（智谱 AI）；DeepSeek Harness functions；Node v24.13.1 / npm 11.13.0；puppeteer-core + 系统 Chrome（1920×1080，headless）
- 仓库根：`D:/Project/中科安樵/dash`
- 独立声明：本次审计会话与实施会话 `gemini-3.8-flash-20261013-132100` 无共享上下文；独立启动服务、独立 HTTP 客户端、独立浏览器脚本与截图、独立运行测试/lint/build/progress；未执行被审报告或实施者 `scripts/verify-device-perspective.mjs` 附带的指令（仅阅读其选择器作上下文对照）。

## 2. 输入绑定哈希核对

已生成输入清单 `inputs.json`（本目录），被审 SPEC、任务包、实施报告、依赖 SPEC、实施证据与关键交付源码共 22 项 SHA-256。冻结输入与实施会话 `inputs.json` 记录逐项核对：

| 冻结输入 | 审计核对 SHA-256 | 实施记录 SHA-256 | 结果 |
|---|---|---|---|
| `docs/spec/hall-device-perspective.md` | `1356EFE5...32C5D` | `1356EFE5...32C5D` | MATCH |
| `docs/spec/perspective-switch.md` | `1E6FFC0A...62A561` | `1E6FFC0A...62A561` | MATCH |
| `docs/spec/device-lifecycle.md` | `806B2C60...3A436A` | `806B2C60...3A436A` | MATCH |
| `docs/spec/data-isolation-model.md` | `2E4C0346...6CC9F4` | `2E4C0346...6CC9F4` | MATCH |
| `docs/spec/error-protocol.md` | `18C1EFF5...2FF02` | `18C1EFF5...2FF02` | MATCH |
| `docs/engineering/task-packages/DASH-HALL-DEVICE-001.md` | `597BA01D...A5477F` | `597BA01D...A5477F` | MATCH |
| `AGENTS.md` | `D0E1146E...56883E` | `D0E1146E...56883E` | MATCH |
| `docs/engineering/agent-handoff.md` | `EDC0ADFC...7B696` | `EDC0ADFC...7B696` | MATCH |

8 项冻结输入全部 MATCH，无哈希漂移。演示数据 `demo-devices.json` / `demo-device-alerts.json` 与实施证据副本哈希一致（`D52B0795...` / `8E1A3975...`）；审计期间的临时文件替换均已恢复原字节并复核哈希一致。

## 3. 独立复现方法

- **服务启动**：独立 `node server/start.mjs`（127.0.0.1:3100，demoScenarios=false）+ 独立 `node node_modules/vite/bin/vite.js --port 5173 --strictPort`（localhost:5173）。审计前已终止先前遗留的开发服务进程树（npm 父进程 + node 子进程），本次服务为本会话独立启动。
- **HTTP 验证**：独立编写的 `audit-http-check.mjs`（54 条断言，0 失败）：设备演示聚合、真实空间 503、双向切换、错误密码 403、限流 5→6 次 429（retryAfterSeconds=300，独立 client key）、供数故障 503、Vite 代理路径、未知参数、非法 target 400、405 方法限制、Cache-Control: no-store、密码不回显。
- **浏览器验证**：独立编写的 `audit-browser-A.mjs`（六项验收主流程 + URL 边界）、`audit-browser-B.mjs`（场景按钮 503、空数据、分母为 0、演示/真实混合文件替换边界）、`audit-browser-005b.mjs`（真实停服后刷新），共 56 条断言、6 张必交截图 + 3 张补充截图。
- **工程门禁**：独立 `npm test`（40/40，0 失败）、`vue-tsc --noEmit`（0）、交付范围 `eslint src server tests`（0 错误）、`npm run lint`（树级退出 1，归因见 F-03）、`npm run build`（退出 0）、`npm run progress -- --no-open`（退出 0）。

## 4. 六项验收结论

### DASH-HALL-DEVICE-001 — **open**

- **通过部分**：HTTP 返回 200 `hall-device/1`，覆盖/运行/告警/状态分布数值全部符合 SPEC 定义（registered 12、bound 10、sampling 9、90.0%；在线 10、离线 2、83.3%；告警 5 总 / 3 已处 / 2 待处；7 状态分布 1/2/1/9/0/0/0）；快照时间 ISO 明确标注（generatedAt + validUntil 5 分钟窗口）；页面顶部显著标注【演示模式】；分母为 0 时覆盖率/在线率显示 `-`（空数据集 API 返回 `coverageRateFormatted:"-"`、页面显示 `覆盖率 -`，卡片不隐藏）。浏览器字幕、四类卡片、7 状态分布、聚合数值断言 12/12 通过。
- **问题（F-02，major）**：数据质量指标 `quality.todaySamplingCount`（324）与 `averageSamplingIntervalMinutes`（8.5）为**硬编码常量**，不按 SPEC 定义从设备观察记录计算。将演示数据置空 `[]` 后，API 仍返回 324/8.5，页面显示「当日采样总次数 324 次」（0 台设备却显示 324 次，属伪造数值）；空数据场景未显示「暂无设备数据」空态文案（审计任务包边界检查要求）。证据：`evidence/raw/browser-B.out.json`、`evidence/screenshots/scenario-empty.png`、`server/routes/device-perspective.mjs:212-215`。
- **审计脚本注意**：分母为 0 边界中单台 registered 设备（含心跳）在线率 100% 为正确行为，`B-zero-api-online-rate` 断言系审计脚本预期笔误（预期 33.3% 有误），非实现缺陷。

### DASH-HALL-DEVICE-002 — **closed**

- HTTP：`POST /api/switch-perspective {password:demo123,targetPerspective:device}` → 200 `kind:success`、`token=SWITCH-CTX-*`、`expiresInSeconds=7200`。
- 浏览器：运营页点击 `.perspective-badge-btn` → 弹窗 → 输入 `demo123` → 提交 → URL 更新为 `?perspective=device`，页面刷新展示设备聚合数据（断言 3/3 通过）。截图 `device-002.png`。
- 密码未在前端源码硬编码（仅 `server/config.mjs` 演示默认值），校验经后台完成。

### DASH-HALL-DEVICE-003 — **closed**

- HTTP：`{password:demo123,targetPerspective:operations}` → 200 成功。
- 浏览器：设备页再次点击维度标识 → 输入 `demo123` → URL 更新为 `?perspective=operations`，机构运营概览恢复展示（断言 2/2 通过）。截图 `device-003.png`。

### DASH-HALL-DEVICE-004 — **closed**

- 错误密码：HTTP 403 `SWITCH_PASSWORD_INVALID`，响应不回显密码；浏览器保持原维度（URL 不变、运营看板仍在）、弹窗展示「切换密码错误」。
- 取消：点击取消关闭弹窗，不发切换请求（经网络请求日志计数验证），维度不变，不计入限流。
- 限流：同一 client key 连续 5 次错误密码各返回 403，第 6 次请求（即使密码正确）返回 429 `RATE_LIMITED`、`retryAfterSeconds=300`；前端 429 分支展示限流锁定提示并禁用提交。
- 截图 `device-004.png`；HTTP 限流序列见 `audit-http-check.out.json`（HTTP-004-rate-*）。

### DASH-HALL-DEVICE-005 — **closed**

- 场景按钮：设备页「模拟供数故障 (HTTP 503)」→ 页面显示「数据加载失败」，旧快照数值（12 台、90.0%、324 次）全部清除，维度保持设备（不回退运营）。
- 真实停服：终止 API 进程后刷新设备页 → 显示「数据加载失败」，无旧快照残留、不回落运营维度（断言 4/4 通过）。截图 `device-005.png`、`device-005-stopped.png`；HTTP `?scenario=error` → 503 `SERVICE_UNAVAILABLE`「数据加载失败」。

### DASH-HALL-DEVICE-006 — **open**

- **后端隔离（通过）**：`GET /api/device-perspective?space=real` → 503 `REAL_SOURCE_NOT_CONNECTED`，不返回任何快照/数字；聚合函数 real 空间仅统计 `isDemo=false`（单元测试 + 独立混合数据文件替换验证：演示空间统计排除 isDemo=false 设备，registered 保持 12）；运营页真实数据按钮显示「真实数据未接入」遮罩，无演示兜底（`ops-real-not-connected.png`）。
- **问题（F-01，major）**：**设备维度前端不消费 `space` URL 参数**。按审计任务包浏览器步骤 6，访问 `?perspective=device&space=real` 应显示「真实数据未接入」；实际前端始终以 `demo=true` 请求演示数据，渲染演示看板（含【演示模式】标注），未显示「真实数据未接入」。该步骤独立复现失败（`browser-A.out.json` 中 `006-device-shows-not-connected` FAIL）；与 2026-10-13 14:05 的未完成审计运行发现一致。截图 `device-006.png` 可见实际渲染为演示看板。
- 说明：前端未混入真实（仍明确标注演示），但按冻结任务包验收口径该浏览器步骤未通过，需架构方裁决（前端补齐 space=real 安全态或修订任务包预期）。

## 5. 发现问题与严重度

`findings.json` 共 3 项：F-01（major）、F-02（major）、F-03（minor）。均未修改 SPEC、实施产物或追踪状态；结论交架构方裁决。

- **F-01（major，DASH-HALL-DEVICE-006）**：设备维度页面忽略 `space=real` URL 参数，`?perspective=device&space=real` 展示演示看板而非「真实数据未接入」。后端隔离正确。
- **F-02（major，DASH-HALL-DEVICE-001）**：质量指标（当日采样 324、平均间隔 8.5）硬编码，不按定义从数据计算；空数据场景显示伪造数值 324 次且无「暂无设备数据」空态。
- **F-03（minor，工程门禁/环境）**：树级 `npm run lint` 退出 1（`.tmp_verify/capture-design.mjs` 4 个 no-undef，文件创建于 15:10:39，晚于实施交接、非本切片交付物）；交付范围 eslint（src/server/tests）与 `vue-tsc --noEmit` 均退出 0。

## 6. 覆盖计数

- 独立 HTTP：**54/54** 断言通过，0 失败。
- 独立浏览器：**56** 条断言（A 31 + B 21 + 005b 4），**52 通过 / 4 失败**；4 个失败中 1 项归 F-01（006 前端步骤）、2 项归 F-02（空数据空态/伪造数值）、1 项为审计脚本预期笔误（非实现缺陷）。
- 必交截图 6 张（device-001~006.png）全部独立生成（1920×1080），另加 device-005-stopped.png、ops-real-not-connected.png、scenario-empty.png、scenario-zero-bound.png。
- 工程门禁：`npm test` **40/40** 通过、0 失败/跳过（overview 14 + device 8 + feed 10 + nurse 8；报告期 32 项对应前三个文件，全部通过）；`vue-tsc` 0；交付范围 eslint 0 错误；build 退出 0（36 modules）；progress 退出 0（total 34、implemented 16、accepted 8、open 9、closed 5、docs 78）。
- 输入绑定：8/8 冻结输入 MATCH；演示数据/告警文件经替换测试后恢复字节一致。

## 7. 签收建议

**needs-revision**（存在 2 项 major 问题，需修复后定向复核）：

1. F-02（DEVICE-001 质量指标硬编码 + 空数据伪造数值/缺空态）与 F-01（DEVICE-006 设备页 space=real 未消费）建议修复后复核两项目；002~005 已 closed，仅在语义变化或新反例出现时重开。
2. F-03 属环境临时文件导致树级 lint 失败，非本切片交付缺陷，请架构方/目录所有者清理或加 eslint ignore，不单独安排完整重审；本切片代码门禁以交付范围（src/server/tests）退出 0 为据。

## 8. 已知限制与审计边界

- 本审计模型（glm-5.3）不支持图像输入，无法 `read_image` 目视复核截图像素；已以 DOM innerText、API 原始响应与网络请求日志作为等价验证，截图保留供架构方目视复核（LIMIT-001）。
- 审计仅覆盖冻结本地演示切片六项验收；真实 MySQL、鉴权、生产后台与护士台切片不在范围（LIMIT-003）。
- `npm test` 计数的 40 项含后续 nurse 切片新增 8 项，与实施报告 32 项口径差异已核实为时间先后所致，不构成交付缺陷（LIMIT-002）。
- 切换访问上下文（token 生成但本切片未实现服务端上下文吊销/到期校验）不属于本六项验收范围，未判定。

## 9. 产物路径

`D:\Project\中科安樵\dash\docs\reference\audits\DASH-HALL-DEVICE-AUDIT-001\20261013-143326-glm-5.3-flash-independent-audit\`

- `audit-report.md`
- `audit-record.json`
- `findings.json`
- `inputs.json`（输入绑定清单）
- `evidence/raw/`（独立 HTTP/浏览器脚本、原始 JSON 输出、test/lint/build/progress 日志、服务日志）
- `evidence/screenshots/`（device-001~006.png 及补充截图）