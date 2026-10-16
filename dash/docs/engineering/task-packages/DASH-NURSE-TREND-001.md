# DASH-NURSE-TREND-001 实施任务包

版本：DASH-NURSE-TREND-2026-10-14-v1.0。日期：2026-10-14。任务类型：实施。执行者：用户派发时选择的执行会话（不固定品牌/型号；执行会话在报告/回执中注明实际执行模型，中途不换、不可用即报告阻塞）。

本包同时是本切片的冻结契约：验收编号 DASH-NURSE-TREND-001~004 以本文为准，派发即冻结。口径源：[nurse-vital-trend.md](../../spec/nurse-vital-trend.md) v1.0（frozen）。

## 任务目标

护士台「历史观察」页签新增**体征趋势图**（NA-008 图表化）：心率/血氧/体温三个 SVG 折线小图（NT1），随既有 6h/24h/72h 范围选择器联动、时间轴左旧右新（NT2），原始点直绘、null 跳过（NT3），异常点复用 NA-003 视觉提示（NT4），空态/故障/过期/切床完全继承历史页签既有契约（NT5）。**零服务端改动、零新增数据契约**。

## 冻结输入

- 口径源：[nurse-vital-trend.md](../../spec/nurse-vital-trend.md) v1.0（NT1~NT5）
- 行为边界：[nurse-station-phase2.md](../../spec/nurse-station-phase2.md) v1.0（历史页签状态表、DASH-NURSE-HIST-001~006 为回归对象）、[nurse-station-phase1.md](../../spec/nurse-station-phase1.md) v1.0（NA-003 范围）、[error-protocol.md](../../spec/error-protocol.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)
- 输入清单与 SHA-256：`DASH-NURSE-TREND-001.inputs.json`（本包同级，派发时生成）

## 验收范围

### DASH-NURSE-TREND-001

**DASH-NURSE-TREND-001（趋势图渲染契约 NT1/NT2/NT3）**

**Given** 绑定且有采样的对象（如 DEMO-P001，24h=48 点）；
**When** 进入历史观察页签；
**Then** 页签内渲染三个 SVG 折线小图（心率/血氧/体温），各图点数与当前范围一致（6h=12/24h=48/72h=144）；时间轴自左向右为时间正序（旧→新，与列表倒序互补、同源 points）；心率值域以图内坐标正确缩放；`null` 值点跳过不连线；异常点（NA-003：hr<60||>100、bo<95、t<36||>37.5）带醒目视觉标记；图表与列表由同一 payload 派生、数值逐点一致。

### DASH-NURSE-TREND-002

**DASH-NURSE-TREND-002（范围切换联动 NT2）**

**Given** 趋势图已渲染；
**When** 切换范围 6h ↔ 24h ↔ 72h；
**Then** 三图同步更新为对应点数（12/48/144），无残留旧序列；范围选择器语义与文案零变化；切换期间沿用既有加载行为。

### DASH-NURSE-TREND-003

**DASH-NURSE-TREND-003（状态契约继承 NT5）**

**Given** 未绑定（P002）/ 范围内无采样（P003）/ 供数故障 / 快照过期 / 切换床位；
**When** 历史页签处于对应状态；
**Then** 未绑定与无采样 → 不渲染图表且空态文案不变；故障 → 图表清空不以旧缓存冒充；过期 → 图表与列表一并保留＋「快照已过期」标注；切床 → 图表随新对象重载，页签不丢。

### DASH-NURSE-TREND-004

**DASH-NURSE-TREND-004（回归与工程门禁）**

**Given** 本切片实现完成；
**When** 复跑测试与门禁；
**Then** DASH-NURSE-HIST-001~006 既有行为零回退（列表 48 行倒序、范围过滤、空态、503、隔离、Phase 1 锚点）；`npm test` 全绿（既有 91 例＋新增用例）、`npm run lint` 0 错误、`npm run build` 成功、`node scripts/progress.mjs --no-open` 退出码 0。

## 允许编辑范围

**可修改**：
- `src/components/nurse/HistoryPanel.vue`（**仅新增**：趋势图渲染区域＋趋势几何纯函数导出＋相关样式；既有列表/加载/状态/范围逻辑与文案零改动）
- `tests/`（**仅新增** `nurse-trend.test.ts`；不得改动既有测试文件）

**不得修改**：
- `server/**`（零服务端改动）、`server/data/**`（零数据文件改动）
- `docs/` 下任何文件、`scripts/`、`src/features/`、其他 src 文件（含 PatientWorkspace.vue、NurseStation.vue）、既有测试
- 既有端点契约、`schemaVersion`、守恒不变量

## 执行要求

1. **前置检查**：读适用 AGENTS.md；以 SHA-256 核对 inputs.json；声明假设、编辑范围与实际执行模型。
2. **测试先行**：先写失败测试——001（三图渲染契约：点数/正序/值域/null 跳点/异常标记/与列表同源）、002（范围切换三档联动）、003（空态/故障/过期/切床继承）、004（HIST 回归锚点）；保存失败输出与退出码。
3. **最小实现转绿**：趋势几何纯函数（导出供测试）＋SVG 三小图渲染＋异常标记；不引入图表库。
4. **回归**：`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全部通过，保存原始日志。
5. **浏览器验证**（1920×1080）：历史页签趋势图正常（48 点三图＋异常标记）/ 72h 切换 144 点 / 6h 切换 12 点 / 未绑定与无采样无图 / 故障清空 / 过期保留标注 / 列表回归截图。

## 必交产物

`docs/reference/handoffs/DASH-NURSE-TREND-001/<run-id>/`：

1. `report.md`（包版本、执行模型、哈希核对、编辑清单、四项验收逐项说明、限制）
2. `evidence/`：`test-initial-failure.log`、`test-output.txt`、`lint-output.txt`、`build-output.txt`、`progress-output.txt`、截图（正常/72h/未绑定或无采样/过期）
3. `inputs.json`（执行时输入哈希复核）
4. `receipt.md`（摘要、证据索引、声明 implemented 不自签）

## 完成条件

必交文件齐备非空；四项验收逐项覆盖；测试全绿、lint/build/progress 退出码 0；HIST-001~006 零回退；声明 implemented 待独立审计。

## 交回方式

```text
DASH-NURSE-TREND-001 已完成实施。
报告路径：docs/reference/handoffs/DASH-NURSE-TREND-001/<run-id>/report.md
测试结果：<通过数>/<总数> 通过，0 失败；Lint/Build/progress：通过
状态：implemented（等待独立审计）
```

不修改 SPEC/ADR/追踪；规范缺口交回架构方。

## 备注

- 审计派发克制（用户 2026-10-14 常设裁定）：本包交付后不自动派发独立审计；架构方按需决定（可与 SMP/TREND 合并一次执行）。
- 视觉按常设裁定以程序化证据为准；截图落盘供最终统一人工核验。
- 血压图、多指标同轴、设备维度趋势不在本包（见口径源 §五）。
