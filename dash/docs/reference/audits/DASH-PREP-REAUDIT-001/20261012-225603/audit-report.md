# DASH-PREP-REAUDIT-001：Gemini 修订版独立复审报告（Kimi Code）

- **复审包**：`DASH-PREP-REAUDIT-001` v1.0
- **执行者**：Kimi Code（独立审计会话，与被审修订/补正会话隔离）
- **执行时间**：2026-10-12T22:41:43+08:00 起（本轮实际观察窗口，至产物落盘）
- **run-id**：`20261012-225603`
- **被审版本**：
  - Gemini 修订：`docs/reference/handoffs/DASH-PREP-001/20261012-212200/`（report/mapping/evidence/receipt/revision-response，5 份）
  - Kimi 补正：`docs/reference/audits/DASH-PREP-AUDIT-001/20261012-214250/`（addendum/reconciliation/findings/audit-evidence，4 份）
- **范围**：准备报告准确性及审计补正一致性复审；不属于业务或真实联调验收。

---

## 一、对象绑定与方法

1. **输入绑定**：`DASH-PREP-REAUDIT-001.inputs.json` 列 27 项绑定文件全部独立复算 SHA-256，**27/27 一致**（含原准备包、原审计包、修订包、补正包、接收记录、新旧被审五份与补正四份）。
2. **源码快照**：`sourceSnapshots` 31 条逐一对照当前磁盘哈希——**31/31 与 currentSha256 一致**；其中 30 条与 Gemini 记录（reportedSha256）一致，唯一例外 `EVID-SAAS-ADMISSION-ROUTES`（`admission-http-routes.js`）记录 `2B705024…`、当前 `84BD1850…`，快照已标 `driftAtDispatch: true`。详见 §四。
3. **工作树**：`git rev-parse --show-toplevel` = `D:/Project/中科安樵`；`git status --short -- . ../saas ../anqiao-console` 仍 20 条，与修订收据记录一致（saas/dash 整体未跟踪，anqiao-console 12 改 6 新）。
4. **结构校验**（node 只读脚本）：修订版 mapping 16 行、evidence 31 条、revision-response 10 项。31 证据 ID 唯一、SHA-256 全为 64 位大写十六进制；report.md 引用 30 个唯一 EVID 全部存在于 evidence.json；**mapping+report 合计引用 31/31 条证据，无孤儿证据**（F-10 目标达成）。
5. **时间与模型**：Gemini 修订自述 21:15:49–21:32:00（report L8 与 receipt L10 一致）；本轮观察从 22:41:43 开始。模型"Gemini 3.8 Flash (High)/Antigravity"为自述，本地无法独立证实（保留为受控自述）。

## 二、覆盖计数（由 reconciliation 明细逐条得出）

| 对象 | 总数 | closed | open | probe_error |
| --- | --- | --- | --- | --- |
| 修订响应 F-01~10 | 10 | 10 | 0 | 0 |
| mapping 行 | 16 | 16 | 0 | 0 |
| evidence 条 | 31 | 30 | 0 | 1 |
| 报告主要断言 | 41 | 41 | 0 | 0 |

- evidence 唯一 open/probe：`EVID-SAAS-ADMISSION-ROUTES`（历史哈希不可重放，probe_error；当前源码路由语义独立复核成立，见 §四）。
- 明细逐条见 `reconciliation.json`；`summary` 由条目计数得出，无凑数。

## 三、F-01~10 逐项结果（对照 revision-response）

