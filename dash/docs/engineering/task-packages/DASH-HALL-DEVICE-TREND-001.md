# DASH-HALL-DEVICE-TREND-001 实施任务包

版本：DASH-HALL-DEVICE-TREND-2026-10-15-v1.0。任务类型：实施。执行者：架构方按授权选择的执行会话；模型/会话须在报告中注明，中途不换。

本包以 [device-trends.md](../../spec/device-trends.md) v1.0 为冻结口径，验收编号为 DASH-HALL-DEVICE-TREND-001~004。

## 任务目标

在大厅核心设备维度既有「运行与数据质量」卡内增加“当日 / 近 7 日”微型页签。近 7 日页签展示在线率与采样量两条独立 SVG 折线；趋势随 `hall-device/1` 设备快照返回。不得改变既有设备聚合、告警、生命周期、维度切换、演示/真实隔离或大屏版式。

## 冻结输入

- 口径：[docs/spec/device-trends.md](../../spec/device-trends.md) v1.0。
- 行为依据：[hall-device-perspective.md](../../spec/hall-device-perspective.md) v1.1、[device-lifecycle.md](../../spec/device-lifecycle.md) v1.0、[error-protocol.md](../../spec/error-protocol.md) v1.0、[data-isolation-model.md](../../spec/data-isolation-model.md)、[ui-design-language.md](../../spec/ui-design-language.md)。
- 输入清单：同级 `DASH-HALL-DEVICE-TREND-001.inputs.json`，派发前必须逐项 SHA-256 核对。

## 验收范围

### DASH-HALL-DEVICE-TREND-001：趋势数据与渲染

标准演示设备快照必须新增 `trend.window='7d'`，恰有 7 个日期升序点，每点包含 `onlineRate` 与 `samplingCount`；DT2/DT3 公式正确，快照时间与 `validUntil - generatedAt = 300s` 正确；页签可切换并渲染两条 SVG 折线及单位/窗口标签。

### DASH-HALL-DEVICE-TREND-002：边界与豁免

分母为 0 的在线率显示“—”；无采样日显示 0 次；全序列无有效点显示“暂无趋势数据”；设备指标不触发人数小样本保护。不得用心跳或设备数冒充采样量。

### DASH-HALL-DEVICE-TREND-003：状态与隔离

`space=real` 返回 503 `REAL_SOURCE_NOT_CONNECTED` 且无趋势；供数故障返回 503 `SERVICE_UNAVAILABLE` 且不回退旧/演示趋势；过期快照保留趋势并标注过期；演示请求与趋势不泄漏个体、床号、姓名或财务字段。

### DASH-HALL-DEVICE-TREND-004：回归与门禁

既有 DASH-HALL-DEVICE-001~006、切换与页面状态不回退；趋势页签位于运行与数据质量卡内，不新增顶层网格行；`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全部退出 0。

## 允许编辑范围

可修改：
- `server/routes/device-perspective.mjs`（新增确定性趋势计算与快照字段）
- `server/hall-api.mjs`（仅设备趋势场景/快照传递，保留既有路由错误语义）
- `src/views/HallDevicePerspective.vue`（页签、SVG 双序列、空/过期状态）
- `tests/hall-device.test.ts`（先写失败测试并补回归断言）

不得修改：`docs/`、`scripts/`、`server/data/`、运营/护士台组件与既有验收测试语义。发现规格缺口交回架构方。

## 执行要求与必交物

1. 读取适用 AGENTS.md 与本包，核对 inputs.json；先写失败公共接口测试并保存失败日志。
2. 最小实现，禁止新增图表依赖；SVG 手绘，序列由后台快照提供。
3. 运行 test/lint/build/progress，保存原始日志、浏览器程序化断言与 1920×1080/1280×720 截图。
4. 只在 `docs/reference/handoffs/DASH-HALL-DEVICE-TREND-001/<run-id>/` 写报告、receipt、inputs 复核和 evidence。
5. 交回声明 `implemented`，不自签独立验收；不得修改 SPEC、ADR 或 progress.json。

完成条件：必交文件非空、四项逐项覆盖、门禁全绿、既有设备切片不回退，并明确真实投影仍待 OPEN-02/03。
