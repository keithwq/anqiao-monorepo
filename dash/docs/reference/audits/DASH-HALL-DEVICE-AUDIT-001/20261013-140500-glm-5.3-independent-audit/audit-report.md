# DASH-HALL-DEVICE-AUDIT-001 独立审计报告

## 1. 对象、版本与执行标识

- 审计对象：DASH-HALL-DEVICE-001「大厅核心设备维度 + 维度切换组件」实现切片（六项验收 DASH-HALL-DEVICE-001~006）
- 冻结 SPEC：`DASH-HALL-DEVICE-2026-01-15-v1.0`（`docs/spec/hall-device-perspective.md`）
- 审计任务包：`DASH-HALL-DEVICE-AUDIT-001` v1.0
- 被审交付：`docs/reference/handoffs/DASH-HALL-DEVICE-001/20261013-132100/`
- 被审实施会话：`gemini-3.8-flash-20261013-132100`（任务包冻结输入所列标识）
- 本次审计会话：`20261013-140500-glm-5.3-independent-audit`（与实施会话**不同**，独立会话、无共享上下文）
- 执行时间：2026-10-13 14:05（+08:00）起
- 模型/工具：glm-5.3（DeepSeek Harness functions tools）；Node v24.13.1 / npm 11.13.0；puppeteer-core + 系统 Chrome（1920×1080 视口）
- 仓库根：`D:/Project/中科安樵/dash`

## 2. 输入绑定核对结果

按审计包要求核对冻结输入 SHA-256。被审报告自身记录在 `inputs.json`，审计独立重新计算当前文件哈希：

| 冻结输入 | 实施 inputs.json 记录哈希 | 审计独立计算哈希 | 结果 |
|---------|--------------------------|-----------------|------|
| `AGENTS.md` | `D0E1146E...883E` | `D0E1146E...883E` | MATCH |
| `docs/engineering/agent-handoff.md` | `EDC0ADFC...B696` | `EDC0ADFC...B696` | MATCH |
| `docs/spec/hall-device-perspective.md` | `1356EFE5...32C5D` | `1356EFE5...32C5D` | MATCH |
| `docs/spec/perspective-switch.md` | `1E6FFC0A...2A561` | `1E6FFC0A...2A561` | MATCH |
| `docs/spec/device-lifecycle.md` | `806B2C60...3436A` | `806B2C60...3436A` | MATCH |
| `docs/spec/data-isolation-model.md` | `2E4C0346...CC9F4` | `2E4C0346...CC9F4` | MATCH |
| `docs/spec/error-protocol.md` | `18C1EFF5...2FF02` | `18C1EFF5...2FF02` | MATCH |
| `docs/engineering/task-packages/DASH-HALL-DEVICE-001.md` | `597BA01D...A5477F` | `597BA01D...A5477F` | MATCH |
| 被审实施报告 `report.md` | （被审记录） | `6B16CFC2...5527A` | 读取时一致 |

- 全部冻结输入哈希**一致（MATCH）**，无哈希漂移。
- 审计会话标识 `20261013-140500-glm-5.3-independent-audit` 与实施会话 `gemini-3.8-flash-20261013-132100` **明确不同**。
- 限制（LIMIT/F-04）：审计包引用的 `docs/engineering/task-packages/DASH-HALL-DEVICE-AUDIT-001.inputs.json` 清单文件在仓库中**不存在**（task-packages 目录仅有 `DASH-HALL-FEED-AUDIT-001.inputs.json` 等）。审计以实施包 `inputs.json` + 审计现场独立计算哈希作为输入绑定证据，未虚构该清单。

## 3. 方法与独立证据

独立启动 `npm run dev:api`（127.0.0.1:3100）与 `npm run dev`（localhost:5173），使用独立 Node HTTP 客户端（仅依赖内置 fetch，未复用实施脚本/测试代码）；使用 puppeteer-core 连接系统 Chrome，1920×1080 视口独立截图；随后停止 API 复验 error；再重启 API 做限流/取消与隔离反例。所有原始脚本、stdout/stderr、JSON、截图均在 `evidence/raw/` 与 `evidence/screenshots/`。

