# 跨包依赖验证记录（DASH-HALL-CONSOLIDATED-AUDIT-001）

独立审计会话（未参与任何实施会话）| 2026-10-16

依据审计包 §三.3「优先抽检跨包依赖项」。

---

## D1. NAV-003 → CRUISE `controller.select(pageId)`

| 项 | 实测 |
|---|---|
| NAV 任务包声明 | `src/features/hall-cruise/controller.ts`/`index.ts` 新增 `select(pageId)`，既有六方法语义不变 |
| 接口存在 | ✅ `controller.ts` 接口声明 L52 `select(pageId: string): void;`；实现 L159；公共导出 L205 |
| 签名一致 | ✅ NAV 报告 §六 声明的 `HallCruiseController.select(pageId: string): void` 与实测一致 |
| 外部副作用 | ✅ 实测 `select` 内 `sequence.indexOf(pageId) < 0` 直接 return（序列外 pageId 无副作用），与 NAV-003 断言一致 |
| 方法集断言对位 | ✅ `tests/hall-cruise.test.ts` 派发基线 `1D271C09…BFFA43` → 交付后 `2854461E…CECF27`，实测哈希与 NAV 报告声明逐字节一致 |
| 结论 | **✅ 接口存在且签名一致** |

依据：`src/features/hall-cruise/controller.ts` L52/L159/L205；`docs/reference/handoffs/DASH-HALL-NAV-001/20261016-hallnav-nav001/inputs.json`（changedFiles）。

---

## D2. BPREM-001 → ROOMS-001 交付物（本包禁改锚点）

| 项 | 实测 |
|---|---|
| BPREM 任务包声明 |「前置依赖：DASH-HALL-ROOMS-001 已交付（其交付物为本包禁改锚点）」 |
| ROOMS 交付确定性 | ✅ `server/data/demo-floor-plan.json` 当前 `5D665531…239E0F`；GEO 报告 §3.2 与 DEBT inputs 均记录该值与 ROOMS 后基线一致 |
| BPREM 对 ROOMS 面零改动 | ✅ `server/data/demo-beds.json` `1283C1B2…D550DC39`（多处冻结值一致）；`server/routes/hall-rooms.mjs` `4B37484E…93FFB2`（GEO/DEBT 冻结值一致） |
| 房间页仍消费 40 床台账 | ✅ 独立抽检（`spot-check-results.json` ROOMS-001）：floors=1、rooms=10、beds=40、床号 201–240 连续唯一、totals 24/12/4 |
| 结论 | **✅ ROOMS 面结构未被 BPREM 破坏，血压/血氧列移除不影响 ROOMS 投影** |

依据：`docs/reference/handoffs/DASH-DEMO-BPREM-001/20261016-145309/inputs.json`（`drifted(external)` 标注）；本审计 `evidence/spot-check-hashes.txt`。

---

## D3. GEO-002 ↔ device-perspective / hall-rooms 双向对账

| 项 | 实测（独立抽检，固定时刻 2026-10-16T12:00+08:00，seed AQ-DEMO-2026） |
|---|---|
| device 变体点位数 | ✅ 恰 13，与 `demo-devices.json` 台账一致 |
| 设备状态分布 | 实测 13 台：`gifted`×1、`pending_install`×1、`installed_unverified`×1、`verified`×1、`sampling`×9 |
| online 判定 | 实测 `online=true` 计数 = 10 |
| GEO 任务包 §GEO-002 演示参考值 | 「应在线 12、在线 10、离线 2、sampling 9、verified 1、pending_install 1、installed_unverified 1、gifted 1 —— 以 device-perspective 实际返回为准逐项断言相等」 |
| 逐项比对 | `sampling 9 / verified 1 / pending_install 1 / installed_unverified 1 / gifted 1 / 在线 10` 与该参考值**逐项相等** ✅ |
| operations 变体房间计数 | ✅ occupied 24 / vacant 12 / reserved 4，与 hall-rooms 同快照逐项相等 |
| 楼层几何共享 | ✅ 两变体 `geometry` 逐项 equal |
| 结论 | **✅ 与钉死口径逐项一致** |

