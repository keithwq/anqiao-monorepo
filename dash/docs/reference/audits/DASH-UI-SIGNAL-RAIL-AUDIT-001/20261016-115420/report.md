# DASH-UI-SIGNAL-RAIL 独立审计报告

- 审计任务包：`docs/engineering/task-packages/DASH-UI-SIGNAL-RAIL-001.md`
- 任务包版本：`DASH-UI-SIGNAL-RAIL-2026-10-15-v1.0`
- 审计 run-id：`20261016-115420`（Asia/Shanghai）
- auditSession：`DSH independent-audit sub-session; deepseek-v4.1-flash via goai route（parent session-155acb95-97e2-4188-83ac-5a10115c2bf1）`
- 实施会话：`GLM-5.3 实施会话 20261015-213904`
- 审计性质：独立、反例导向；与实施会话零共享上下文；不替实施方辩护

## 一、输入清单 SHA-256 独立复核

对 `docs/engineering/task-packages/DASH-UI-SIGNAL-RAIL-001.inputs.json` 的 8 项冻结输入独立重算（非转述），**8/8 一致**（一致 8，不一致 0）。逐项值见 `input-manifest.json`。冻结任务包、ui-design-language v1.1、hall-operations-overview v1.0、漂移存档均未漂移。

## 二、独立复核执行方式（效率优先、反例导向）

1. 读全部必读输入：AGENTS.md、任务包、ui-design-language v1.1、handoff 全目录（report/receipt/inputs.json/evidence）、hall-operations-overview v1.0。
2. 隔离测试：`npx vitest run tests/hall-signal-rail.test.ts` → **24/24 passed, exit 0**（本审计环境实跑）。
3. 源码独立复核：通读 `src/views/HallOperationsPerspective.vue`（2269 行，含模板/样式/纯函数），对照 §3 映射表逐格核对。
4. 独立机械扫描（自写 grep，非测试内嵌）：动画标记、hex 色、signal 选择器三份扫描，输出存 `evidence/scan-*.txt`。
5. 独立浏览器抽样（真实 Chrome + puppeteer-core，自写 probe 脚本 `evidence/scripts/audit-probe.mjs`，只写本审计目录）：七态 ×1920×1080、多视口中心偏差、移动自然流、运行期动画属性；输出 `evidence/audit-probe-results.json`。
6. 交付像素抽查脚本独立重跑：**36/36 passed**（15 状态点令牌色零偏差 + 21 截图有效性）。
7. 全量门禁实跑：`npm test`（236/236）、`npm run lint`（0 errors）、`npm run build`（成功）、`npm run progress -- --no-open`（exit 0，progress.json 前后哈希一致）。

## 三、五项验收结论

| 编号 | 结果 | 证据要点（均为本审计实跑/实测） |
|---|---|---|
| DASH-UI-SIGNAL-RAIL-001 渲染与字段来源 | **closed** | ready+demo 浏览器实测 label=CARE OS / LIVE SNAPSHOT＋三状态项（演示空间隔离/数据校验通过/窗口有效）＋等宽 SNAP://SIM-SNAPSHOT-…；字段只消费 state.status/space/snapshot?.snapshotId；SNAP://PENDING 兜底；无硬编码业务数值；hex 全文零命中 |
| DASH-UI-SIGNAL-RAIL-002 七态映射 | **closed** | 七态 ×1920×1080 浏览器抽样 7/7 通过，点色+文字同现；invalid-data 红点数据校验失败且无「校验通过」；expired 琥珀窗口已过期；not-connected 三项灰；ready@real 蓝点真实来源由 24 项隔离测试断言；pixel-check 15 采样点令牌色零偏差 |
| DASH-UI-SIGNAL-RAIL-003 无持续动画 | **closed** | 独立机械扫描：SignalRail 样式（L1375-1459）无 infinite/无 @keyframes/无 animation/无位移；运行期 animation-name=none、transition=border-color 0.2s ease-out；prefers-reduced-motion 归零块 L1450-1459 在位；模板无 signal-track/signal-progress；漂移存档的 signal-flow 未继承。**如实记录**：既有 loading 骨架 skeleton-sweep（L1580/1583，漂移存档亦含）为冻结既有构件，不计本包违规 |
| DASH-UI-SIGNAL-RAIL-004 版式不回归 | **closed** | 交付 diagnostics 21/21 独立核验一致；本审计 Chrome 实跑：1280/1366/1536 中心偏差 (0,0)/(6.1e-05,0)/(0,0) 均 ≤1px、无横向溢出；390/360 移动自然流（static、transform none、可垂直滚动、无横向裁切）；21 张截图非空；1920 全元素无重叠 |
| DASH-UI-SIGNAL-RAIL-005 门禁与令牌 | **closed** | 四门禁全部 exit 0（test 236/236、lint 0 errors、build 成功、progress exit 0 且 progress.json 未动）；独立全文 hex 扫描零命中；残留三行 CSS 已清理（仅正式实现/reduced-motion/移动适配三处存在）；变更面仅允许的两个业务文件 |