**审计工具限制**：本审计模型（glm-5.3）不支持图像输入，无法用 read_image 目视检查截图。截图文件均已真实生成且非空（见 evidence/screenshots 文件清单），页面内容正确性由浏览器 DOM 文本断言独立验证（断言覆盖标题、演示标注、快照时间、四类指标数值、7 状态、URL 参数变化、错误提示）。该限制如实记录（LIMIT-001）。

## 4. 六项验收结论

### DASH-HALL-DEVICE-001 — **open**（发现 F-03）

- HTTP 独立客户端：`GET /api/device-perspective?space=demo` 返回 200、`kind=snapshot`、`schemaVersion=hall-device/1`、`space=demo`、`isDemo=true`，覆盖 12/10/9、覆盖率 90.0%，运行 10/2、在线率 83.3%，告警 5/3/2，7 状态分布 1/2/1/9/0/0/0，快照时间与有效时间明确且 validUntil≥generatedAt，`Cache-Control: no-store`。
- 浏览器（1920×1080）：`?perspective=device` 渲染四类聚合指标（覆盖/运行/质量/告警）、7 状态分布、`【演示模式】`标注、快照时间，数值正确。
- **F-03（major）**：`quality.todaySamplingCount=324` 与 `averageSamplingIntervalMinutes=8.5` 为后端**硬编码常量**，非按 SPEC 定义（"状态=sampling 设备今日观察记录总数/平均观察间隔"）从演示数据计算；将演示台账替换为空数组后，页面仍显示 324 次/8.5 分钟陈旧值（`scenario-empty.png`，断言 `B-empty-no-stale-324` FAIL），且空数据下无"暂无设备数据"文案（审计包边界预期）。违反"空数据不显示陈旧值"与"指标按定义正确展示"。

### DASH-HALL-DEVICE-002 — **closed**

- HTTP：`POST /api/switch-perspective {password:demo123,targetPerspective:device}` → 200、`kind=success`、token（`SWITCH-CTX-` 前缀）、`expiresInSeconds=7200`。
- 浏览器：运营页点击维度标识 → 输入 `demo123` → 提交 → URL 更新为 `?perspective=device`，设备维度聚合数据展示（断言 002-url-device / 002-device-shown PASS）。截图 `device-002.png`。

### DASH-HALL-DEVICE-003 — **closed**

- HTTP：`POST /api/switch-perspective {password:demo123,targetPerspective:operations}` → 200 success。
- 浏览器：设备页再次点击标识 → `demo123` → 提交 → URL 更新为 `?perspective=operations`，运营概览展示（断言 003-url-ops / 003-ops-shown PASS）。截图 `device-003.png`。

### DASH-HALL-DEVICE-004 — **closed**

- HTTP：错误密码 1~5 次均返回 403 `SWITCH_PASSWORD_INVALID`，响应体不含密码原文；第 6 次（即使密码正确）返回 429 `RATE_LIMITED`，`retryAfterSeconds=300`；冷却期内持续 429。
- 浏览器：错误密码后弹窗显示"切换密码错误"，URL 保持 `?perspective=operations`，运营维度不变；点击"取消"后弹窗关闭、维度不变（断言 004-* PASS）。截图 `device-004.png`。
- 取消不计入限流：独立脚本用独立 clientKey 验证"4 次错误 + 取消 + 第 5 次错误仍 403、第 6 次 429"与"2 次错误 + 2 次取消 + 3 次错误 → 第 6 次 429"（`audit-rate-limit.mjs` 4/4 PASS），取消（不调接口）不消耗计数。

### DASH-HALL-DEVICE-005 — **closed**

- HTTP：`GET /api/device-perspective?space=demo&scenario=error` → 503 `SERVICE_UNAVAILABLE`，非 snapshot。
- 浏览器：点击"模拟供数故障"按钮 → 显示"数据加载失败"，无旧快照数值，维度保持设备（断言 005a-* PASS）。截图 `device-005.png`。
- 真实停服：停止 `npm run dev:api` 后访问 `?perspective=device` → 显示"数据加载失败"，无 90.0%/12 台/324 陈旧值，维度不回退运营；运营页亦进入错误态（`audit-browser3.mjs` 4/4 PASS）。截图 `device-005-backend-stopped.png`、`ops-backend-stopped.png`。

