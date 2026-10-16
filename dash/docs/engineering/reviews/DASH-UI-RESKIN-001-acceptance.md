# DASH-UI-RESKIN-001 独立验收裁决

日期：2026-10-14。范围：DASH-UI-RESKIN-2026-10-13-v1.0「设计基线换肤＋设备生命周期命名对齐＋三项修正」本地演示切片，验收编号 DASH-UI-RESKIN-001~006。架构方核对独立执行、输入版本与全部范围后生成本裁决。

## 依据

- 独立审计（[audit-report.md](../reference/audits/DASH-UI-RESKIN-AUDIT-001/20261014-005800-grok-4.7-independent-audit/audit-report.md)）：Grok-4.7 独立会话，与 GLM 5.3 实施会话无共享上下文；六项全 closed（open 0 / probe_error 0），2 项 minor，无阻断/重要；独立端口、自编写探针、反例字节级恢复并哈希复核。
- [audit-record.json](../reference/audits/DASH-UI-RESKIN-AUDIT-001/20261014-005800-grok-4.7-independent-audit/audit-record.json)：kind=independent-audit，逐项证据为项目根相对路径且全部落盘；两个会话标识不同。
- 输入绑定：审计方独立重算 18 项冻结输入哈希，17 项与派发一致；唯一差异（final-acceptance.md）为架构方 LIMIT-003 补正所致，此前已裁定关闭。
- 实施交付与架构核对：[质量核对与裁定](DASH-UI-RESKIN-001-quality-check.md)、[第一轮接收核对](DASH-UI-RESKIN-001-receipt-check.md)（四处越权已全部回退，审计与架构复核确认工作树无残留）。

## 裁决

**将 DASH-UI-RESKIN-001~006 六项签收为 independently-accepted**，范围限定：本地演示切片的行为、命名对齐与程序化视觉证据。

**视觉审核（按用户常设裁定执行）**：001/002/004 的签收基于程序化证据（DOM 断言、像素 diff、令牌命中、零硬编码色），不做 AI 图像审核。用户 2026-10-14 常设裁定：**一律不做逐切片人工视觉审核，全部切片完成后由用户最后统一看一次**——逐切片视觉门禁就此解除（本切片即按放行处理），最终统一视觉核验作为商业交付前的一次性活动保留；此后若发现视觉问题，按新发现走修正流程，不回溯本次签收。

**OPEN-15 定向复核通过**：设备生命周期面板展示口径已对齐 v1.1 新 7 态（旧展示名零出现，9/10、10/12 算例不变），不推翻 DASH-HALL-DEVICE-001 既有六项签收；OPEN-15 的遗留动作就此闭环。

两项 minor 的处置：

| 发现 | 裁定 |
| --- | --- |
| F-01 0 值仍带异常色标 | 当前行为 **SPEC 合规**（0 越出冻结参考区间，黄色标识为冻结语义）；「0 属缺测/传感器异常而非体征异常」的口径细化留待真实接入切片定义数据质量语义时处理，本切片不改 |
| F-02 审计包 URL 笔误 | 架构方责任，已补正任务包文字（`/api/device-perspective`、`/api/nurse/bed-list` 为真实路由）；不影响审计结论 |

## 记录的限制与补正

- LIMIT-001（视觉未终审）：见上，硬限制。
- LIMIT-002（证据格式补正）：审计方硬编码色扫描日志为 0 命中空文件，进度工具拒收空证据。该扫描事实已经实施方、审计方、架构方三方独立复跑一致；属格式缺陷非证据缺口。架构方以署名 corroboration 文件（含命令/时间戳/0 命中结论）替换该引用并在 audit-record.json 留注，原空文件原样保留。为避免此类来回：自本裁决起，任务包必交日志一律要求"命令＋时间戳＋结论行"非空由构造保证。
- LIMIT-003（切换 401/403 两态本地无触发路径）：维持未验证，真实接入切片覆盖。
- LIMIT-004（GAP-OPS-01）：运营页入住率小样本保护未对齐指标字典（字典冻结晚于该切片验收），登记待修，纳入下一大厅切片。
- LIMIT-005（过程记录）：实施方第一轮交付曾有四处禁改区越权并已回退；事实存档，不影响本次签收（验收对象为回退后+补齐后的工作树，审计在其上独立复现通过）。

## 追踪挂接

- `auditRecord`：上述 audit-record.json；`acceptanceDecision`：本文件，acceptedIds = DASH-UI-RESKIN-001~006
- `auditEvidence`：audit-record.json、audit-report.md、本裁决文件
- 不升级 production-ready：视觉人工终审、真实 MySQL 接入（OPEN-02/03）、GAP-OPS-01 修复均未完成。
