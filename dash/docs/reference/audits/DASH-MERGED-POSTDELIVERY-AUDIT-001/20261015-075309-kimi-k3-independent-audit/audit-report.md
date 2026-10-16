# DASH-MERGED-POSTDELIVERY-AUDIT-001 独立合并审计报告

- 审计会话：`20261015-075309-kimi-k3-independent-audit`
- 实际执行模型：kimi-k3（DeepSeek Harness delegated subagent；本审计会话中未更换）
- 任务包：`docs/engineering/task-packages/DASH-MERGED-POSTDELIVERY-AUDIT-001.md`
- 实施会话：ADMISSION `20261014-233015`；DEVICE-TREND `20261015-021001`
- 环境：Windows；Node v24.13.1；npm 11.13.0；Vitest 5.0.4；Chrome + puppeteer-core
- 独立性：本会话重新读取冻结任务包、SPEC、输入清单与源码；未以实施报告/实施测试日志/实施截图单独作结论。
- 写入边界：仅本审计 run 目录；未修改业务源码、SPEC、ADR、`docs/traceability/progress.json`。

## 1. 执行摘要与签收建议

ADMISSION-001~003 与 DEVICE-TREND-001~004 均完成独立复现，逐项结果均为 **closed**。独立 HTTP、纯函数/控制器探针、浏览器 DOM/网络断言和工程门禁均通过。UI-LAYOUT-FIX-001 作为额外 observation：桌面视口中心偏差均 ≤1px，390×844 计算样式进入自然流、body 可滚动且无横向溢出；不计入业务 `checks`/`acceptedIds`。

**签收建议：**架构方可基于本报告、两个结构化 audit record 及全部原始证据，另行生成 `acceptanceDecision`，将七个业务编号列入 `acceptedIds`；本审计不代替架构裁决，不修改 progress。

## 2. 独立命令门禁

| 命令 | 独立结果 | 原始证据 |
|---|---|---|
| `npm test` | 退出码 0；7 files、119/119 passed | `raw/test-output.txt` |
| `npm run lint` | 退出码 0（vue-tsc + eslint） | `raw/lint-output.txt` |
| `npm run build` | 退出码 0；Vite 41 modules transformed | `raw/build-output.txt` |
| `node scripts/progress.mjs --no-open` | 退出码 0；progress 页面生成；未修改 progress.json | `raw/progress-output.txt` |

progress 独立运行报告 counts：baseline 11、total 73、implemented 55、accepted 42、production 0、open 7、closed 8、docs 144。该页面刷新不是业务签收。

## 3. ADMISSION 独立逐项结果

### DASH-HALL-ADMISSION-001 — closed

独立 `audit-projection.mjs` 通过 3/1/1/1 投影、hall-ops/1 形状、守恒、space/机构标签、300 秒有效期及禁止字段检查；`audit-http-check.mjs` 复现既有 demo `hall-overview` 40/24/12/4。浏览器侧通过 Vite 模块来源运行公共函数的独立探针，并保留 HTTP/页面证据。

证据：`raw/audit-projection.out.json`、`raw/audit-http-check.out.json`。

### DASH-HALL-ADMISSION-002 — closed

独立探针将 4/1/2/1 送入现有 controller，得到 `ready`、`occupancyRate=null`、`isProtected=true`、`protectionReason=small-sample`；0/0/0/0 得到 `empty`、`occupancyRate=null`。未改变 controller 判断。

证据：`raw/audit-projection.out.json`。

### DASH-HALL-ADMISSION-003 — closed

独立探针覆盖缺字段、负数、非整数、不守恒、`isDemo`、`space`、SaaS 错误信封和 beds 明细数组，共 8 类均返回失败且无 snapshot；demo/real 旧路径不回退。独立 HTTP 复现 demo、real 503、非法 space 400；全量工程门禁通过。

证据：`raw/audit-projection.out.json`、`raw/audit-http-check.out.json`、`raw/test-output.txt`、`raw/lint-output.txt`、`raw/build-output.txt`、`raw/progress-output.txt`。

## 4. DEVICE-TREND 独立逐项结果

### DASH-HALL-DEVICE-TREND-001 — closed

