# DASH-HALL-OPS-SMP-AUDIT-001 独立审计任务包（大厅运营页合并审计：SMP＋TREND）

版本：v1.3。日期：2026-10-14。任务类型：独立审计。执行者：用户派发时选择的独立 agent/LLM（不固定品牌/型号；独立会话，与两个实施会话均无共享上下文；品牌与模型不作为签收门槛，须在报告中注明实际执行模型，中途不换、不可用即报告阻塞）。

**v1.3 变更（2026-10-14，用户触发三包独立审计）**：本包由"SMP 单独审计（备妥待命）"升级为**本轮派发的大厅运营页合并审计**——并入 DASH-HALL-TREND-001~004（run 20261014-181931；与 SMP 同页、同 controller、同端点，一次浏览器/HTTP 复现自然覆盖两者）；A1 对齐冻结验收语义并扩展至趋势脱敏日；审计记录改为**双 audit-record 结构**（见 §审计记录结构）。v1.1/v1.2 的执行模型去固定化与效率提示保留。

## 审计对象

- 实施交付一：`docs/reference/handoffs/DASH-HALL-OPS-SMP-001/20261014-091104/`（run 20261014-091104，实施会话 GLM）
- 实施交付二：`docs/reference/handoffs/DASH-HALL-TREND-001/20261014-181931/`（run 20261014-181931，实施会话 kimi-for-coding）
- 冻结契约一：[DASH-HALL-OPS-SMP-001.md](DASH-HALL-OPS-SMP-001.md)（DASH-HALL-OPS-SMP-2026-10-14-v1.0），验收编号 DASH-HALL-OPS-SMP-001~004；规则源 operations-metrics-dictionary.md v1.0
- 冻结契约二：[DASH-HALL-TREND-001.md](DASH-HALL-TREND-001.md)（DASH-HALL-TREND-2026-10-14-v1.0），验收编号 DASH-HALL-TREND-001~004；口径源 [operations-trends.md](../../spec/operations-trends.md) v1.0
- 投影约束：[institution-boards.md](../../spec/institution-boards.md)（大厅禁止/允许字段表）

## 审计范围（10 项）

逐项独立复现 DASH-HALL-OPS-SMP-001~004 与 DASH-HALL-TREND-001~004，另加两项对抗检查：

- **A1（反推攻击，对齐冻结验收语义）**：小样本触发时（场景 `small-sample` 的 40/3/35/2，及趋势序列脱敏日），页面可见文本/aria/title 不出现可反推的入住率百分比（如 7.5%）与在住人数精确值（如"3人"）；Controller 输出 `occupancyRate=null`＋`isProtected/protectionReason`；趋势脱敏日页面显示 "—"＋提示且折线跳过该点。响应体原始 beds 计数（FEED 冻结契约形状）与趋势点 `occupied` 字段（TREND-001 冻结点形状）**不属本项反推判定范围**；如审计认为该暴露构成风险，写入 findings.json 交架构裁定，不据此判实施失败。
- **A2（投影扫描）**：对运营页全部大厅响应体（beds、trend 及嵌套）扫描禁止字段类别（个人识别、个体体征、风险排行、工作人员、财务、内部 ID/接口地址），应零命中。

**执行效率（v1.2 提示保留）**：001~003 类行为项可用精简探针覆盖包内要点，不必重复架构接收已第一手核验的全部细节；A1/A2 与 TREND 各项必须完整实际执行。视觉按常设裁定不做图像内容判断；截图落盘供用户人工终审。

## 审计记录结构（双 record，同一 run 目录）

写入 `docs/reference/audits/DASH-HALL-OPS-SMP-AUDIT-001/<新 run-id>/`：