| 发现 | 响应状态 | 复审结果 | 独立证据 |
| --- | --- | --- | --- |
| F-01 高 | addressed | **closed**：§五 OPEN 表与冻结 open-decisions.md v0.4 严格对齐（OPEN-01~09/12/13 名称/阻塞/关闭条件逐项一致）；OPEN-10/11 关闭保持；专用密码管理归位 OPEN-13；"旧大屏资产"移出 OPEN 表（§六仅作参考物料）；OPEN-06/08/09 明确标注未覆盖；"本地源码现状不能关闭任何 OPEN"声明在案 | R-A39 等；open-decisions.md 哈希 9D6C84C3… 一致 |
| F-02 高 | addressed | **closed**：publicEntry 更正为 `POST /v1/auth/switch`（index.js:1772-1774），`handleTenantSwitch` 定义 L561-606；复核 L569 白名单校验、L575-576 跨机构 403、新 JWT + permissions 重下发均属实 | R-A13；index.js L561-606/1772 |
| F-03 高 | addressed | **closed**：端点拆分正确（GET /v1/org/users L1810 守卫 user:manage；GET/POST /v1/admin/users L1968/1982；PATCH/DELETE /v1/admin/users/:username L2019/2044，均 isAllocator=canAllocateUsers(su)）；deleteSaaSUser 置 saas_users.is_active=0（db.js L387-401，SQLite/MySQL 双分支）；verifyToken（L384-409）不查库、无黑名单，8h TTL 内停用不即时失效——表述成立 | R-A35；index.js L1808-2051、db.js L387-401 |
| F-04 中 | addressed | **closed**：actionWorkOrder 实际授权 `assertPerm(ctx,'supervision:operate')`（ltc.js:4169），`work_order.action`（L4211）为审计事件串；ltc.js 全哈希 `CEAC843222C3BCB17325F87D3023356D278D56EBE5C01F9C98572767C6367B87`（5682 行）与当前一致 | R-A20；ltc.js L4168-4214 |
| F-05 中 | addressed | **closed**：evidence 拆分 SQLite（L82-140，payload TEXT）/MySQL（L174-245，MEDIUMTEXT）/device-registry（L403-428，仅 mysql 分支）三份；db.js 实读一致；MEDIUMTEXT 不再以 SQLite DDL 段支撑 | R-A17/22/27/31；db.js 双 DDL |
| F-06 中 | addressed | **closed**：TENANT_CONFIGS 纯内存（seed.js:1233）成立；持久表完整列出（saas_users/perm_groups/accounts/tenant_alerts/ltc_state/tenant_vitals/public_leads/+MySQL device_registry），删除"仅两表"过度概括 | R-A14；seed.js L1233、db.js DDL |
| F-07 中 | addressed | **closed**："静默回退"更正为"日志化回退"：loadAllTenantAlerts 两分支（db.js L544/L562）均 console.error 后返回空、调用端回退 seed；报告另保留"真实/演示隔离仍受威胁"与运行可观测性未验证边界 | R-A38；db.js L528-565 |
| F-08 低 | addressed | **closed**：公屏放行门控=isScreenPublicGet（L1555-1571）；X-Screen-Tenant 仅 isSuqianScreenRequest（L1513-1523）选身份口味；错配会话在 L1762-1764 置 authPayload=null——均与源码一致，措辞已修正 | R-A16；index.js L1495-1571 |
| F-09 低 | addressed | **closed（含自述限制）**：旧时间差异保留并注明历史未知；本轮报告 L8 与收据 L10 统一为 21:15:49–21:32:00；模型来源按收据自述记录，不以 mtime 冒充 | R-A41；report L8/receipt L10 |
| F-10 低 | addressed | **closed**：EVID-SAAS-APP 已补进 mapping row[0]/row[2]；EVID-SAAS-ENTRY/HTTP 在 report §一.2 作基准留档引用；31/31 证据有引用点，无悬空 | R-F10 结构核对 |

## 四、admission-http-routes.js 源码变化处理（任务包第 4 步）

- **时间线**：Gemini 修订自述 21:15:49–21:32:00，evidence observedAt=21:22:00；原准备（20:25）与原审计（20:53-20:58）记录一致为 `2B705024…`/351 行；本轮实读 418 行、`84BD18506C24BC9249BF1F46F631085A81035E7186DFF97E796C914F6C4F66EA`，文件 mtime=**2026-10-12 21:34:28**，晚于修订窗口结束（21:32:00）。
- **判定**：修改发生在 Gemini 修订之后、本轮复审之前；未见该文件任何历史副本/备份可读取（全盘 find 无 .bak/副本，saas 目录整体未跟踪、无 git 历史），**无法重建 2B705024 版本的原始内容**。
- **结论**：`EVID-SAAS-ADMISSION-ROUTES`（新 evidence.json 同 ID）标 **probe_error**——该条证据记录的历史哈希/行号（L26-297/2B705024）不可重放；当前变化本身**不证明** Gemini 历史记录虚假（其观察时点早于 mtime，且与原准备/原审计三处记录一致）。
- **当前源码事实（独立复核）**：418 行版本中入住路由全部仍在（GET /room-state L38、GET /reservations L51、GET /beds L64、POST /reservations L145、expire-overdue L180、reservations/{id} L207、cancel L222、reserve-bed L242、release-bed L269、checkins L289、admissions/{id} L350），`admission:read/reserve/checkin` 授权链与 dispatcher 装配未受影响；映射 row[2]/断言 A-09/A-32 按当前锚点复核成立。
- **需 Gemini 更新**：将 EVID-SAAS-ADMISSION-ROUTES 的 sha256/行号刷新为当前 418 行版本，或注明记录时点快照；被审 mapping/report 无需改结论，仅证据元数据需随源码刷新。

## 五、审计补正（20261012-214250）一致性复核