独立 HTTP 复现标准演示快照携带 `trend.window=7d`、7 个升序日期点、点键集、D-0 Asia/Shanghai 对齐、快照/趋势 300 秒有效期、DT2 在线率 `[9/12,11/12,10/12,8/12,10/12,11/12,10/12]` 与 DT3 采样量 `[292,275,340,0,324,308,324]`。Chrome 复现页签切换、双 SVG 折线、7 点、单位和窗口标签；实际目视检查 `screenshot-device-trend-7d-1920x1080.png`，确认图表位于“运行与数据质量”卡内且双序列可读。

证据：`raw/audit-http-check.out.json`、`raw/audit-browser.out.json`、`raw/screenshot-device-trend-7d-1920x1080.png`。

### DASH-HALL-DEVICE-TREND-002 — closed

独立 HTTP 复现空系集 7 点全 `null`；Chrome 复现“近 7 日空系集”显示“暂无趋势数据”、不渲染 path/dot；标准趋势含 0 次采样日；趋势区未出现人数小样本保护文案。

证据：`raw/audit-http-check.out.json`、`raw/audit-browser.out.json`、`raw/screenshot-device-empty-1920x1080.png`。

### DASH-HALL-DEVICE-TREND-003 — closed

独立 HTTP 复现 real `503 REAL_SOURCE_NOT_CONNECTED` 且无 trend、故障 `503 SERVICE_UNAVAILABLE` 且无旧趋势回退、expired 保留 7 点趋势且有效期过期、演示响应禁止字段无泄漏。Chrome 复现 real 未接入、故障态和过期 badge/趋势保留；实际目视检查趋势和过期截图。

证据：`raw/audit-http-check.out.json`、`raw/audit-browser.out.json`、`raw/screenshot-device-expired-1920x1080.png`、`raw/screenshot-device-real-1920x1080.png`。

### DASH-HALL-DEVICE-TREND-004 — closed

Chrome 复现当日 MetricRow 六项锚点、页签位于既有卡内、顶层 section 仍为 3、切回标准供数 KPI 锚点；标准、1280×720、过期、空趋势、故障、real 截图均落盘。四项工程门禁全绿。

证据：`raw/audit-browser.out.json`、`raw/test-output.txt`、`raw/lint-output.txt`、`raw/build-output.txt`、`raw/progress-output.txt`。

## 5. UI-LAYOUT-FIX-001 额外 observation（不进入业务 checks）

- `1920×1080`：舞台 1920×1080，中心偏差 0/0。
- `1280×720`：偏差 0/0。
- `1536×864`：偏差 0/0。
- `1366×768`：偏差约 0.00006/0。
- `800×600`：偏差 0/0。
- `2560×1440`：保持 1920×1080，中心偏差 0/0。
- `390×844`：独立补充探针确认 computed `position=static`、`transform=none`；body `scrollHeight=3012 > 844`、实际 `body.scrollTop=2168`，横向溢出 0。实际目视检查 `screenshot-layout-390x844.png`：页面纵向自然流，未见横向裁切。

证据：`raw/audit-browser.out.json`、`raw/audit-layout-390-probe.json`、`raw/audit-layout-390-probe.stderr.log`、`raw/screenshot-layout-*.png`。

## 6. 原始证据索引

- 执行脚本：`raw/audit-projection.mjs`、`raw/audit-http-check.mjs`、`raw/audit-browser.mjs`、`raw/audit-layout-390-probe.mjs`
- 结构化输出：`raw/audit-projection.out.json`、`raw/audit-http-check.out.json`、`raw/audit-browser.out.json`、`raw/audit-layout-390-probe.json`
- 门禁日志：`raw/test-output.txt`、`raw/lint-output.txt`、`raw/build-output.txt`、`raw/progress-output.txt`
- 浏览器日志：`raw/audit-*.stderr.log`
- 截图：`raw/screenshot-device-*.png`、`raw/screenshot-layout-*.png`
- 输入/证据清单：`input-manifest.json`

## 7. 限制

本审计验证的是冻结本地演示路径；未进行真实 MySQL、硬件云或外部 SaaS 联调。真实设备趋势/迟到修正仍受 OPEN-02/03 约束；closed 仅表示本任务包冻结验收项独立复现通过，不表示生产就绪。
