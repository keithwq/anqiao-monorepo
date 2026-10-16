# DASH-HALL-CONSOLIDATED-AUDIT-001 独立审计报告

**审计模型**: deepseek-v4.1-flash（按审计包 §五 模板声明；经 DSH harness 执行）
**审计时间**: 2026-10-16 22:47 – 23:10（Asia/Shanghai）
**审计范围**: 7 个任务包 33 项已登记验收（审计包表格列示 27 项；逐项抽检 14 项）
**独立性声明**: 本会话未继承任何实施会话上下文；未参与 CRUISE/ROOMS/GEO/PROFILE/NAV/BPREM/DEBT 任一包的实施；仅从冻结任务包、交付证据与可复现脚本独立判断。
**审计包**: `docs/engineering/audit-packages/DASH-HALL-CONSOLIDATED-AUDIT-001.md` v1.0
**简化依据**: `docs/engineering/simplification-directive.md` §三（审计范围收窄、抽查、门禁不重跑）

---

## 〇、两处必须先声明的口径修正

审计包与磁盘事实存在两处不一致，本审计按**磁盘事实与冻结任务包**执行，并登记为发现项（详见 §三）：

1. **CRUISE-001 的 run-id 错误。** 审计包 §一 记为 `20261016-cruise-glm53`（磁盘不存在）。同表中若指向 `20261016-204221`，那是一份 **blocked 前置检查回执**（零实施、零门禁日志）。`progress.json` 中 CRUISE-001~006 的 `implementationEvidence` 一律指向 **`20261016-103240`**（架构接收记录明载「接收通过，CRUISE-001~006 挂接 implemented」）。**本审计实际审计的交付为 `20261016-103240`。**
2. **验收项总数自相矛盾。** 审计包标题写 26、正文合计 27、声称总数 31。冻结任务包 CRUISE 定义 001~006（非 001~004）。实际已登记并挂 implemented 的为 **33 项**（CRUISE 6 + ROOMS 4 + GEO 4 + PROFILE 5 + NAV 6 + BPREM 4 + DEBT 4）。本审计按每包抽检 2 项执行，共 **14 项**。

---

## 一、总体结论

| 任务包 | 验收项 | 抽检项 | 审计结论 | 阻塞项 |
|--------|--------|--------|----------|--------|
| DASH-HALL-CRUISE-001 | 6 | 001、004 | **条件通过** | 0 |
| DASH-HALL-ROOMS-001 | 4 | 001、002 | **通过** | 0 |
| DASH-HALL-GEO-001 | 4 | 001、002 | **条件通过** | 0 |
| DASH-HALL-PROFILE-001 | 5 | 001、004 | **条件通过** | 0 |
| DASH-HALL-NAV-001 | 6 | 003、005 | **通过** | 0 |
| DASH-DEMO-BPREM-001 | 4 | 001、003 | **条件通过** | 0 |
| DASH-UI-DEBT-001 | 4 | 001、003 | **通过（附追踪补登项）** | 0 |

**汇总**: 2 包通过 / 4 包条件通过 / 1 包通过但需补登追踪 / **0 包需补交 / 0 包阻塞**

**结论口径**（本审计自定并在 §二执行）：
- **通过**＝抽检项结构化证据完整且结论与证据一致，无未决项；
- **条件通过**＝抽检项事实成立，但存在阻却「无条件升级」的遗留项（证据体量/口径追认/执行缺口），需架构方裁定后方可升级；
- **需补交**＝抽检项主张无法由现有证据支撑；
- **阻塞**＝抽检项被反例证伪或存在业务正确性缺陷。

**无任何抽检项被反例证伪，无任何包进入「需补交」或「阻塞」。**

### 独立验证补充（非审计包强制项）

审计包 §3.2/§3.4 明确「门禁回归以实施者证据为准，不重跑」。为给 G-01/G-04 的并行归因提供独立佐证，本审计仍对**当前工作树**执行了一次四门禁（不影响任何单包交付时刻结论）：

| 门禁 | 结果 | 日志 |
|---|---|---|
| `npm test` | **18 文件 / 357 用例全部通过，0 失败，exit 0** | `evidence/audit-current-test.txt` |
| `npm run build` | exit 0 | `evidence/audit-current-build.txt` |
| `npm run lint` | **0 errors / 93 warnings，exit 0** | `evidence/audit-current-lint.txt` |
| `node scripts/progress.mjs --no-open` | exit 0（total 127 / implemented 105） | `evidence/audit-current-progress.txt` |