### DASH-HALL-DEVICE-006 — **open**（发现 F-02）

- **后台统计隔离正确（closed 部分）**：HTTP `GET /api/device-perspective?space=real` → 503 `REAL_SOURCE_NOT_CONNECTED`（kind=not-connected，无 snapshot/数字）。隔离反例（`audit-isolation.mjs` 8/8 PASS）：向演示台账临时注入 3 台 `isDemo=false` sampling 设备后，`space=demo` 聚合仍为 12/10/9（真实设备未混入演示汇总）；独立调用 `aggregateDeviceMetrics(space='real')` 于混合数据集，真实汇总仅含 3 台真实设备，演示设备完全不进入（planned/registered 为 0）；空数据聚合分母 0 显示 `-`。浏览器运营页切换"真实数据" → 显示"真实数据未接入"（断言 006-ops-real-not-connected PASS）。截图 `ops-real-not-connected.png`。
- **F-02（major）**：设备维度前端**忽略 URL `space=real` 参数**。审计包步骤 6 要求访问 `?perspective=device&space=real` 显示"真实数据未接入"，实际前端请求仍为 `/api/device-perspective?demo=true`（见 `browser.out.json` requests），页面显示 `【演示模式】` 设备数据而非"真实数据未接入"（断言 006-real-not-connected-shown FAIL，006-demo-visible-instead PASS）。截图 `device-006.png`。

## 5. 反例与边界检查汇总

| 边界项 | 独立结果 | 证据 |
|--------|---------|------|
| 分母为 0（无绑定/无注册设备） | 覆盖率/在线率显示 `-`，卡片不隐藏 | audit-isolation.mjs ISO-empty-* |
| 限流（5 次错误→第 6 次 429，冷却 300s） | PASS（403×5 → 429，retryAfter=300） | audit-http-check.mjs / audit-rate-limit.mjs |
| 取消不计入限流 | PASS（取消不调接口，计数不受影响） | audit-rate-limit.mjs |
| 空数据（台账=[]） | 不崩溃，0 台/覆盖率 `-`；但质量卡片显示陈旧 324/8.5（F-03） | audit-browser2.mjs B-empty-* |
| 演示/真实混合 | 演示汇总不含真实设备；真实汇总不含演示设备（PASS） | audit-isolation.mjs |
| URL 参数污染 `?perspective=device&foo=bar` | 忽略未知参数，设备维度正常 | audit-browser.mjs B-URL-ignore-foo |
| 非法 perspective `?perspective=xxx` | 回退默认运营维度 | audit-browser.mjs B-URL-invalid-perspective |
| 非法 space 参数（API） | **F-01（major）**：`space=other` 返回 200 演示快照而非 400；与 error-protocol（未知参数 400）及 hall-overview 路由行为不一致 | audit-http-check.mjs B1 |
| 直接访问设备维度（不输密码） | 无需密码即可 `?perspective=device` 查看设备数据（演示数据）；DASH-SWITCH-004 相关，超本切片六项验收范围，交架构方（F-05 记录） | browser.out.json |

## 6. 覆盖计数

- 独立 HTTP：43 条断言（42 PASS / 1 FAIL = F-01），原始响应 `audit-http-check.out.json`。
- 独立浏览器：24 + 7 + 4 = 35 条断言（33 PASS / 2 FAIL = F-02、F-03），`browser.out.json`、`browser2.out.json`、`browser3.out.json`。
- 独立隔离反例：8/8 PASS；独立限流/取消反例：4/4 PASS。
- 工程门禁（独立运行）：`npm test` 40/40 通过（4 个文件，0 失败）、`npm run lint` 退出 0（vue-tsc --noEmit && eslint .）、`npm run build` 退出 0（36 modules）、`npm run progress` 退出 0。
- 截图：10 张独立生成且非空（device-001~006、ops-real-not-connected、ops-backend-stopped、scenario-empty、device-005-backend-stopped）。

