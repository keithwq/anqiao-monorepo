# DASH-HALL-OPS-SMP-001 实施报告

- **run-id**：20261014-091104
- **包版本**：DASH-HALL-OPS-SMP-2026-10-14-v1.0（本包即冻结契约，验收编号 DASH-HALL-OPS-SMP-001~004）
- **执行模型**：GLM（用户 2026-10-14 指定承担业务实现与测试；本会话执行，未更换模型）
- **环境**：Windows NT 10.0.26200.0，Node v24.13.1，npm 11.13.0，Chrome 154.0.8037.98

## 1. 哈希核对（前置检查）

以 PowerShell `Get-FileHash -Algorithm SHA256` 实测，与同级 `DASH-HALL-OPS-SMP-001.inputs.json` 逐项比对：

- 冻结输入 7 项（5 份 SPEC + quality-check + AGENTS.md）：**7/7 一致**
- 基线工作区 5 项（controller / 视图 / server / 两个测试文件）：**5/5 一致**
- 合计 **12/12 一致**，无哈希漂移；明细见本目录 [inputs.json](inputs.json)。

适用 AGENTS.md 为 `dash/AGENTS.md`（上级目录无 AGENTS.md）；工作协议已遵守：测试先行、只实施明确交接范围、不修改 SPEC/ADR/追踪、不自行签收。

## 2. 假设声明

1. `HallOverviewState` 新增 `isProtected?: true`、`protectionReason?: 'small-sample'`，**仅在保护触发（0 < occupied < 5）时携带**；非保护态不携带，既有测试的完整 state `toEqual` 断言（回归对象）零改动通过。
2. 保护在 `ready` 与 `expired` 两分支均生效；`empty`（totalBeds=0）因守恒不变量 occupied 恒为 0 不涉及；定时器到期路径经 state 展开自然保留保护字段。
3. 快照本体保留于 controller state（hall-operations-overview SPEC 冻结 expired「可保留数字但显著标注」）；脱敏为显示层职责（任务包明示"显示层保护"），豁免项 totalBeds/vacant 需要原值展示。状态非公开 API 响应体，不违反大厅投影约束（该约束针对服务端下发字段，服务端快照 beds 四值是已验收契约）。
4. server `small-sample` 场景仅在 `--demo-scenarios` 模式 + `space=demo` 下生效，与既有场景共用同一验证路径；real 带该参数仍 400。
5. 无组件渲染测试设施（vitest node 环境、无 @vue/test-utils），003 的构成脱敏以「controller 契约测试 + 浏览器 DOM 程序化断言」双轨证明，沿用本仓库既有证据模式。

## 3. 编辑清单

任务包授权范围内 5 个文件，均为最小增量修改：

| 文件 | 修改内容 |
| --- | --- |
| `src/features/hall-overview/index.ts` | 状态契约新增可选保护字段；`load()` 快照分支加入 0<occupied<5 判定（ready/expired 双分支）；`HallOverviewDemoScenario` 增加 `'small-sample'` |
| `src/views/HallOperationsPerspective.vue` | 保护态下：在住/预约保留卡片与构成图例脱敏为 "—"、环心与卡片提示「人数不足 5 人，暂不公开展示」、构成条改中性占位并标注保护、`occupiedShareText` 门控；页脚新增验证按钮「小样本保护 (40/3/35/2)」；新增样式 |
| `server/hall-api.mjs` | **仅新增**：`ALLOWED_SCENARIOS` 加入 `small-sample`、`buildDemoSnapshot` 新增 40/3/35/2 分支及 JSDoc 联合类型注释；既有场景与行为路径零改动 |
| `tests/hall-overview.test.ts` | 新增 DASH-HALL-OPS-SMP-001~004 公共接口测试（12 例，含 TC-OCC-01~05 锚点） |
| `tests/hall-api-feed.test.ts` | 新增 small-sample HTTP 场景测试（5 例） |

未修改：`docs/` 既有文件、`scripts/`、`server/routes/`、`server/data/`、`server/hall-api.d.mts`、其他 src 文件、守恒不变量。本目录交付物为任务包必交产物（新建，不属修改）。

**实现后哈希**（版本绑定；dash/ 无 git 提交身份，按 delivery-evidence 规则以哈希清单为索引）：

```
8A93B375E8D31AD9730D637773124A6F6FB780CC19AEA38715A27139E294689F  src/features/hall-overview/index.ts
94836B9A29432C67731BE642217A0F65A5B6A89ADD9E61037D00ACFE4D9AAB60  src/views/HallOperationsPerspective.vue
B8A88535E0A14C2D2F61B85AE9FA6AFEA811339DE8BE702AC3981DF2E0950BB9  server/hall-api.mjs
877EF20CF95463C01FB514B25F6B663E3192EA7F06724F5C2535B2CB35EDB21C  tests/hall-overview.test.ts
A39CA2A5089408572A4CF9B8A616E9F52D91579B1BE3A7ABC5737FD190587CDA  tests/hall-api-feed.test.ts
```

## 4. 测试先行记录

