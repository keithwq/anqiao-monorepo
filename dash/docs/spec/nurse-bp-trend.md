# 护士台血压双值趋势图口径

版本：DASH-NURSE-BP-TREND-2026-10-15-v1.0。状态：frozen（本地演示只读路径）。依据：[nurse-vital-trend.md](nurse-vital-trend.md) v1.0、[nurse-station-phase2.md](nurse-station-phase2.md) v1.0、[error-protocol.md](error-protocol.md)、[data-isolation-model.md](data-isolation-model.md)。

## 一、范围

在护士台对象工作区「历史观察」页签既有体征趋势区域内，增加收缩压/舒张压两条独立 SVG 折线。复用既有 `observation-history` 端点、6h/24h/72h 范围选择器、快照与状态契约；不新增服务端接口、不改变列表、不触碰护士台写路径。

## 二、口径（BP1~BP5）

| ID | 冻结值 |
|---|---|
| BP1 指标集 | 从 `bloodPressure` 的 `systolic/diastolic` 字符串解析两条序列；单位 mmHg；各自独立值域与图例 |
| BP2 窗口/采样 | 复用 6h/24h/72h；点数分别 12/48/144；原始点直绘，左旧右新，不聚合/平滑/插值 |
| BP3 缺失/解析 | null、空串、非 `整数/整数`、单值或非法数值均按无值处理；对应点跳过且不连线；列表原值不改 |
| BP4 异常 | 复用 `resolveVitalAbnormalFlags` 的血压规则（收缩压 <90 或 >140，舒张压 <60 或 >90）；仅视觉提示，不作医学诊断 |
| BP5 状态/来源 | 继承历史页：未绑定/无采样无图，故障清空，过期保留图表并标注，切床随动；space=real 仍503，不渲染演示值；不适用大厅5人保护 |

## 三、禁止与不变量

- 只修改历史页趋势展示，不改变列表、范围选择、加载、错误文案或既有三项体征图。
- 不新增图表库、端点、服务端/数据文件；使用 SVG 与既有几何纯函数模式。
- 实施后 DASH-NURSE-HIST-001~006、DASH-NURSE-TREND-001~004 必须回归通过。

## 四、验收编号

### DASH-NURSE-BP-TREND-001
两条独立 SVG 收缩压/舒张压趋势正确解析、点数/正序/值域/单位正确，列表与图表同源。

### DASH-NURSE-BP-TREND-002
6h/24h/72h 联动为12/48/144点，无残留旧序列；非法血压值跳点不连线。

### DASH-NURSE-BP-TREND-003
异常标记、null/空态/故障/过期/切床/真实未接入状态契约正确，既有三项趋势不回退。

### DASH-NURSE-BP-TREND-004
HIST 与 NURSE-TREND 回归及 npm test/lint/build/progress 门禁全绿。
