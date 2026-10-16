# 架构验收裁决：DASH-NURSE-BP-TREND-AUDIT-001（BP-TREND-001~004 升级 independently-accepted）

日期：2026-10-16。裁决人：当前架构 agent（用户授权自主决策）。

## 被裁决范围

DASH-NURSE-BP-TREND-001~004（护士台血压双值趋势图）。冻结契约＝任务包 `docs/engineering/task-packages/DASH-NURSE-BP-TREND-001.md` v1.0；口径源 nurse-bp-trend.md v1.0。实施：run `20261015-083429`（kimi-k3·DeepSeek Harness，用户按次指定）。

## 独立审计核对

- 审计 run：`docs/reference/audits/DASH-NURSE-BP-TREND-AUDIT-001/20261016-113103/`（audit-record-bp.json＋report.md＋input-manifest.json＋evidence/raw×16＋evidence/scripts×3）。执行模型：deepseek-v4.1-flash（goai 路由，DSH harness 独立审计子代理会话），与实施会话零共享上下文、模型不同，会话标识相异。
- 结论：**closed 4 / open 0 / probe_error 0**。独立复现：输入清单 9/9、隔离回归 44/44、独立反例探针 16/16（A1-A3/B1-B6/C1-C5/D2）、HTTP 探针 6h/24h/72h=12/48/144 且 space=real 503 无 points、全量 236/236、四门禁 exit 0。
- 架构机械补正一处（署名留档）：原记录 inputManifest/report/evidence 字段使用相对路径与「路径: 说明」混写，无法通过结构校验（requireFile 按仓库根解析）；补正为仓库相对路径并剥离说明文字，checks 结果与证据内容零改动（记录内 architectCorrection 字段注明）。
- 半途审计 run 20261015-090021/093807（kimi-k3，无必交产物）原样保留，不构成证据。

## 审计提交观察的裁决（1 项，记录性）

**列表/图表血压解析语义差异**：既有 `resolveVitalAbnormalFlags`（PHASE1 交付物）以宽松 parseInt 解析（如 `200x/80` 列表可能标异常），BP 趋势按冻结 BP3 严格整数/整数文法跳点。裁定＝两者各遵其冻结契约，均非缺陷、不重开任何已关闭项；登记为**规格对齐观察**，待用户裁定是否统一语义时另立切片（不自动实施、不进当前队列）。留档于本裁决与追踪历史。

## 裁决

- **DASH-NURSE-BP-TREND-001~004 升级 independently-accepted**（acceptedIds：上述四项全列）。
- 范围限定：护士台血压趋势本地演示切片；浏览器截图按常设裁定以程序化证据为准。
- 不升级 production-ready；不触发已关闭项重审。

## acceptedIds

- DASH-NURSE-BP-TREND-001
- DASH-NURSE-BP-TREND-002
- DASH-NURSE-BP-TREND-003
- DASH-NURSE-BP-TREND-004

## 裁决补记（2026-10-16，用户授权架构决策）

用户将挂起裁定授权架构方决策。**列表/图表血压解析语义：裁定不统一**——列表宽松解析（resolveVitalAbnormalFlags·parseInt）属 PHASE1 已独立验收语义，BP 趋势严格文法属 BP3 冻结契约，两者各遵其冻结规格、均非缺陷；差异仅在数据形态不良时显现，而当前引擎与夹具数据恒为良构（规范「整数/整数」串）。真实接入时数据质量契约由 OPEN-02/03 一并定义，届时如需统一解析语义另立切片，不在演示阶段重开任何已关闭语义。本观察就此记录性关闭，不改代码、不重审。

## 裁决补记二（2026-10-16，用户补充业务事实＋授权按 SPEC 决断）

用户补充确认业务事实：**没有量血压的设备**；并授权架构方按 SPEC 规范决断。据此固化：

1. **业务事实登记**：血压数据无设备来源——真实接入后血压恒无真实数据。现有架构已与此一致：真实设备数据表（health_monitor_data）不含血压列；血压仅存在于演示侧（仿真引擎＋共同库演示表 sim_vitals）；space=real 时血压趋势与其他真实未接入数据一致走 503 REAL_SOURCE_NOT_CONNECTED，不渲染任何演示值（已独立验收）。真实接入契约（OPEN-02/03）冻结时须显式声明「血压无真实来源，真实模式恒显示未接入/无数据」。
2. **解析语义裁定的规范依据（按 SPEC 决断）**：护士台列表异常标记语义由 nurse-station-phase1 v1.0（NA-003）冻结；血压趋势解析文法由 nurse-bp-trend v1.0（BP3）冻结。两份 SPEC 均未要求列表与图表解析同一，各自实现均符合其冻结规格＝均合规。叠加「无血压设备」事实：血压数据只存在于演示仿真，而演示数据格式恒为规范「整数/整数」串——两种读法在真实运行中永远读出相同结果，差异仅在假设性的不良数据下显现，无任何用户可感知影响。
3. **结论**：维持不统一的裁定（规范依据：两切片各遵其冻结 SPEC 且无跨面同一性要求）；除非未来出现血压数据源（如人工录入或新设备），不设统一切片。本补记为最终裁决。