另经**独立抽检脚本**（`evidence/spot-check-harness.mjs`，直接调用冻结交付物的公开导出，不复用实施者测试代码）对 ROOMS/GEO/PROFILE/BPREM/CRUISE 契约执行 31 条断言：**31/31 通过**（`evidence/spot-check-results.json`）。

---

## 二、抽检记录

### 2.1 哈希抽检（审计包 §3.1 指定 3 类，共 6 项）

| 项 | 文件 | 期望哈希（来源） | 实测哈希 | 结论 |
|----|------|------------------|----------|------|
| 指定① 禁改锚点 | `server/routes/nurse-api.mjs` | `FDEE60F2…D12092B`（DEBT inputs） | `FDEE60F2…D12092B` | ✅ 一致 |
| 指定② 共享锚点 | `server/hall-api.mjs` | `A484C99D…990C74`（DEBT/NAV inputs） | `A484C99D…990C74` | ✅ 一致 |
| 指定② 共享锚点 | `package.json` | `8A09B5E2…77604C`（CRUISE/DEBT inputs） | `8A09B5E2…77604C` | ✅ 一致（零新依赖） |
| 指定② 共享锚点 | `docs/design/tokens.css` | `79CD5FEF…E14809`（DEBT/NAV inputs） | `79CD5FEF…E14809` | ✅ 一致 |
| 补充 | `src/features/hall-cruise/registry.ts` | `F24D09EB…9716A15`（CRUISE/GEO/NAV 冻结） | `F24D09EB…9716A15` | ✅ 一致（GEO「registry 未改」属实） |
| 指定③ 新增文件 | `src/features/hall-cruise/HallCruiseNavBar.vue` | `11253D32…C14472`（NAV 报告） | `11253D32…C14472` | ✅ 一致 |
| 指定③ 新增文件 | `tests/ui-debt.test.ts` | 存在且非空（DEBT 声明 18 用例） | 存在，当前 18/18 通过 | ✅ 一致 |
| 指定③ 新增文件 | `tests/hall-cruise.test.ts`（NAV 允许的 2 处断言改动） | `2854461E…CECF27`（NAV 报告交付后值） | `2854461E…CECF27` | ✅ 一致 |

**抽检不一致 → 归因（记录不阻断）**：

| 文件 | 冻结值 → 实测 | 归因 |
|---|---|---|
| `src/styles/base.css` | `22D21F8A…24C602` → `F1FA25CF…120A67` | **架构方规格演进**：DASH-UI-DEBT-001 授权编辑面内（≤700px 根因修复）。实测值与 DEBT 报告声明的最终值逐字节一致 → **非实施越权** |
| `src/views/HallOperationsPerspective.vue` | `368F63FE…8357A1` → `964E5F93…72B93` | **架构方规格演进**：DEBT-003 授权编辑面内。实测值与 DEBT 报告声明一致 → **非实施越权** |
| `docs/traceability/progress.json` | — → `000AF747…BA14B` | 架构方维护文件，实施面禁改；见 G-09（DEBT 追踪未回填） |

完整日志：`evidence/spot-check-hashes.txt`

### 2.2 测试与门禁（7×4＝28 项）

| 任务包 | test (exit) | lint (exit) | build (exit) | progress (exit) | 日志结构 | 结论 |
|--------|-------------|-------------|--------------|-----------------|----------|------|
| CRUISE | ✅ 236/236 (0) | ✅ 0 err / 8 warn (0) | ✅ (0) | ✅ (0) | 命令+时间戳+退出码+结论行齐备 | ✅ |
| ROOMS | ✅ 255/255 (0) | ✅ 0 err / 28 warn (0) | ✅ (0) | ✅ (0) | 齐备 | ✅ |
| GEO | ✅ 隔离 hall 系 173/173 (0) | ❌ 仅 9 行 TS 错误，**无退出码/命令/时间戳** | ❌ 同左（993B/990B） | ⚠️ 有 counts，无明确退出码行 | **结构不合** | ⚠️ G-01 |
| PROFILE | ✅ 190/190 隔离 + 310/310 全量 (0) | ⚠️ 0 err / 101 warn，无退出码行 | ⚠️ 仅 vite 成功输出，无退出码行 | ⚠️ 仅 counts，无退出码行 | 退出码缺失 | ⚠️ 记录 |
| NAV | ✅ 339/339 (0) | ✅ 0 err / 101 warn (0) | ✅ (0) | ❌ **exit 1**（派发侧数据缺失） | 齐备 | ⚠️ G-10（已修复） |
| BPREM | ✅ 293/293 (0) | ❌ **exit 2 红**（并行 PROFILE 文件） | ❌ **exit 2 红**（同左） | ✅ (0) | 齐备 | ⚠️ G-04（归因属实） |
| DEBT | ✅ 357/357 (0) | ✅ 0 err / 93 warn (0) | ✅ (0) | ✅ (0) | 齐备 | ✅ |

