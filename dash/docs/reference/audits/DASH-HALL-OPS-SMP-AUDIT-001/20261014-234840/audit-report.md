# DASH-HALL-OPS-SMP-AUDIT-001 独立审计报告

- 审计目录：`docs/reference/audits/DASH-HALL-OPS-SMP-AUDIT-001/20261014-234840/`
- 任务包：`docs/engineering/task-packages/DASH-HALL-OPS-SMP-AUDIT-001.md` v1.3（SHA-256 `4A4D0E91…2785B5`）
- 实际执行模型：grok-4.7。本会话未更换模型。
- 审计会话：`20261014-234840-grok-4.7-independent-audit`
- 被审实施一：GLM，`DASH-HALL-OPS-SMP-001` run `20261014-091104`
- 被审实施二：kimi-for-coding，`DASH-HALL-TREND-001` run `20261014-181931`
- 执行窗口：2026-10-14 23:48:40 +08:00 起，至本报告落盘。
- 环境：Node v24.13.1，npm 11.13.0，Windows NT 10.0.26200.0，系统 Chrome（puppeteer-core，1920×1080）。
- 独立性：与两个实施会话无共享上下文。未执行两份交付 `evidence/` 下的脚本，未把其命令输出当作本次证据。
- 签收：本报告不修改追踪、progress、SPEC 或实施产物，不宣布 independently-accepted。

## 1. 执行方式

本会话自行启动：

- `DASH_LOCAL_API_PORT=3188 npm run dev:api -- --demo-scenarios`，监听 `http://127.0.0.1:3188`。
- `DASH_LOCAL_API_PORT=3188 npm run dev -- --port 5188 --strictPort --host 127.0.0.1`。

自写探针：

- `evidence/scripts/audit-http-probe.mjs`
- `evidence/scripts/audit-controller-probe.mjs`
- `evidence/scripts/audit-browser-probe.mjs`

四门禁各跑一次：`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open`。测试 111/111 通过，三门禁退出码均为 0。其中 hall-overview 33 例、hall-api-feed 22 例，覆盖 SMP-001~004 与 TREND-001~004 的公共接口用例。

截图由本会话浏览器探针生成。结论来自 DOM 文本、SVG 文本、aria/title、网络响应和 HTTP/Controller 原始 JSON。本审计不对截图像素作图像内容判断；截图供人工终审。

## 2. 输入漂移

详见 `input-manifest.json`。

- `AGENTS.md` 当前 `1A4EEA58…`，不同于 SMP 的 `750B25CD…` 与 TREND 的 `99A5D3FC…`。按任务包披露，属治理条款更新，不判失败。
- `error-protocol.md` 当前 `8C2C16C0…`，不同于 SMP 的 `88E6AA40…`，与 TREND 记录一致。按披露为注册表追加，不判失败。
- 其余冻结输入与两份交付记录一致。
- `src/features/hall-overview/index.ts` 当前 `C70CB1CF…`，不同于 TREND 交付后的 `7F2F0506…`。后续切片 DASH-HALL-ADMISSION-001（run 20261014-233015）声明只增加 `projectSaasRoomState` 再导出，且其记录哈希与当前文件一致。审计对着当前树执行，不把该后续再导出判为本包失败。
- `server/hall-api.mjs`、运营页 Vue、两份被审测试文件与 TREND 交付后哈希一致。

## 3. SMP 组

### DASH-HALL-OPS-SMP-001 — closed

`scenario=small-sample` 的 HTTP 快照为 40/3/35/2。Controller 状态为 `ready`，`occupancyRate=null`，`isProtected=true`，`protectionReason="small-sample"`。页面入住率环为 `—`，可见文案含「人数不足 5 人，暂不公开展示」。可见文本、aria、title 未出现 `7.5%` 或「3人」。

### DASH-HALL-OPS-SMP-002 — closed

公共 Controller 对合成快照：occupied=0、totalBeds=40 时 `occupancyRate=0` 且无保护标记；occupied=5 时 `occupancyRate=0.125` 且无保护标记。HTTP `empty` 场景 totalBeds=0，Controller 为 `empty`、rate=null、无保护标记；页面环为 `—`，状态「零床位空态」，趋势占位「暂无趋势数据」。标准场景页面仍为 60.0%，40/24/12/4。

occupied=0 与 occupied=5 没有冻结演示按钮，本项用公共 Controller 加合成合法快照复现，不用被审测试替代表达。

### DASH-HALL-OPS-SMP-003 — closed

小样本页面在住与预约保留显示 `—`，构成条改为「小样本保护 · 构成明细暂不公开展示」，aria 为「小样本保护中，床位构成比例不予展示」。总床位 40 与空闲 35 正常显示。occupied/reserved 的精确值未出现在可见文本、aria 或 title。

空闲占比 87.5% 仍可见。这不构成该项失败：冻结 Then 要求脱敏 occupied/reserved 与构成分段，并豁免 totalBeds/vacant。反推残余记入 F-001。