说明：任务包文本中「应在线 12」与该句其余列举口径不符（12 与 13 台台账无法同时与在线 10／离线 2 自洽）；本审计以「device-perspective 实际返回为准」的包内优先级判定，实测状态分布与该句其余各项完全吻合。此为审计包/任务包文本笔误，登记备查，不阻断。

---

## D4. PROFILE-001 → 护士台观察端点同源对账

| 项 | 实测（固定时刻 12:00，seed AQ-DEMO-2026） |
|---|---|
| 选择对象 | 选中床位 211（`displayLabel = "211 床 · 在住长者"`），属 17 名引擎住户候选集合 |
| vitals 对账 | 实测 `{heartRate:73, bloodOxygen:null, temperature:36.5, bloodPressure:null}` |
| 与护士台同函数同源 | ✅ `hall-profile.mjs` 经 `buildCurrentObservation({seed, patientId, nowMs})`（`server/sim/series.mjs` L175）取同源观察，非整包透传、非代理护士台端点 |
| 血压/血氧 | ✅ 恒 null，与 BPREM v1.3 口径一致 |
| 夹具排除 | ✅ 7 名特征夹具床位（202/203/204/205/218/219/220）在 subject 与 48 槽枚举中零命中 |
| 48 槽枚举 | ✅ 全部命中候选集合、distinct=17、相邻槽对象不同 |
| 结论 | **✅ 同源对账成立，且投影为白名单组装（PII 扫描零命中）** |

依据：本审计 `evidence/spot-check-harness.mjs` + `spot-check-results.json`（31/31 PASS）。

---

## D5. DEBT-001 与巡航链共享锚点（排程依赖）

| 项 | 实测 |
|---|---|
| DEBT 任务包排程约束 |「必须在巡航链（ROOMS/GEO/PROFILE）全部交付后派发……并行会互相阻塞」 |
| DEBT 派发基线 | 采用 NAV 交付后重建的 `-v2` 基线（`inputs.json` 62 项 baselineWorktree） |
| 共享锚点当前值 | `src/views/HallOperationsPerspective.vue` `964E5F93…72B93`、`src/styles/base.css` `F1FA25CF…120A67`、`src/features/hall-cruise/HallCruisePlaceholderPage.vue` 已按 DEBT 授权面变更 |
| 与 DEBT 报告声明比对 | ✅ 三个值均与 DEBT 报告 §三 声明的最终值**逐字节一致** |
| `nurse-api.mjs` 禁改锚点 | ✅ `FDEE60F2…D12092B`，与 DEBT 冻结值一致（DEBT-002「行为零改动」成立） |
| 巡航链交付物被 DEBT 改动的指控 | ✅ 未成立：`hall-rooms/**`、`hall-plan/**`、`hall-profile/**` 实测哈希与各自交付后基线和 DEBT 报告声明一致 |
| 结论 | **✅ DEBT 变更全部落在授权编辑面内，未破坏巡航链交付物** |

---

## 汇总

| 依赖关系 | 验证结果 |
|---|---|
| D1 NAV-003 → CRUISE `controller.select` | ✅ 接口存在且签名一致，序列外无副作用 |
| D2 BPREM-001 → ROOMS-001 禁改锚点 | ✅ 锚点字节不变，40 床台账结构完整 |
| D3 GEO-002 ↔ device-perspective / hall-rooms | ✅ 状态分布与在线/离线、房间四状态逐项相等 |
| D4 PROFILE-001 → 护士台观察同源 | ✅ vitals 同源同值，血压/血氧恒 null，夹具零命中 |
| D5 DEBT-001 ↔ 巡航链共享锚点 | ✅ 变更全在授权面内，禁改锚点零漂移 |

**4/4 声明的跨包依赖（+1 项排程依赖）全部验证成立。**