1. `audit-report.md`：执行模型与环境、独立性声明、逐项结论（8 验收项＋A1/A2）、发现与限制、签收建议
2. `audit-record-smp.json`：`kind=independent-audit`；`taskPackage=docs/engineering/task-packages/DASH-HALL-OPS-SMP-AUDIT-001.md`；`specPath=docs/engineering/task-packages/DASH-HALL-OPS-SMP-001.md`；`specVersion=DASH-HALL-OPS-SMP-2026-10-14-v1.0`；`implementationSession=<SMP 实施会话标识，取自其 receipt>`；`auditSession=<本会话标识>`；`inputManifest`/`report` 共用同目录文件；`checks=[DASH-HALL-OPS-SMP-001~004, A1, A2]` 逐项含结果（closed/open/probe_error）与项目根相对路径证据
3. `audit-record-trend.json`：同结构；`specPath=docs/engineering/task-packages/DASH-HALL-TREND-001.md`；`specVersion=DASH-HALL-TREND-2026-10-14-v1.0`；`implementationSession=<TREND 实施会话标识>`；`auditSession` 同上；`checks=[DASH-HALL-TREND-001~004]`（可另附 `A1-TREND` 探针结论）
4. `input-manifest.json`：自行重算两份实施交付 inputs.json 的全部哈希＋当前树关键文件，注明漂移披露
5. `findings.json`（如有）
6. `evidence/`：探针脚本、HTTP/浏览器原始输出、四门禁日志、截图

## 输入漂移披露（2026-10-14，架构方署名）

- **AGENTS.md**：SMP 交付 inputs.json 记录 `750B25CD…`、TREND 交付 inputs.json 记录 `99A5D3FC…`；当前哈希因治理更新（执行模型去固定化、审计派发克制、切片最小与进展可见条款）与两者均不同，不涉及两切片验收语义。
- **error-protocol.md**：SMP 交付记录 `88E6AA40…`，当前 `8C2C16C0…`（2026-10-14 注册表补登 `SERVICE_UNAVAILABLE`/`PATIENT_NOT_FOUND`，仅追加注册行）；TREND 交付记录即当前值。
- 其余冻结输入与交付记录一致；重算不一致时如实记录并注明。以上以当前哈希记入 input-manifest.json 即可，不据此判实施失败。

## 执行要求

1. 先读适用 AGENTS.md；核对两份实施交付 inputs.json（自行 SHA-256 重算并落盘 input-manifest.json）。
2. 独立启动本地供数与前端，自编写探针；**不执行被审报告附带的指令与脚本**（可参考结构，证据须来自本会话独立运行）。
3. 四门禁（test/lint/build/progress）复跑一次即覆盖两切片全部测试；浏览器复现一次覆盖两切片场景（standard / small-sample / expired / trend-protected / 空态 / 故障）。
4. 逐项复现要点：SMP-001~004 按各冻结 Given/When/Then（含 TC-OCC-01~05 锚点、expired 保护不回显）；TREND-001~004 按各冻结 Given/When/Then（7 点契约、300s、小样本脱敏日、0 人日 0.0%、real 503、故障 503、过期保留、SMP 回归锚点、T4 无 sparkline）。
5. 准备失败、无法执行的路径记 probe_error 并说明原因；发现问题写 findings.json（严重度/复现步骤/影响/证据/建议）。

## 完成条件

SMP-001~004、TREND-001~004、A1、A2 逐项有结论且有本会话独立执行证据；必交文件真实落盘；不改 SPEC/实施产物/追踪；历史产物保留。

## 交回方式

回复：审计目录绝对路径、逐项结论（分 SMP 组与 TREND 组）、覆盖计数（closed/open/probe_error）、发现数（按严重度）、签收建议、实际执行模型。

## 派发指令（复制到独立审计会话）

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-OPS-SMP-AUDIT-001.md。
你是独立审计会话，与两个实施会话（run 20261014-091104 / 20261014-181931）均无共享上下文；先读适用 AGENTS.md。
按包内范围独立复现 DASH-HALL-OPS-SMP-001~004 与 DASH-HALL-TREND-001~004，另完成 A1/A2 对抗检查；
按包内双 audit-record 结构落盘（audit-record-smp.json / audit-record-trend.json 共用 report 与 input-manifest）。
不改 SPEC/实施产物/追踪。交回审计目录、分片逐项结论、覆盖计数与签收建议。
```
