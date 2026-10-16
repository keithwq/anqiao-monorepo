# DASH-NURSE-PHASE2-001 验收裁决

日期：2026-10-14。裁决人：架构方（当前架构 agent）。依据：[证据状态契约](../../spec/delivery-evidence.md)、[交接协议](../agent-handoff.md)、独立审计记录与逐项证据。

## 裁决对象

- **实施交付**：run `20261014-131900`（执行模型 GLM-5.3，用户按次选择）。任务包 DASH-NURSE-PHASE2-001-2026-10-14-v1.1；冻结 SPEC DASH-NURSE-PHASE2-2026-10-14-v1.0（[nurse-station-phase2.md](../../spec/nurse-station-phase2.md)）；验收编号 DASH-NURSE-HIST-001~006。
- **独立审计**：run `20261014-140525-claude-independent-audit`（执行模型 Claude，用户按次选择；用户直接派发，无专用审计包，范围以实施包冻结验收为准——按效率规则采信）。

## 架构方核对（第一手，2026-10-14）

1. **实施必交产物**：report.md、receipt.md、inputs.json＋evidence/（初始红、中间红、四门禁输出、浏览器验证 JSON＋脚本、确定性生成器、7 张截图）——存在非空。
2. **前置哈希**：17/17（8 冻结输入＋9 基线工作区，与派发 manifest 逐项一致；AGENTS.md 为当日治理更新后哈希 99A5D3FC…，与实施时点一致）。
3. **测试先行三段红→绿**：1 failed suite/60 passed（组件缺失导入失败）→ 13 failed/61 passed（端点未实现，失败面恰为本包行为面）→ **74/74**。
4. **审计后架构复跑**：四门禁（15:41）全部退出码 0；哈希核验 **20/20**（8 冻结＋6 不得修改文件＋6 实施文件）与当时工作树一致。
5. **审计产物**：audit-record.json（契约结构完整：双会话标识、input-manifest、六项 checks 各带独立证据路径）、audit-report.md、findings.json、evidence/（3 个独立探针脚本、4 份 raw 输出、7 张截图）——存在非空。
6. **独立性核对**：实施会话 `20261014-131900-glm-5.3` 与审计会话 `20261014-140525-claude-independent-audit` 由用户分头派发；审计声明未执行被审脚本、探针独立编写（与实施者验证脚本不同源）、服务独立启动、截图独立生成。按证据契约「字符串不同本身不能证明独立」，架构方核对上述独立性特征后采信。

## 逐项确认

DASH-NURSE-HIST-001~006 六项 **closed**，逐项证据为本审计会话独立执行（含：数据层 2160/2160 确定性重算、space=real 45 组合反例、8 种非法 range 扩充、故障重试闭环补强、HTTP 方法守卫、路径注入、L6 构建产物扫描、四门禁独立复现）。

## 裁决

**DASH-NURSE-HIST-001、002、003、004、005、006 升级为 independently-accepted**（限定本地演示、只读路径切片）。production-ready 前置不变：真实接入证据、生产条件、视觉用户统一人工终审。

## Findings 处置（F-01~F-04 集中补正，2026-10-14）

| ID | 裁定与处置 |
| --- | --- |
| F-01 | nurse-station-phase2.md「400 `INVALID_PARAM`」系笔误，就地补正为错误协议注册表既有 `INVALID_REQUEST`（仅措辞不改语义，版本沿用 v1.0）。文件哈希 0471776F… → F802DB8D…；原哈希留存于各历史 manifest，不追改。 |
| F-02 | 裁定：冻结 SPEC 无「最近点对齐」要求，数据确定性经审计独立重算 2160/2160 成立，**无需重生成数据文件**。报告 §4-3 两处不实表述（最近点对齐声明、参数 p 语义）以架构方署名补正附记修正（report.md §8，原文保留不删改）。 |
| F-03 | 错误码注册表补登 `SERVICE_UNAVAILABLE`（503 供数故障，Phase 1 起在用）；架构方核验时追加补登同类欠账 `PATIENT_NOT_FOUND`（404，Phase 1 起在用，审计报告引用但未标为缺口）。注册表仅追加两行，error-protocol.md 哈希 88E6AA40… → 8C2C16C0…；该漂移已向 SMP 审计包（DASH-HALL-OPS-SMP-AUDIT-001）披露——对 SMP 冻结范围无语义变化。 |
| F-04 | PatientWorkspace.vue 过时预告文案补正：历史观察趋势卡 tag「Phase 2 · 待实施」→「趋势图表 · 后续切片」并同步描述；同款过时 tag 的本班待办队列卡一并补正为「待 saas 业务契约 · 暂缓」。组件哈希 561B61AB… → 4BAACD38…，属审计后文案补正漂移（RESKIN 审计后漂移同例），补正后四门禁复验全绿（74/74、lint 0、build exit 0，16:04）。 |

## 口径裁定（实施者假设 §2-2）

「12 个有观察对象」按**超集读法覆盖 15 个** `hasObservation=true` 对象成立：Phase 1 实际基线中告警对象同时有观察；若排除 P004/P005/P018 将与 SPEC「2 个异常体征对象异常点在历史中延续可辨」条款冲突；超集满足任一读法，数据文件不变。

## 范围外观察处置

- **OBS-01**：构建产物含静态文案「凯健（苏州）养老院」（NurseStation.vue:229、HallDevicePerspective.vue:158，Phase 1/更早引入）与隔离模型 L6 字面存在张力——挂 [OPEN-04](../open-decisions.md) 随隔离切片统一裁定；前端 bundle 无任何演示/真实业务数据（DEMO-P001 零命中）。
- **OBS-02**：space 非 real 值按 demo 供数为 Phase 1 已验收口径，与 OPEN-03（L3 会话路由）追踪一致，无需动作。
- **OBS-03**：本机 5173 遗留 vite 进程（PID 19100）知悉，未处置（未知会话，不擅杀）。

## 限制

1. 本裁决限定本地演示、只读路径；真实 MySQL 联调、身份宿主、生产条件未验证（OPEN-01/02/03/09 约束不变）。
2. 视觉按用户 2026-10-14 常设裁定以程序化证据为准，挂最终统一人工核验；本轮实施与审计执行模型均无图像输入能力，截图未做 AI 目验。
3. 本次审计为用户直接派发（无专用审计包）；按效率规则采信。后续同类情形在审计克制原则下由架构方按需出包固定范围与证据要求。
4. 本次补正涉及的文件哈希变化（nurse-station-phase2.md、error-protocol.md、PatientWorkspace.vue）均记录于本裁决；各交付/审计 manifest 中的原哈希为历史记录，不追改。
