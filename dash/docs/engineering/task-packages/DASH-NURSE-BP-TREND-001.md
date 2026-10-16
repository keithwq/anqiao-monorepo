# DASH-NURSE-BP-TREND-001 实施任务包

版本：DASH-NURSE-BP-TREND-2026-10-15-v1.0。任务类型：实施。口径源：[nurse-bp-trend.md](../../spec/nurse-bp-trend.md) v1.0 frozen。

## 目标

在 `HistoryPanel.vue` 既有趋势区域增加血压收缩压/舒张压两条 SVG 折线，复用 `observation-history` 与既有范围选择器；不新增服务端契约，不改变列表、三项体征图或护士台写路径。

## 验收

### DASH-NURSE-BP-TREND-001
标准 24h payload 渲染 systolic/diastolic 两条独立 SVG 序列，48 点、左旧右新、独立值域、mmHg 单位、与列表同源。

### DASH-NURSE-BP-TREND-002
6h/24h/72h 切换分别为 12/48/144 点；null、空串、单值、非数字和非法格式跳点且不连线；范围选择器语义不变。

### DASH-NURSE-BP-TREND-003
复用血压异常规则；未绑定/无采样无图，故障清空，过期保留并标注，切床随动，space=real 不渲染演示数据；既有三项趋势不回退。

### DASH-NURSE-BP-TREND-004
DASH-NURSE-HIST-001~006、DASH-NURSE-TREND-001~004 回归；npm test/lint/build/progress 全绿。

## 允许修改

- `src/components/nurse/HistoryPanel.vue`：仅新增血压趋势几何、渲染与样式；不得改既有列表/加载/状态语义。
- 新增 `tests/nurse-bp-trend.test.ts`；不得改既有测试。

## 禁止修改

`server/**`、`server/data/**`、`src/features/**`、`PatientWorkspace.vue`、`NurseStation.vue`、`docs/**`、`scripts/**`、SPEC/ADR/progress.json。

## 执行与证据

测试先行并保存失败日志；运行 npm test、npm run lint、npm run build、npm run progress -- --no-open；Chrome 1920×1080 验证三档范围、正常/非法/null/异常/过期/空态/切床。只在 `docs/reference/handoffs/DASH-NURSE-BP-TREND-001/<run-id>/` 写 report.md、receipt.md、inputs.json 与 evidence；交回状态为 implemented，不自签独立验收。