**结论：5/5 closed，0 open，0 probe_error。**

## 四、并发与差异如实说明（不构成本包 open）

- 当前 `src/views/HallOperationsPerspective.vue` SHA-256 = `92CC89F8…`，与实施 manifest `9A9C0A3D…841B` 不同。差异内容经源码核对为 `HallCruiseContainer` 巡航挂载（L98-99/L112-120/L1162-1166），属任务包预告的并发 **DASH-HALL-CRUISE-001** 在途编辑；按基线锚点比对，巡航差异不构成本包 open。SignalRail 相关实现（纯函数、模板、样式）按当前树独立复核通过。
- 测试文件 `tests/hall-signal-rail.test.ts` SHA-256 = `308F20B1…653F` 与实施基线一致。
- 全量门禁失败点：lint 8 warnings 全部位于 `src/features/hall-cruise/HallCruisePlaceholderPage.vue`（并发会话文件），0 errors；test/build/progress 全绿。已复跑一次并如实标注。
- progress.json 当前哈希 `60749D76…` 与实施时 `4FE160E8…` 不同，系并发会话进展（本审计运行前后哈希一致，未改动）。

## 五、需架构方裁决的问题清单

1. **lint 8 warnings 归属**（不阻断本包）：并发 cruise 文件 `HallCruisePlaceholderPage.vue` 存在 8 条 vue/singleline-html-element-content-newline warning（0 errors）。属后续巡航切片收尾范围，请架构方在 DASH-HALL-CRUISE-001 验收时跟踪。
2. **≤700px 滚动容器实现落点**（任务包已知项，report §六.2）：`.hall-stage-viewport` 视口高滚动容器为组件 scoped 样式实现；根因链（html/body/#app 高度锁定）在禁改文件 base.css/App.vue。本审计按 004 验收口径实测通过（自然流、无横向裁切、可滚动）；是否长期可接受请架构方裁决是否另开切片处理根因。
3. **既有 skeleton-sweep 动画**（记录项，非违规）：loading 骨架 `skeleton-sweep 1.8s linear infinite` 为 RESKIN 前既有构件（漂移存档亦含），未被 prefers-reduced-motion 归零块覆盖（归零块仅覆盖 signal-*）。属既有构件，若日后收紧 VIS-07/reduced-motion 全局口径需另开切片。

## 六、签收建议

- 五项验收证据充分且本审计独立复现（源码 + 测试 + 真实 Chrome 抽样 + 像素重跑），**建议签收本包五项为 closed，可支持 DASH-UI-SIGNAL-RAIL-001~005 状态升级依据**（最终 independently-accepted 升级仍由架构方裁决并回填 §6 字段）。
- 架构接收记录 `architecture-reception.md` 已存在（2026-10-15），与本审计独立结论一致，无冲突。

## 七、审计证据目录

`docs/reference/audits/DASH-UI-SIGNAL-RAIL-AUDIT-001/20261016-115420/`
- `input-manifest.json`、`report.md`、`audit-record-signal-rail.json`
- `evidence/`：gate-test-full.txt、gate-lint.txt、gate-build.txt、gate-progress.txt、audit-probe-results.json、audit-probe-log.txt、scan-animation.txt、scan-hex.txt、scan-signal-selectors.txt、screenshots/（8 张本审计截图）、scripts/audit-probe.mjs
