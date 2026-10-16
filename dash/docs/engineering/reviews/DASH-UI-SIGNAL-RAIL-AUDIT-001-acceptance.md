# 架构验收裁决：DASH-UI-SIGNAL-RAIL-AUDIT-001（SIGNAL-RAIL-001~005 升级 independently-accepted）

日期：2026-10-16。裁决人：当前架构 agent（用户授权自主决策）。

## 被裁决范围

DASH-UI-SIGNAL-RAIL-001~005（大厅运行信号轨合规复活）。冻结契约＝任务包 `docs/engineering/task-packages/DASH-UI-SIGNAL-RAIL-001.md` v1.0；设计基线 ui-design-language.md v1.1 §3/§4.1/§2.3。实施：run `20261015-213904`（GLM-5.3，用户按次指定）。

## 独立审计核对

- 审计 run：`docs/reference/audits/DASH-UI-SIGNAL-RAIL-AUDIT-001/20261016-115420/`（audit-record-signal-rail.json＋report.md＋input-manifest.json＋evidence/：四门禁原始输出、3 份机械扫描、独立 Chrome probe 结果、8 张独立截图）。执行模型：deepseek-v4.1-flash（goai 路由，DSH harness 独立审计子代理会话），与实施会话零共享上下文、模型不同，会话标识相异。
- 结论：**closed 5 / open 0 / probe_error 0**，全部为独立执行证据（源码通读＋隔离 24/24＋真实 Chrome 七态抽样 7/7＋多视口几何＋运行期动画属性读取＋像素脚本独立重跑 36/36＋四门禁实跑 exit 0）。
- 架构机械补正一处（署名留档）：原记录 inputManifest/report 为相对路径、checks.evidence 为描述文本而非文件路径，无法通过结构校验；补正为仓库相对路径并把原描述完整保留于各 check 的 note 字段，checks 结果与证据内容零改动（记录内 architectCorrection 字段注明）。
- 并发甄别核可：当前视图哈希 92CC89F8 ≠ 实施基线 9A9C0A3D，差异为在途 CRUISE-001 巡航挂载（任务包预告的并发），审计已按当前树独立复核 SignalRail 部分全通过——不构成本包 open，与架构接收时的归属甄别一致。

## 审计提交问题的裁决（3 项，均不阻断）

1. **lint 8 warnings 归属 cruise 文件**：裁定＝归属 DASH-HALL-CRUISE-001（已在 CRUISE 接收记录 §四.2 留档），由巡航链合并审计跟踪；0 errors 非阻断，可由后续任一触及该文件的切片顺手 `--fix`。
2. **≤700px 滚动容器落点**：组件 scoped 样式实现（任务包已知项、行为经本审计独立复核正确）；根因链在禁改文件（base.css/App.vue）。裁定＝维持组件内实现；根因修复登记为 UI 技术债候选（与 .d.mts 类型声明缺口、skeleton-sweep reduced-motion 覆盖合并为一个候选清理切片），待用户示意后另行冻结派发，不自动实施。
3. **既有 skeleton-sweep 未被 reduced-motion 覆盖**：RESKIN 前冻结既有构件、漂移存档亦含，本审计如实记录不计违规。裁定＝留档；若收紧全局动效口径属 ui-design-language 版本升级，待用户裁定后另立切片。

## 裁决

- **DASH-UI-SIGNAL-RAIL-001~005 升级 independently-accepted**（acceptedIds：上述五项全列）。
- 范围限定：大厅运营维度信号轨构件（演示路径）；视觉按常设裁定以程序化证据为准。
- 不升级 production-ready；不触发已关闭项重审。

## acceptedIds

- DASH-UI-SIGNAL-RAIL-001
- DASH-UI-SIGNAL-RAIL-002
- DASH-UI-SIGNAL-RAIL-003
- DASH-UI-SIGNAL-RAIL-004
- DASH-UI-SIGNAL-RAIL-005