### DASH-HALL-OPS-SMP-004 — closed

Controller 对已过期的 40/3/35/2 保持 `expired`、rate=null、保护标记仍在。TC-OCC-01 为 0.6，TC-OCC-02 为 0.85，TC-OCC-05 为 invalid-data。浏览器过期场景保留 60.0% 与 7 点趋势，并显示「快照已过期」。校验失败进入 invalid-data 且不再显示 60.0%。`space=real` 为 503 `REAL_SOURCE_NOT_CONNECTED`，页面「真实数据未接入」。四门禁退出码 0。

## 4. TREND 组

### DASH-HALL-TREND-001 — closed

标准快照 `trend.window=7d`，恰 7 点，每点字段为 date/occupied/occupancyRate，rate 等于 occupied/40。trend 与快照的 validUntil−generatedAt 均为 300000ms。D-6…D-0 为 Asia/Shanghai 连续自然日，终点为快照日。页面有「近 7 日」窗口标签和 7 个百分比点。未发现 sparkline、mom、kpiTrends 字段；KPI 卡文案为「无环比口径」和「趋势口径待冻结（OPEN-07）」，无环比数值。

### DASH-HALL-TREND-002 — closed

small-sample 趋势含 occupied=3 且 rate=null 的点，以及 occupied=0 且 rate=0 的点。页面对应两日显示 `—`，0 人日显示 `0.0%`，并有小样本提示。折线 path 只有 5 段，连接 5 个有效点，跳过两个脱敏日。trend-protected 七个点均为 occupied=3、rate=null；页面不画折线，显示「暂无趋势数据」。

### DASH-HALL-TREND-003 — closed

`space=real`：HTTP 503，body 只有 `kind=not-connected` 与 `REAL_SOURCE_NOT_CONNECTED`，无 snapshot、trend、points。Controller 为 not-connected。页面无趋势面板、无 60.0%。

供数故障：页脚「网络错误」实际返回 500 `DEMO_UPSTREAM_ERROR`，页面进入 error，无 points。字面 503 `SERVICE_UNAVAILABLE` 没有大厅运营 HTTP 场景；既有测试与本会话 Controller 注入均证明该响应映射为 error 且无 trend。差异记入 F-002，不判 open。

过期：HTTP 仍返回 7 点趋势，页面保留折线与 60.0%，并标注「快照已过期」，未清空。

### DASH-HALL-TREND-004 — closed

同一轮 `npm test` 111/111，含 SMP 回归锚点与趋势挂载下的 60.0%、TC-OCC-04、空态锚点。lint、build、progress 退出码 0。浏览器标准场景未回退。

### A1-TREND — closed

脱敏日页面标签为 `—`，不显示 7.5%。趋势点响应体仍有 `occupied` 原值；按审计包不作为 A1 失败，记入 F-001。

## 5. 对抗检查

### A1 — closed

小样本与全保护场景的可见文本、aria、title、SVG 文本均未出现可直接读出的 7.5% 或「3人」。Controller 为 null rate 加保护标记。脱敏日折线跳过该点。响应体 beds 与趋势 occupied 不纳入失败判定。

### A2 — closed

对 standard、small-sample、empty、expired、invalid、error、trend-protected、real 的响应体做了键名与文本扫描。类别覆盖个人识别、个体体征、风险排行、工作人员、财务、内部 ID/接口地址。命中数 0。扫描是类别启发式，不是穷举所有未来字段名。

## 6. 发现

2 条，均不改变 closed 结论。

| ID | 严重度 | 内容 | 建议 |
| --- | --- | --- | --- |
| F-001 | low | 小样本页仍显示空闲 35 与 87.5%；响应体保留 occupied/reserved 与趋势 occupied | 交架构裁定，不据此判失败 |
| F-002 | info | 演示「网络错误」是 500 `DEMO_UPSTREAM_ERROR`，不是 503 `SERVICE_UNAVAILABLE` | 交架构裁定是否另开切片 |

## 7. 计数与签收建议

- SMP record：6 项，closed 6，open 0，probe_error 0。
- TREND record：5 项，closed 5，open 0，probe_error 0。
- 合计：closed 11，open 0，probe_error 0。
- 发现：2（low 1，info 1）。

建议架构方签收 DASH-HALL-OPS-SMP-001~004、DASH-HALL-TREND-001~004、A1、A2。F-001、F-002 不阻断签收。本审计不改签收状态。

## 8. 限制

- 视觉只做程序化 DOM/SVG/网络核查；截图未作像素级图像判断。
- occupied=0 与 occupied=5 通过公共 Controller 合成快照复现，页面没有对应演示按钮。
- A2 是冻结类别的键名/文本扫描，不能证明未来新增字段永不撞上禁止类别。
- 本地服务使用 3188/5188，避开默认端口；审计结束后已停止。