**豁免适用性判定**：
- GEO：适用「受控并行豁免」——失败点全在 `tests/demo-bprem.test.ts`（BPREM 属主文件，GEO 禁改）。`progress.json` history[80] 载明「BPREM 交付后架构方全量复跑四门禁确认整树归零，作为 GEO-004 收尾证据」，但**该复跑日志未落盘于 GEO 交付目录**（G-01）。本审计的当前树四门禁全绿独立佐证了该归因。
- BPREM：适用同款豁免——失败点全在 `tests/hall-profile.test.ts`（PROFILE 属主文件）。报告 §7.1 与 receipt §4.2 **主动如实登记为红**，未包装为通过（G-04）。
- NAV：适用审计包 §3.2 明文豁免「或已归因为派发侧数据问题」——根因为 `progress.json` history 两条记录缺 `source`，NAV 已出具定量归因日志（`diagnostics/progress-with-sources-restored.log`：补字段后 exit 0 且恢复逐字节一致）。**本审计复核确认该问题已修复**（当前 history 全部条目含 `source`，门禁 exit 0，G-10）。

**测试先行证据**：7/7 包 `test-initial-failure.log` 存在、非空、退出码非 0（CRUISE 1020B/exit 1；ROOMS 3781B/exit 1；GEO 1050B/exit 1；PROFILE 26.9KB/16 failed；NAV 9.5KB/exit 1；BPREM 115KB/11 failed；DEBT 12.5KB/10 failed）。✅

### 2.3 验收抽检（14 项）

| 验收编号 | 抽检结论 | 证据完整性 | 独立复核要点 | 备注 |
|----------|----------|------------|--------------|------|
| DASH-HALL-CRUISE-001 | ✅ 通过 | 完整 | 序列常量双层 `Object.freeze`、两维度序列与 hall-cruise §2.2 一致、零 URL/存储写入（单测 30 条 + 浏览器 30/30） | — |
| DASH-HALL-CRUISE-004 | ⚠️ **需架构裁定** | 交付时完整，**当前树前提已失效** | 独立复核 `HallCruiseContainer.vue` L56-65 与 `registry.ts`：`activePlaceholderPageId` 恒 null，占位组件不可达 | G-02 |
| DASH-HALL-ROOMS-001 | ✅ 通过 | 完整 | **独立重算**：floors=1、rooms=10、beds=40、床号 201–240 连续唯一、totals=24/12/4 且等于各房求和、PII 扫描零命中 | — |
| DASH-HALL-ROOMS-002 | ✅ 通过 | 完整 | **独立重算**：sensing=sampling 的 20 床 presence ∈{in-bed,out-of-bed}；4 床非 sampling 在住 presence=null；空床/预留无 presence；同参逐字节一致 | — |
| DASH-HALL-GEO-001 | ✅ 通过 | 完整 | **独立重算**：device 变体恰 13 点位、两变体 geometry 逐项 equal、operations 房间 10、PII 零命中 | — |
| DASH-HALL-GEO-002 | ✅ 通过 | 完整 | **独立重算**：在线 10 / 离线 3；状态分布 gifted1/pending_install1/installed_unverified1/verified1/sampling9；房间计数 24/12/4 与 hall-rooms 相等 | 任务包「应在线 12」为文本笔误，见 G-16 |
| DASH-HALL-PROFILE-001 | ✅ 通过 | 完整（HTTP/纯函数层） | **独立重算**：subject 恰 3 字段、displayLabel="211 床 · 在住长者"（无姓氏）、PII 零命中、7 夹具床号零命中、trend 含 window/points、vitals 与护士台同源同值 | 浏览器层见 G-03 |
| DASH-HALL-PROFILE-004 | ✅ 通过 | 完整（纯函数层） | **独立重算**：同槽重复构建逐字节一致（无残留全局态）；序列常量与注册保留（源码复核） | — |
| DASH-HALL-NAV-003 | ✅ 通过 | 完整 | 单测 8 条（`select` 序列外无副作用 `toEqual(before)`）+ 浏览器 003a–e；源码复核 `indexOf < 0` 直接 return | — |
| DASH-HALL-NAV-005 | ✅ 通过 | 完整 | 浏览器 005a–h + `footer-layer-probe.log` 几何探针；导航栏 y=1012–1058 与页脚 y=964–1004 零相交；1280×720 全项命中 | — |
| DASH-DEMO-BPREM-001 | ✅ 通过 | 完整（HTTP/引擎层） | **独立重算**：EVENT_TYPES 恰 3 类且无「血氧偏低」；引擎对象 BP/SpO2 恒 null；P001 HR=73∈[62,92]、体温 36.5 一位小数 | — |
| DASH-DEMO-BPREM-003 | ✅ 通过 | 完整 | `parseBloodPressure`（`HistoryPanel.vue` L306）与 `resolveVitalAbnormalFlags`（L73）**能力函数实测仍在位**；`tests/demo-bprem.test.ts` 19/19 含注入夹具能力断言 | 与 G-04 的门禁红解耦（能力面独立） |
| DASH-UI-DEBT-001 | ✅ 通过 | 完整 | **独立读取原始断言值**：desktop 四档 `centerOff=(0,0)` / `hOverflow=0` / `centerWithin1px=true`；mobile 390 `scrollRange=maxScrollYReached=2427`、`position=static`、`transform=none`、`htmlOverflow=visible/visible` | — |
| DASH-UI-DEBT-003 | ✅ 通过 | 完整 | **独立读取原始断言值**：`reducedMotion.animationName="none"`；`normalMotion.animationName="skeleton-sweep-1cc4596c"` / `1.8s` / `infinite`（正常态不回归） | — |

