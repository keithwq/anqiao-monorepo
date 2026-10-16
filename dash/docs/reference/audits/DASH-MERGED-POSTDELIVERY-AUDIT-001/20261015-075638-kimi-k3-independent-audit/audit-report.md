# DASH-MERGED-POSTDELIVERY-AUDIT-001 独立合并审计报告

- **审计 run-id / session**：`20261015-075638-kimi-k3-independent-audit`
- **实际执行模型**：`kimi-k3`（DeepSeek Harness；本次审计会话未更换模型）
- **任务包**：`docs/engineering/task-packages/DASH-MERGED-POSTDELIVERY-AUDIT-001.md`
- **冻结版本**：`DASH-MERGED-POSTDELIVERY-AUDIT-2026-10-15-v1.0`
- **环境**：Windows；Node v24.13.1；npm 11.13.0；Vitest 5.0.4；Vite 8.3.4；Chrome `C:\Program Files\Google\Chrome\Application\chrome.exe`；puppeteer-core 25.13.0
- **被审实施会话**：ADMISSION=`20261014-233015`；DEVICE-TREND=`20261015-021001`；UI-LAYOUT-FIX 仅观察=`20261015-020819`
- **审计状态**：本报告是独立复现结果，不是架构 acceptanceDecision，不修改 `progress.json`，不声明 production-ready。

## 1. 执行边界与输入

本次独立读取了合并审计任务包、ADMISSION/DEVICE-TREND 冻结任务包、UI-LAYOUT-FIX 观察任务包、相关 SPEC、证据状态契约及当前源码。冻结输入和当前被审工作树 SHA-256 见 [input-manifest.json](input-manifest.json)。实现报告只作版本/会话追溯，不作为行为结论证据。

仅在本 run 目录写入审计报告、结构化记录、脚本、原始日志、浏览器证据和截图；未修改业务源码、SPEC、ADR、任务包或 `docs/traceability/progress.json`。

## 2. 独立执行命令

| 命令 | 退出码 | 原始证据 |
|---|---:|---|
| `npm test` | 0 | [test-output.txt](evidence/raw/test-output.txt) |
| `npm run lint` | 0 | [lint-output.txt](evidence/raw/lint-output.txt) |
| `npm run build` | 0 | [build-output.txt](evidence/raw/build-output.txt) |
| `npm run progress -- --no-open` | 0 | [progress-output.txt](evidence/raw/progress-output.txt) |
| 独立 ADMISSION Vitest probe（7 tests） | 0 | [admission-probe.log](evidence/raw/admission-probe.log) |
| 独立 DEVICE-TREND HTTP probe（25 checks） | 0 | [device-trend-http-probe.log](evidence/raw/device-trend-http-probe.log)、[device-trend-http-probe.json](evidence/raw/device-trend-http-probe.json) |
| 独立 Chrome/Puppeteer probe（36 checks） | 0 | [browser-probe.log](evidence/raw/browser-probe.log)、[browser-probe.json](evidence/raw/browser-probe.json) |

全量工程测试为 **7 个测试文件、119/119 通过**。独立 ADMISSION probe 为 **7/7 通过**；独立 DEVICE-TREND HTTP probe 为 **25/25 通过**；Chrome/Puppeteer 为 **36/36 通过**。

浏览器探针中出现的 404/503 console resource message 是本次有意触发的 favicon 缺失、真实未接入和供数故障响应；探针已将其作为预期响应处理，未发现 uncaught page exception 或非预期 console error。

## 3. ADMISSION 逐项结论

### DASH-HALL-ADMISSION-001 — `closed`

独立 Vitest 与 Chrome 中均重新执行了 `projectSaasRoomState`：输入 `totalBeds=3, occupied=1, vacant=1, reserved=1`（附带 `floors`、`occupancyRate`、床/档案字段）得到 `hall-ops/1`、`space='demo'`、`institutionLabel='示例养老机构'` 快照。四数守恒，快照不含 `occupancyRate`、`floors`、床号、`profileId`、姓名等字段。Chrome 也验证运营页面仍可显示既有演示床位快照。

证据：[admission-probe.log](evidence/raw/admission-probe.log)、[browser-probe.json](evidence/raw/browser-probe.json)、[admission-operations-demo-1920x1080.png](evidence/screenshots/admission-operations-demo-1920x1080.png)。

### DASH-HALL-ADMISSION-002 — `closed`

独立复现投影后交给现有 `createHallOverviewController`：

- `4/1/2/1` → `ready`，`occupancyRate=null`，`isProtected=true`，`protectionReason='small-sample'`；
- `0/0/0/0` → `empty`，`occupancyRate=null`。

未发现 controller 小样本或零床位保护回退。证据：[admission-probe.log](evidence/raw/admission-probe.log)、[browser-probe.json](evidence/raw/browser-probe.json)。

### DASH-HALL-ADMISSION-003 — `closed`

独立验证缺字段、负数、非整数、四数不守恒、成功正文携带 `isDemo`/`space`、SaaS 错误信封和 beds 明细数组均返回 `{ok:false}`，不产生床位快照；演示旧路径保持 `40/24/12/4`，真实路径保持 `503 REAL_SOURCE_NOT_CONNECTED`，不回退为演示数字。四项工程门禁也均退出 0。证据：[admission-probe.log](evidence/raw/admission-probe.log)、[device-trend-http-probe.json](evidence/raw/device-trend-http-probe.json)、[browser-probe.json](evidence/raw/browser-probe.json)、四份门禁日志。

