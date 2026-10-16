# 大厅核心设备维度趋势口径

版本：DASH-DEVICE-TRENDS-2026-10-15-v1.0。状态：frozen（本地演示只读路径；真实投影待 OPEN-02/03）。依据：[大厅核心设备维度](hall-device-perspective.md) v1.1、[设备生命周期](device-lifecycle.md) v1.0、[指标字典](operations-metrics-dictionary.md) v1.0、[错误协议](error-protocol.md) v1.0、[数据隔离模型](data-isolation-model.md)。

## 一、适用范围

- 大厅「核心设备」维度，在既有「运行与数据质量」卡内增加“近 7 日”微型页签。
- 默认页签继续展示既有当日运行/质量 MetricRow；切换至“近 7 日”后展示在线率与采样量两条独立 SVG 折线。
- 本切片不启用 KPI 卡迷你趋势线、环比数值、预测或设备明细下钻；不改变生命周期、告警与既有当日指标。
- 设备维度趋势不是个体体征趋势，不展示姓名、床号、个体体征或风险排行。

## 二、口径条款（DT1~DT5，2026-10-15 冻结）

| ID | 条款 | 冻结值 | 说明 |
| --- | --- | --- | --- |
| DT1 | 时间窗口/日切 | **近 7 个自然日**（D-6…D-0，Asia/Shanghai 日切），按日聚合；D-0 为快照所在机构自然日 | 与运营趋势窗口一致；机构时区由真实契约另行确认，凯健演示固定 Asia/Shanghai |
| DT2 | 在线率 | 每日在线设备数 / 每日应在线设备数；应在线集合为 `pending_install`、`installed_unverified`、`verified`、`sampling`、`suspended`；每日“在线”定义为该日快照时刻前 5 分钟内有心跳 | 不把 gifted/decommissioned 计入分母；分母为 0 时该点为 `null`，界面显示“—” |
| DT3 | 采样量 | 每日有效观察记录总次数，仅统计当日处于 `sampling` 且通过质量阈值的记录；不以设备数代替次数，不把心跳计为采样 | 跨自然日归属按观察发生时刻；质量阈值由指标字典/后台契约提供，演示采用确定性合成 |
| DT4 | 缺失与迟到 | 演示不回溯改写已生成历史点；无有效设备/分母为 0 的在线率点为 `null`，无采样记录的采样量点为 `0`，整条序列均无有效值时显示“暂无趋势数据” | 设备指标不触发人数小样本保护；不得把缺失静默填成在线或采样 |
| DT5 | 来源与呈现 | 演示使用固定公式/固定表的确定性序列；真实空间仍为 `503 REAL_SOURCE_NOT_CONNECTED`，真实投影、迟到修正规则和订阅推送待 OPEN-02/03 | 只在趋势页签显示主图；不启用 KPI sparkline/环比 |

## 三、数据与展示契约

- 设备快照沿用 `schemaVersion: 'hall-device/1'`、`generatedAt`、`validUntil`；新增 `trend: { window: '7d', points: [{date, onlineRate, samplingCount}], generatedAt, validUntil }`。
- `points` 恰 7 个，按日期从旧到新排列；`onlineRate` 为 `number | null`（0…1），`samplingCount` 为非负整数或 `null`。正常演示两条序列均有值。
- 快照有效期继续为 `validUntil = generatedAt + 300s`；过期时保留已读趋势并显示“快照已过期”，不静默清空或刷新为演示值。
- 设备趋势请求/快照故障返回 `503 SERVICE_UNAVAILABLE`；`space=real` 返回 `503 REAL_SOURCE_NOT_CONNECTED`，响应不含趋势点；非法请求沿用 `INVALID_REQUEST`。
- 面板标签必须同时说明“近 7 日”、单位（在线率/次）和来源空间；状态视觉继承大厅 loading/empty/error/expired/not-connected/demo 语义。
- 趋势页签并入现有「运行与数据质量」卡，不增加新的顶层网格行，不改变已验收的 KPI、生命周期、告警与健康速览版式。

## 四、约束与禁止

1. 设备数量本身不触发 5 人小样本保护；不得将设备趋势错误显示为“人数不足”。
2. 不把心跳、历史采样设备数或最后一次采样时间冒充采样量。
3. 不把 `verified`/`suspended` 的历史记录计为当日有效采样；非 `sampling` 状态不产生有效采样分子。
4. 不在浏览器遍历设备明细自行聚合；趋势由后台快照或演示供数计算，前端只渲染。
5. 不新增图表库依赖；使用 SVG 主图，默认无持续动画，遵守 1920×1080/1280×720 版式与现有令牌。
6. 不接入真实 MySQL、硬件云、设备直连或未经冻结的 saas 接口。

## 五、验收编号

### DASH-HALL-DEVICE-TREND-001
趋势随设备快照返回，7 点、DT2/DT3 公式、快照有效期与双序列渲染正确。

### DASH-HALL-DEVICE-TREND-002
分母为 0/无采样/全空边界正确；设备指标不触发人数小样本保护。

### DASH-HALL-DEVICE-TREND-003
真实未接入、供数故障、过期、演示/真实隔离与禁止字段契约正确。

### DASH-HALL-DEVICE-TREND-004
页签并入运行与数据质量卡，既有设备指标、告警、生命周期、切换与工程门禁不回退。

## 六、后续延后

- 真实设备趋势投影、迟到数据回填、机构时区配置与 saas vitals/device-binding 公共接口，随 OPEN-02/03 另行冻结。
- 设备明细下钻、地图、个体体征趋势与导出不属于本切片。