1. **覆盖计数**：补正 reconciliation coverage=41/34/7/0，与本轮从明细重数一致；mapping 16/12/4/0、evidence 24/22/2/0 一致。✓
2. **AE-01 修正**：补正 add-01 分别记录 AUDIT inputs=5520264B…、PREP inputs=AAB66149…，与 ADDENDUM inputs.json 及本轮实读一致。✓
3. **未引用证据**：原审计 F-10 口径复核成立——3 条未入 mapping（ENTRY/APP/HTTP），APP 在 report L67 被引，ENTRY/HTTP 两处均无引用；补正未改动被审材料。✓
4. **ltc.js 哈希**：补正 audit-evidence add-03 与 findings AF-03 均写 `…3023356D…`（与当前实读一致）；但 **addendum.md §一.3 正文写成 `…3023346D…`**（笔误，6 vs 5）。JSON 结构化材料正确、正文有误——新问题 RA-02，见 findings。
5. **ID 对齐**：补正正文引用 `ADD-07/08/09/10`、`ADD-12`、`ADD-13`、`ADD-01` 等名称，与 audit-evidence.json 实际记录 ID（add-01/add-02/add-03/add-04/add-db/add-route/add-no-mysql/add-dim/endrec/r0）**不对应**——正文概述名不可作可定位 ID；建议架构方在追踪中以实际记录 ID 引用（新问题 RA-03）。
6. 补正 reconciliation 保留旧 AE 引用（AE-02~AE-25）与新增 add-* 记录并存：旧 AE 引用指向 20261012-205820 原 audit-evidence（未改动），add-* 指向补正文件——本轮在 reconciliation 与 audit-evidence 中分别标注归属（RA-03 关联）。

## 六、新问题与证据限制

新问题（详见 findings.json）：
- **RA-01**（medium，源码后来变动）：`admission-http-routes.js` 在修订后被第三方改动，EVID-SAAS-ADMISSION-ROUTES 证据哈希不可重放；不影响 Gemini 历史记录真实性，但证据需刷新。
- **RA-02**（low，审计材料问题）：addendum.md 正文 ltc.js 哈希笔误 `…3023346D…`，应为 `…3023356D…`（JSON 产物正确）。
- **RA-03**（low，审计材料问题）：addendum 正文使用 ADD-01/07/08/09/10/12/13 等概述名，与实际记录 ID（add-01/add-02/add-03/add-04/add-db/add-route/add-no-mysql/add-dim/endrec）不对齐。
- **RA-04**（low，被审报告问题残留）：F-03 涉及的管理端点守卫实为 `isAllocator=canAllocateUsers`（su 角色或 unified_role=su），报告正文写"仅 su"——语义等价但建议注明守卫函数名，便于后续权限审计。

限制：
- 全部静态源码事实，`runtime-unverified`；不证明生产/MySQL/SQLite/现场可用或安全。
- 模型与执行时间（Gemini 3.8 Flash/21:15:49–21:32:00）为收据自述，本地无法独立证实。
- 可写范围遵守仅凭收据与工作树快照，无执行日志。
- `admission-http-routes.js` 历史版本无法重建（见 §四）；`store.json`/`ltc-store.json` 内容未读。
- 未读取 `.env*`、密钥、数据库文件、台账、个人数据。

## 七、签收建议

**整体建议：需要修订（有限范围内）——可接收为静态参考的事实基础，但须先处理 evidence 刷新与审计补正 ID/哈希对齐。**

- 10 项修订响应全部经独立源码复核确认（closed），原 F-01~10 均已实质纠正，无剩余被审报告事实错误；映射 16/16、断言 41/41 closed。
- 不构成完整签收的三点：
  1. `EVID-SAAS-ADMISSION-ROUTES` 证据需随 418 行源码刷新哈希/行号（RA-01，probe_error 项）；
  2. 审计补正 addendum.md 的 ltc.js 哈希笔误（RA-02）与 ADD-* 概述名 ID 不对齐（RA-03）需在追踪层面对齐；
  3. 报告/收据的模型与时间仍为自述，无法独立证实（延续 F-09 边界）。
- 业务与实际 MySQL 联调、生产就绪保持未验收；OPEN 关闭权属架构方，本轮不关闭任何 OPEN。

## 八、产物绝对路径

- 本复审输出目录：`D:/Project/中科安樵/dash/docs/reference/audits/DASH-PREP-REAUDIT-001/20261012-225603/`
  - `audit-report.md`（本文件）
  - `reconciliation.json`
  - `findings.json`
  - `audit-evidence.json`
- 被审修订：`D:/Project/中科安樵/dash/docs/reference/handoffs/DASH-PREP-001/20261012-212200/`（未改动）
- 审计补正：`D:/Project/中科安樵/dash/docs/reference/audits/DASH-PREP-AUDIT-001/20261012-214250/`（未改动）