## 7. 发现问题（findings）

| ID | 严重度 | 关联验收 | 摘要 |
|----|-------|---------|------|
| F-01 | major | 006/边界 | `/api/device-perspective` 不校验 `space` 参数：`space=other` 静默返回 200 演示快照，违反 error-protocol（未知参数 400）且与 hall-overview 路由不一致 |
| F-02 | major | 006 | 设备维度前端忽略 URL `space=real`，仍请求 `demo=true` 并显示演示数据，未显示"真实数据未接入"（审计包步骤 6 失败；运营页有该处理，设备页缺失） |
| F-03 | major | 001/边界 | `quality.todaySamplingCount=324`、`averageSamplingIntervalMinutes=8.5` 硬编码，非按定义计算；空台账时仍显示陈旧值，无"暂无设备数据"文案 |
| F-04 | minor | 前置检查 | 审计包引用的 `DASH-HALL-DEVICE-AUDIT-001.inputs.json` 清单不存在，以实施 inputs.json + 现场哈希核对代替 |
| F-05 | info | 002/003 边界 | 切换上下文（token）签发后未用于设备数据接口鉴权；直接访问 `?perspective=device` 无需密码即可查看（DASH-SWITCH-004 属依赖 SPEC 编号验收，本切片六项验收未含，交架构方裁决） |

`severity` 定义：blocking=阻断验收必须修复；major=重要问题影响功能；minor=轻微不影响核心验收；info=记录/说明。

## 8. 已知限制与审计边界

- **图像目视限制**（LIMIT-001）：审计模型不支持图像输入，截图未用 read_image 目视；以 DOM 断言 + 截图文件真实性替代，如实说明。
- 测试计数差异（LIMIT-002）：独立 `npm test` 为 40 项（4 文件），含并行护士台会话新增的 `tests/nurse-station.test.ts`（8 项）；被审报告记录 32 项（3 文件）。本审计范围不评估 nurse-station，仅记录工作树并发变化。
- 仅验证本切片六项验收及审计包所列边界；真实 MySQL 接入、密码管理后台、DASH-SWITCH-002~011 其余编号验收不在本审计范围（perspective-switch.md 冻结说明"实施包派发后方可执行"）。
- 演示数据覆盖 13 台（registered 2 台）与 SPEC 演示数据示例分布（12 台、registered 1）略有出入，不违反"至少 12 台"；实施报告已说明，架构方核对已接受。
- 未修改任何 SPEC、实施产物、追踪文件；工作树既有未跟踪/修改内容未触碰；审计临时替换的 `demo-devices.json` 已恢复原状（13 台，备份残留已清除）。

## 9. 签收建议

**needs-revision**（存在 3 个 major 发现 F-01/F-02/F-03）：

- DASH-HALL-DEVICE-001：open（F-03）
- DASH-HALL-DEVICE-002：closed
- DASH-HALL-DEVICE-003：closed
- DASH-HALL-DEVICE-004：closed
- DASH-HALL-DEVICE-005：closed
- DASH-HALL-DEVICE-006：open（F-02，后台隔离正确但前端 space=real 展示缺失）

架构方应裁决：F-01（space 参数校验）与 F-03（质量指标硬编码/空数据陈旧值）是否要求修订后再签收；F-02 需在设备维度页面补充 space=real → "真实数据未接入"处理，或由架构方明确该路径不在本切片范围。F-04/F-05 作为记录项交架构方处置。审计结论不代表真实接入或生产就绪。

## 10. 产物绝对路径

`D:\Project\中科安樵\dash\docs\reference\audits\DASH-HALL-DEVICE-AUDIT-001\20261013-140500-glm-5.3-independent-audit\`

- `audit-report.md`
- `audit-record.json`
- `findings.json`
- `audit-evidence.json`
- `evidence/raw/`（脚本、日志、HTTP/浏览器/隔离/限流 JSON、dev-api/vite 日志）
- `evidence/screenshots/`（10 张独立截图）