**抽检覆盖**：14/27（审计包表格口径）＝ 51.9%；14/33（实际登记口径）＝ 42.4%。超过审计包 §六 模板示例的 45% 抽样目标（按表格口径）。

### 2.4 浏览器验证（7 包）

| 任务包 | 截图数 | 断言数 | 报告声称 | 结论 |
|--------|--------|--------|----------|------|
| CRUISE | 10 | 30 | 30/30 + 10 张 | ✅ 一致 |
| ROOMS | 6 | 18 | 18/18 + 6 张 | ✅ 一致 |
| GEO | 6 | 21 | 21/21 + 6 张 | ✅ 一致 |
| PROFILE | **0** | **无** | 报告 §5.1 明载「未执行」 | ⚠️ G-03（如实披露） |
| NAV | 8 | 60 | 60/60 + 8 张 | ✅ 一致 |
| BPREM | **0** | **无** | 报告 §7.3 明载「未执行」 | ⚠️ G-03（如实披露） |
| DEBT | 16 | 分组式结构 | §二 表格 + 16 张 | ✅ 值级一致 |

**0/7 包存在「声称 N 张/断言而实际不足」的虚报。** 明细：`evidence/screenshots-inventory.txt`

### 2.5 编辑面合规（7 包）

| 任务包 | 报告声明改动面 | 实测比对 | 超范围文件 |
|--------|----------------|----------|------------|
| CRUISE | 新增 `src/features/hall-cruise/` 6 文件 + `tests/hall-cruise.test.ts`；改 2 视图挂载 | 与允许面逐项吻合；`server/**`、`scripts/**`、`progress.json`、`package.json` 零改动（实测哈希＝冻结值） | **无** |
| ROOMS | 新增 floor-plan.json / hall-rooms.mjs(+.d.mts) / hall-rooms/** / 测试；改 hall-api.mjs(+.d.mts) / 容器 1 处页位 | `demo-beds.json`、`demo-devices.json`、`demo-patients.json`、`nurse-api.mjs`、`server/sim/**` 实测零漂移 | **无** |
| GEO | 新增 hall-plan.mjs / hall-plan/** / 测试；改 floor-plan.json（追加 devicePoints）/ hall-api(+.d.mts) / 容器 2 处页位 | `demo-devices.json`、`device-perspective.mjs`、`hall-rooms.mjs`、`nurse-api.mjs`、`server/sim/**` 零漂移；`registry.ts` 未改（报告已声明） | **无** |
| PROFILE | 新增 hall-profile.mjs(+.d.mts) / hall-profile/** / 测试；改 hall-api(+.d.mts) / 容器 1 处页位 | `server/sim/**`、`nurse-api.mjs`、四份 demo 数据、7 夹具行零触碰 | **无** |
| NAV | 新增 nav.ts / HallCruiseNavBar.vue / hall-nav.test.ts；改 controller.ts / index.ts / 容器 / 2 视图 / **hall-cruise.test.ts 恰 2 处断言** | 反向重建（还原 2 处断言）得 `1D271C09…BFFA43`＝派发基线 ⇒ 除该 2 处外零改动，与任务包授权逐字吻合 | **无** |
| BPREM | 改 14 文件（sim×5 / nurse-api / 2 数据 / 6 既有测试）+ 新增 demo-bprem.test.ts | `src/**` 零改动（前端零改动声明成立）；`demo-beds/patients/devices/floor-plan.json`、`hall-api*`、`scripts/**`、`progress.json`、`package.json` 零漂移 | **无** |
| DEBT | 改 4 文件（base.css / HallOperationsPerspective.vue / nurse-api.d.mts / HallCruisePlaceholderPage.vue）+ 新增 ui-debt.test.ts | `nurse-api.mjs` 冻结值一致；`App.vue` 未改（报告已给理由）；巡航链交付物零改动 | **无** |

**7/7 包编辑面合规，0 个超范围文件。**

---

## 三、发现清单

### 3.1 通过项

- ✅ **哈希抽检 6/6 一致**，含审计包指定的禁改锚点 `nurse-api.mjs` 与三类共享锚点。
- ✅ **7/7 包测试先行证据有效**（红相日志非空、退出码非 0）。
- ✅ **7/7 包编辑面合规**，33 项已登记验收的禁改锚点全部零漂移。
- ✅ **7/7 包声明 implemented 且未自签**，report 与 receipt 的执行模型声明互相一致。
- ✅ **14/14 抽检项事实成立**，其中 13 项结构化证据完整。
- ✅ **4/4 跨包依赖验证成立**（另加 1 项排程依赖）：`evidence/cross-package-dependencies.md`
- ✅ **5/7 包浏览器证据完整且计数与声称逐项一致**，0 虚报。
- ✅ **独立抽检脚本 31/31 通过**，覆盖 ROOMS 守恒、GEO 双变体对账、PROFILE 候选枚举与脱敏、BPREM 清零与不变量、PROFILE-004 清除语义。
- ✅ **NAV progress 红已修复**（当前 history 全含 `source`，门禁 exit 0）。
- ✅ **`src/**` 零改动声明在 BPREM 成立**；**零新依赖**在全部 7 包成立（`package.json` 哈希不变）。
- ✅ **DEBT-002 的 `.mjs` 行为零改动**经独立哈希比对证实。

### 3.2 需补交项

**无。** 无抽检项因证据缺失而无法支撑其主张。

### 3.3 阻塞项

**无。** 未发现任何业务正确性缺陷、隔离越权、指标错误或数据混源。

### 3.4 需架构方裁定 / 追踪补登项（不阻断本轮抽检，但阻却「无条件升级」）

| 编号 | 严重度 | 包 | 事项 | 证据 |
|------|--------|----|------|------|
| G-01 | moderate | GEO | **GEO 四门禁日志不合规且记录为红**：`build-output.txt`(993B)/`lint-output.txt`(990B) 仅含 `tests/demo-bprem.test.ts` 的 9 行 TS 错误，**无命令/时间戳/退出码/结论行**；`progress-output.txt` 无明确退出码行。history[80] 声称的「架构方全量复跑整树归零」日志**未落盘于 GEO 交付目录** | `DASH-HALL-GEO-001/20261016-133041/evidence/*`；`progress.json` history[80] |
| G-02 | moderate | CRUISE | **CRUISE-004 前提在当前树已失效**：`HallCruiseContainer.vue` L56-65 与 `registry.ts` 互斥 ⇒ 占位层不可达。交付时刻（`20261016-103240`）成立；现有测试为源码文本级断言，无法察觉。需架构方追认口径（设计内被后续切片取代 vs. 重开）并指派 `registry.kind` 死代码收口 | 源码复核；CRUISE report §8.1 |
| G-03 | moderate | PROFILE / BPREM | **两包零浏览器产物**：PROFILE `20261016-162523` 与 BPREM `20261016-145309` 均 0 张截图、无 `browser-assertions.json`、无 `browser-verify-run.log`，而两者任务包均把「浏览器断言记录与截图」列为必交产物。两报告均如实披露未执行（未冒充通过）。影响 PROFILE-003/005 与 BPREM-002 的页面层结论 | 目录实测；PROFILE report §5.1；BPREM report §7.3 |
| G-04 | minor | BPREM | **BPREM lint/build 记录为 exit 2 红**，失败点全在并行 PROFILE 测试先行红文件。归因**经本审计独立证实**（PROFILE 同 run 的红相日志时间戳吻合），但 BPREM 自身交付物不含绿相门禁日志 | `DASH-DEMO-BPREM-001/…/evidence/{lint,build}-output.txt`；BPREM report §7.1 |
| G-09 | moderate | DEBT | **`progress.json` 追踪矛盾**：history[87] 记 DEBT-001~004 `to: implemented`，但 `acceptanceStates` 仍为 `planned` 且无 `implementationEvidence`。文件 `updatedAt` 与 history 同一时刻。属架构方注册表遗漏（DEBT 禁改该文件且未改） | `progress.json` acceptanceStates vs history[87] |
| G-05 | minor | CRUISE | 审计包交付表 run-id `20261016-cruise-glm53` 不存在；若按同表另一读法则指向 blocked 回执 `20261016-204221`。实际交付为 `20261016-103240` | 见 §〇.1 |
| G-06 | minor | — | 审计包验收项计数自相矛盾（26/27/31），CRUISE 计 4 而冻结任务包定义 6 项 | 见 §〇.2 |
| G-07 | minor | BPREM/GEO/PROFILE | **3 项禁改锚点受控并行期漂移**（`hall-api.mjs` / `hall-api.d.mts` / `HallCruiseContainer.vue`），归因经证实为 GEO/PROFILE 各自授权面改动，当前值与其声明一致 ⇒ 非越权 | BPREM inputs `drifted(external)`；本审计哈希复算 |
| G-08 | minor | 多包 | `registry.ts` 四个页位 `kind` 仍为 `placeholder`（页位已由真实页面接管）。CRUISE/NAV/DEBT 三包均如实留档 | 源码 L37/42/47/52；F-02 |
| G-10 | minor | NAV | progress 门禁曾 exit 1（history 两条缺 `source`）。**本审计复核确认已修复**：当前全部条目含 `source`，门禁 exit 0 | NAV `diagnostics/progress-with-sources-restored.log`；`evidence/audit-current-progress.txt` |
| G-11 | minor | NAV | 派发时「执行模型」字段为空；NAV 未虚构模型标识，report/receipt 一致声明 deepseek-flash ⇒ 满足审计包 §二.4 一致性条件 | NAV report §一 |
| G-12 | minor | NAV | **畸形重复交付树**：`docs/reference/handoffs/docs/reference/handoffs/DASH-HALL-NAV-001/20261016-hallnav-nav001/` 含 8 张与规范副本**逐字节不同**的截图（疑似更早一轮留档）。不影响规范交付（其 60/60 与 8 张自洽），但可致证据索引混淆 | 逐文件哈希比对 |
| G-13 | minor | CRUISE/ROOMS | `401 SWITCH_CONTEXT_EXPIRED` 的 App 层端到端装配仍为登记待办（引擎原语已交付单测）。架构接收时已披露接受 | CRUISE reception §四.1；ROOMS report §七.3 |
| G-14 | minor | CRUISE | `20261016-204221` 为 blocked 前置检查回执（零实施）。其 B4/B5 前提经本审计证实。登记以免被误读为该切片实施失败 | 该 run receipt.md |
| G-15 | minor | BPREM/GEO/PROFILE | BPREM 任务包自述「与 GEO/PROFILE 共享或锚定彼此基线文件，**禁止并行**」，实际以「受控并行模式」与 GEO/PROFILE 并跑，造成 G-01/G-04 两份红/畸形门禁日志。架构方已在 inputs 与 history[79] 记录理由（编辑面零交集）。建议：包内文本禁止并行时，应在派发记录中**改写该文本**而非以相悖备注继续 | BPREM 包首段；GEO inputs `generatedBy`；history[79] |
| G-16 | minor | GEO | GEO-002 演示参考句「应在线 12、在线 10、离线 2…」内部不自洽（12 与 13 台台账/在线 10/离线 2 无法同时成立）。本审计按包内优先级「以 device-perspective 实际返回为准」判定，实测各项与该句其余列举完全吻合 ⇒ 文本笔误 | GEO 任务包 §GEO-002；`spot-check-results.json` |

---

## 四、跨包依赖验证

| 依赖关系 | 验证结果 |
|----------|----------|
| D1 NAV-003 → CRUISE `controller.select` | ✅ 接口存在、签名一致、序列外无副作用；`hall-cruise.test.ts` 2 处断言改动经反向重建证实为唯一改动 |
| D2 BPREM-001 → ROOMS-001 禁改锚点 | ✅ `demo-floor-plan.json`/`demo-beds.json`/`hall-rooms.mjs` 字节不变；40 床台账结构完整 |
| D3 GEO-002 ↔ device-perspective / hall-rooms | ✅ 设备状态分布、在线 10、房间四状态 24/12/4 逐项相等；两变体几何共享 |
| D4 PROFILE-001 → 护士台观察同源 | ✅ `buildCurrentObservation` 同源同值；血压/血氧恒 null；夹具 48 槽零命中 |
| D5 DEBT-001 ↔ 巡航链共享锚点（排程依赖） | ✅ 变更全在授权面内；`nurse-api.mjs` 与巡航链交付物零漂移 |

完整记录：`evidence/cross-package-dependencies.md`

---

## 五、建议

1. **立即可升级（本审计无保留通过）**
   - **DASH-HALL-ROOMS-001（001~004）**：抽检项结构化证据完整、独立重算全部吻合、编辑面合规、门禁日志规范。
   - **DASH-HALL-NAV-001（001~006）**：抽检项（含用户明确裁定项 NAV-003/NAV-005）证据完整、浏览器 60/60、60 张/断言计数一致、唯一门禁红项已归因并修复验证。

2. **需架构方先裁定/补登后升级（抽检无失败项，均有明确处置路径）**
   - **DASH-HALL-CRUISE-001**：就 G-02（CRUISE-004 口径追认 + `registry.kind` 死代码收口）作出裁决；并按 G-05 修正审计包 run-id。裁决后 001~006 可升级（004 以交付时证据 + 设计内取代追认）。
   - **DASH-HALL-GEO-001**：按 `agent-handoff.md` §效率与审计收敛 6 补上署名 corroboration（或落盘承诺的 BPREM 后全量复跑日志），闭合 G-01。
   - **DASH-HALL-PROFILE-001**：就 G-03 裁定 PROFILE-003/005 是否以 HTTP/纯函数证据 + 明示限制接受；或补浏览器走查。
   - **DASH-DEMO-BPREM-001**：就 G-03（BPREM-002 无浏览器实测）与 G-04（lint/build 归因）作出裁定；建议同时登记 G-15 的排程文本修正。
   - **DASH-UI-DEBT-001**：先按 G-09 回填 `acceptanceStates`（status=implemented + implementationEvidence），随后可升级 001~004。

3. **需修复后重审**
   - **无。** 本审计未发现需要返工重审的抽检项。

4. **建议的收口切片（非本次阻塞）**
   - 指派 `registry.kind` 陈旧与占位层不可达的收口切片（G-08/G-02 共同根因）。
   - 清理 G-12 的畸形重复交付树。
   - 将 GEO-002「应在线 12」文本笔误与 G-15 排程文本矛盾一并集中补正。

---

## 六、审计元数据

- 审计耗时：约 23 分钟（22:47–23:10）
- 抽检覆盖率：**14/27 ＝ 51.9%**（审计包 §一 表格口径）；14/33 ＝ 42.4%（实际登记口径）
- 证据完整性：抽检项 **13/14 结构化证据完整**（92.9%）；1 项（CRUISE-004）交付时完整、当前树前提失效
- 独立性核验：✅ 零上下文继承；✅ 未参与任何实施会话；✅ 未使用实施者自审结论作为通过依据
- 与实施证据的关系：本审计对 14 项抽检项**全部做了独立复算或独立读取原始断言值**，未以「报告称通过」代替判定
- 交付物：`audit-report.md`、`audit-receipt.md`、`findings.json`、`evidence/`（8 件）
- 未执行事项：浏览器自动化重跑（审计包 §3.4 免除）；云侧 BPREM `--purge`/`--apply`（需隧道与凭据，凭据零落盘）；图像内容目视审核（常设裁定 §8）
