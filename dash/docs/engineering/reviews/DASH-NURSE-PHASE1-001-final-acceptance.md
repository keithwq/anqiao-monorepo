# DASH-NURSE-PHASE1-001 最终验收裁决

日期：2026-10-13。范围：DASH-NURSE-PHASE1-2026-01-15-v1.0「护士台对象定位与观察展示」本地演示只读切片，验收编号 DASH-NURSE-001~008。架构方核对独立执行、输入版本与全部范围后生成本裁决，不替代独立复现。

## 与前序裁决的关系（取代声明）

[DASH-NURSE-PHASE1-001-acceptance.md](DASH-NURSE-PHASE1-001-acceptance.md)（下称"前序裁决"）在独立审计完成之前，依据实施质量核对直接签收八项。该裁决签署时缺少结构化独立审计记录，不符合 [证据状态契约](../spec/delivery-evidence.md) 的升级门槛（independently-accepted 须具备 auditRecord、逐项 closed 与架构裁决三者），属于超前签收；且其"更新进度工具"的收尾动作未执行，追踪层从未实际升级。

独立审计现已实际执行完成（GLM-5.3 High，run `20261013-160101`，八项全部 closed）。本文件依据该独立证据作出最终裁决，**取代前序裁决**；前序裁决文件保留原状作历史记录。本切片的 independently-accepted 状态自本裁决与追踪挂接完成起生效，不溯及前序裁决的签署时间。

## 依据

- 独立审计报告：[audit-report.md](../reference/audits/DASH-NURSE-PHASE1-AUDIT-001/20261013-160101-glm-5.3-high-independent-audit/audit-report.md)——八项验收逐项 closed（open 0 / probe_error 0），findings 0 阻断 / 0 重要 / 3 轻微，签收建议 independently-accepted。
- 结构化审计记录：[audit-record.json](../reference/audits/DASH-NURSE-PHASE1-AUDIT-001/20261013-160101-glm-5.3-high-independent-audit/audit-record.json)——kind=independent-audit；审计会话 `20261013-160101-glm-5.3-high-independent-audit` 与实施会话 `gemini-3.8-flash-20261013-140000` 明确不同；逐项 evidence 引用本 run 内实际落盘的独立探针原始产物。
- 独立执行证据：审计会话自编写的 4 个探针脚本（HTTP 40 断言、浏览器 43+5 断言、反例 17/18、截图像素核验），原始 HTTP/浏览器结果、8 张独立截图、lint/test/build/progress 日志（均退出码 0），全部落盘于该 run 的 `evidence/`。
- 输入绑定：审计会话独立重算全部输入 SHA-256 并落盘 `input-manifest.json`，与实施报告声明一致。
- 实施交付：[report.md](../reference/handoffs/DASH-NURSE-PHASE1-001/20261013-140000/report.md)、[receipt.md](../reference/handoffs/DASH-NURSE-PHASE1-001/20261013-140000/receipt.md)（20261013-140000，声明 implemented 不自签）。

## 裁决

**将 DASH-NURSE-001~008 八项签收为 independently-accepted**，限定范围为本冻结本地演示只读切片（床位列表/对象定位/观察展示、未绑定/过期/空床/供数故障/演示与真实隔离边界）。签收不代表真实 MySQL 接入、授权模型或生产就绪。

三项轻微发现按"集中一次修正、不单独触发重审"规则裁定：

| 发现 | 裁定 | 去向 |
| --- | --- | --- |
| F-01 空态文案与 SPEC「暂无床位数据」不一致 | 成立，属实现偏差；实现对齐 SPEC（搜索无结果场景可保留"无匹配的床位记录"） | 并入 DASH-UI-RESKIN-001 修正项 |
| F-02 `?bed=999` 静默回退选中首床 | SPEC 未定义该路径。架构裁定：**URL bed 参数指向不存在床位时，工作区显示"床位不存在或已移除"空态，不静默选中其他床位**（URL 所指与展示对象不一致在工作台场景有误导风险）。该行为定义随本裁决生效，SPEC 文本随下一护士台切片版本补记 | 并入 DASH-UI-RESKIN-001 修正项 |
| F-03 体温 0 因 falsy 判断渲染为"-" | 成立，属边界渲染瑕疵；改为 null/undefined 判断 | 并入 DASH-UI-RESKIN-001 修正项 |

## 记录的限制（不阻塞签收）

- LIMIT-001（截图未经人眼/多模态目视）：执行模型无图像输入能力，以 DOM 断言时点截图 + 逐像素采样核验（尺寸 1920×1080、互不相同、非空白）替代，审计已如实声明。视觉同屏对比验收由换肤切片（ui-design-language §6.2）承担。
- LIMIT-002（审计范围限本地演示切片）：真实 MySQL、工作人员授权、写路径（NA-004~008）均未验证，维持未验证状态。
- LIMIT-003（审计记录元数据补正）：audit-record.json 的 `specVersion` 原为缩写 "v1.0"，由架构方按冻结版本全名 `DASH-NURSE-PHASE1-2026-01-15-v1.0` 补正；`checks[].evidence` 原为 run 目录相对路径，同日统一补正为项目根相对路径。两次补正均在记录内留注，不改变任何审计结论与证据文件本体。
- LIMIT-004（流程偏差）：审计任务包引用的 `DASH-NURSE-PHASE1-AUDIT-001.inputs.json` 派发时缺失；审计会话以 run 内独立计算的 `input-manifest.json` 补齐，哈希与实施声明一致。后续审计包派发前由架构方先生成 inputs 清单。
- 前次审计 run `20261013-154735`（仅 inputs.json、无报告/记录）原样保留，按证据契约为未完成审计，不构成签收证据。
- 审计报告第五节"其他观察"（NA-002 切换提示保留交互的表述歧义、演示台账 21 张覆盖 SPEC 最低 20 张）经核对不构成验收问题；NA-002 提示文案随下一护士台切片明确。

## 追踪挂接

- `auditRecord`：上述 audit-record.json
- `acceptanceDecision`：本文件，acceptedIds = DASH-NURSE-001~008
- `auditEvidence`：audit-record.json、audit-report.md、本裁决文件
- 同步动作：progress.json 将护士台切片纳入追踪（specPaths/frozenSpecs/acceptanceStates）；编号撞号治理（institution-boards 写路径两条改称 DASH-NURSE-OP-001/002）见该文件编号口径补正。