## 4. DEVICE-TREND 逐项结论

### DASH-HALL-DEVICE-TREND-001 — `closed`

标准演示快照独立复现 `trend.window='7d'`、7 个按 Asia/Shanghai 日切升序点；D-0 在线率由独立心跳/应在线集合复算为 `10/12`，D-0 采样量由 9 台 sampling 设备的确定性当日次数复算为 `324`，而非设备数；包含固定的 0 次采样日；快照和趋势有效期均为 300 秒。Chrome 验证“近 7 日”页签、在线率和采样量两条独立 SVG 折线、14 个值标签、7 个日期标签、`%`/`次`单位与窗口说明。证据：[device-trend-http-probe.json](evidence/raw/device-trend-http-probe.json)、[browser-probe.json](evidence/raw/browser-probe.json)、[device-trend-7d-1920x1080.png](evidence/screenshots/device-trend-7d-1920x1080.png)、[device-trend-7d-1280x720.png](evidence/screenshots/device-trend-7d-1280x720.png)。

### DASH-HALL-DEVICE-TREND-002 — `closed`

独立 HTTP/聚合复现分母为 0 时 `onlineRate=null`，空设备系集 7 点全部为空；存在无采样日且显示 0；2 台设备仍返回 `50.0%`，未触发人数小样本保护。Chrome 空系集场景显示“暂无趋势数据”。证据：[device-trend-http-probe.json](evidence/raw/device-trend-http-probe.json)、[browser-probe.json](evidence/raw/browser-probe.json)、[device-trend-empty-1920x1080.png](evidence/screenshots/device-trend-empty-1920x1080.png)。

### DASH-HALL-DEVICE-TREND-003 — `closed`

独立 HTTP 与 Chrome 验证：`space=real` 返回 `503 REAL_SOURCE_NOT_CONNECTED` 且无趋势；供数故障返回 `503 SERVICE_UNAVAILABLE` 且不回退；过期快照保留 7 点趋势并标记“快照已过期”；演示响应与页面均未泄漏实际设备/床/对象/姓名/财务标识。证据：[device-trend-http-probe.json](evidence/raw/device-trend-http-probe.json)、[browser-probe.json](evidence/raw/browser-probe.json)、[device-trend-expired-1920x1080.png](evidence/screenshots/device-trend-expired-1920x1080.png)、[device-real-1920x1080.png](evidence/screenshots/device-real-1920x1080.png)、[device-error-1920x1080.png](evidence/screenshots/device-error-1920x1080.png)。

### DASH-HALL-DEVICE-TREND-004 — `closed`

119/119 全量测试、lint、build、progress 均通过。独立浏览器验证既有设备聚合、告警、生命周期、切换与页面状态未回退；页签位于“运行与数据质量”卡内，未新增顶层网格行。证据：[test-output.txt](evidence/raw/test-output.txt)、[lint-output.txt](evidence/raw/lint-output.txt)、[build-output.txt](evidence/raw/build-output.txt)、[progress-output.txt](evidence/raw/progress-output.txt)、[browser-probe.json](evidence/raw/browser-probe.json)、[ui-layout-device-1280x720.png](evidence/screenshots/ui-layout-device-1280x720.png)。

## 5. UI-LAYOUT-FIX-001 额外观察（不进入 checks）

此项没有业务验收编号，未进入两个 `audit-record` 的 `checks`，也不构成 acceptedId。Chrome 实测运营/设备两个视图：

- 1920×1080：舞台 `1920×1080`、中心偏差 `0,0px`；
- 1280×720：舞台 `1280×720`、中心偏差 `0,0px`；
- 1536×864、1366×768、800×600、2560×1440、3840×2160：中心偏差均 `0,0px`，完整可见；
- 390×844：舞台宽度 `390px`，自然流 `position: static`、`transform: none`，文档和舞台视口均无横向溢出。

完整逐项记录在 [browser-probe.json](evidence/raw/browser-probe.json)，截图见 [ui-layout-operations-1280x720.png](evidence/screenshots/ui-layout-operations-1280x720.png)、[ui-layout-device-1280x720.png](evidence/screenshots/ui-layout-device-1280x720.png)、[ui-layout-device-390x844.png](evidence/screenshots/ui-layout-device-390x844.png)。

## 6. 发现与限制

- **发现**：本次范围内未发现 open 或 probe_error 项；[findings.json](findings.json) 记录为空 findings，并单独记录 UI observation。
- **真实数据限制**：真实设备/运营来源仍按冻结契约返回未接入，不是本地演示数字；本审计未进行真实 MySQL、硬件云或生产联调。
- **状态边界**：本报告及两个 audit record 仅提供独立复现和逐项建议；架构方仍需按证据状态契约核对并另行生成 `acceptanceDecision`，本 run 不修改 progress 或签收状态。

## 7. 交付索引

- [audit-record-admission.json](audit-record-admission.json)
- [audit-record-device-trend.json](audit-record-device-trend.json)
- [input-manifest.json](input-manifest.json)
- [findings.json](findings.json)
- [evidence/raw/](evidence/raw/)
- [evidence/scripts/](evidence/scripts/)
- [evidence/screenshots/](evidence/screenshots/)