1. 先写失败测试后运行 `npm test`：**7 failed / 53 passed（60），退出码 1**（`evidence/test-initial-failure.log`）。失败面恰为本包保护用例（001×2、003、004×2、server small-sample×2）；边界（0/5）、空态、校验失败、real 503 及全部既有用例在实现前即通过（回归锚点）。
2. 最小实现转绿：**60 passed / 60，退出码 0**（`evidence/test-output.txt`）。

## 5. 四项验收逐项说明

### DASH-HALL-OPS-SMP-001 — 通过

- Controller（40/3/35/2）：`occupancyRate = null`、`isProtected: true`、`protectionReason: 'small-sample'`、状态 `ready`（受限，不转 empty/invalid-data）、快照保留（`tests/hall-overview.test.ts` SMP-001 两例，含完整 §4.4 state 契约断言）。
- 页面：入住率显示 `—`＋环心提示「人数不足 5 人，暂不公开展示」（浏览器断言 SMP-RATE-MASKED / SMP-RATE-HINT / SMP-STATUS-READY）；可见文本与 aria/title 不含 occupied 推导百分比 7.5%（SMP-NO-DERIVED-PCT-TEXT，左边界正则排除豁免项 87.5% 的子串命中）、不含 `3人`（SMP-NO-OCCUPIED-EXACT-TEXT）。

### DASH-HALL-OPS-SMP-002 — 通过

- occupied=0（40/0/38/2）→ rate 0（显示 0.0%）、无保护字段；occupied=5（40/5/33/2）→ rate 0.125（12.5%）、无保护字段（`tests/hall-overview.test.ts` SMP-002 两例）。
- `totalBeds`、`vacant` 豁免展示（浏览器 SMP-KPI-TOTAL-EXEMPT / SMP-KPI-VACANT-EXEMPT / SMP-LEGEND-VACANT-EXEMPT）；totalBeds=0 空态行为不回退（既有 DASH-HALL-OVERVIEW-002 空态用例 + SMP-002 TC-OCC-03 锚点，均绿）。

### DASH-HALL-OPS-SMP-003 — 通过

- Controller 侧：保护标记 + 守恒不变量 intact、豁免数据可用（SMP-003 用例）。
- 页面侧（浏览器断言）：在住/预约保留卡片与图例脱敏 `—人`/`—张`/`—`；构成条 0 个 bar-seg 分段、中性占位标注「小样本保护 · 构成明细暂不公开展示」；无任何 title/aria 属性携带构成百分比（SMP-KPI-OCCUPIED-MASKED / SMP-KPI-RESERVED-MASKED / SMP-LEGEND-* / SMP-BAR-PLACEHOLDER / SMP-NO-TITLE-ATTR-PCT / SMP-NO-ARIA-PCT）。防反推：occupied 与 reserved 同时脱敏，经 totalBeds − vacant 无法定解双未知数。

### DASH-HALL-OPS-SMP-004 — 通过

- 字典 TC-OCC-01/02/03/05 回归锚点全绿（01: 0.6、02: 0.85、03: empty、05: invalid-data，均无保护字段）；TC-OCC-04 见 001。
- **expired 下保护生效**：加载即过期的小样本快照 → `expired` + rate null + 保护标记；定时器 ready→expired 转换保留保护字段与 null rate（SMP-004 两例）。
- 工程门禁：`npm test` 60/60、`npm run lint` 0 错误 0 告警、`npm run build` 成功、`node scripts/progress.mjs --no-open` 退出码 0（四份日志见 evidence/）。既有边界不回退：空态/校验失败/过期转 expired/space=real 503 由既有 53 例全绿证明。

## 6. 浏览器验证（1920×1080）

- 实际启动命令：`npm run dev:api -- --demo-scenarios`（本机 3100 被遗留进程占用，验证实例以 `DASH_LOCAL_API_PORT=3101` 启动）＋ `npm run dev -- --port 5174 --strictPort`（`DASH_LOCAL_API_PORT=3101`，未占用既有 5173 服务）。
- 程序化断言 **21/21 通过**（`evidence/browser-verification.json`），网络记录确认页面实际请求 `scenario=small-sample`。
- 截图：`screenshot-standard-1920x1080.png`（60.0% 不回退）、`screenshot-small-sample-1920x1080.png`（入住率 "—"＋提示、构成脱敏占位）。

## 7. 限制与说明

1. **状态：implemented，待独立审计**；本报告不构成自审签收。
2. OPS-02/03 小样本规则不在本包（页面为占位面板，随真实接入切片实施）；本包未触及。
3. 视觉按用户 2026-10-14 常设裁定以程序化证据为准，截图留作最终统一人工核验素材（本轮执行模型无图像输入能力，未做 AI 图像审核）。
4. `dash/` 在 git 仓库 `D:\Project\中科安樵`（HEAD 0e3b466）中未入库，版本绑定依赖本报告 SHA-256 清单；后续建议架构方纳入版本管理。
5. 验证期间发现本机 3100 端口存在遗留 dev:api 进程（旧代码，不识别 small-sample）；未予处置（避免影响未知会话），验证改用 3101 完成。缺口交回架构方知悉。
6. 无规范缺口需要补交：实现严格对齐字典 §1.4/§1.5/§4.2/§4.4 与 TC-OCC-01~05；若后续 SPEC 有异议，交回架构方裁决。
