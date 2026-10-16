# DASH-UI-DEBT-001 前置核对阻塞报告

- 任务包：`docs/engineering/task-packages/DASH-UI-DEBT-001.md`（DASH-UI-DEBT-2026-10-16-v1.0）
- run-id：`20261016-debt-ui001`
- 结论：**阻塞（BLOCKED）—— 执行前 SHA-256 核对 68 项中 8 项不一致，按任务包「不一致即停止报告阻塞」停止，未做任何实现**
- 实际执行模型：DeepSeek Harness（deepseek-flash）会话，单会话，未中途更换
- 已按要求先读：`AGENTS.md`、`docs/engineering/agent-handoff.md`、`docs/engineering/simplification-directive.md`、本任务包及其 inputs

## 一、核对结果

| 项 | 值 |
| --- | --- |
| 校验范围 | `DASH-UI-DEBT-001.inputs.json` 的 `frozenInputs`（6）+ `baselineWorktree`（62） |
| 总校验项 | **68** |
| 一致 | **60** |
| 不一致 | **8** |
| 缺失 | 0 |

任务包本体与 inputs 自身哈希（inputs 未自列，本次单独复算冻结）：

- `DASH-UI-DEBT-001.md` = `45D665D4BF97B260E407432E9A3F099C1EB1A8B2FE98551E6E8C46B82FB5E5D4`
- `DASH-UI-DEBT-001.inputs.json` = `955ED2610E02ED50DF386346B453F4E1B3D0E58F0DB6E009FBD267F51E3F7FC9`

完整逐项核对见 [evidence/inputs-verification.log](evidence/inputs-verification.log)（含命令、时间戳、结论行、退出判定）；
可复跑脚本原始输出见 [evidence/inputs-verification-run.log](evidence/inputs-verification-run.log)
（`tools/verify-inputs.mjs`，`checked 68; matched 60; mismatched 8` → `exit code: 1`）；机读结果见 [inputs.json](inputs.json)。

补充：本包允许编辑面内的两处关键锚点当前与 inputs 期望**一致**，说明这两项未受近期交付影响：
`server/routes/nurse-api.d.mts` = `3EC841624ACE9843634A114A412A5B40E24DE3CCEA22496F084AAE79CF15FBA5`、
`server/routes/nurse-api.mjs` = `FDEE60F2B354BD2B7A1FFB6A3681F2BC66E36C58A00C591240C123111D12092B`。

## 二、8 项不一致归因（三类）

### A 类：期望值 = DASH-HALL-NAV-001 派发前基线（5 项）——基线过期

| 文件 | 期望（=NAV-001 派发前） | 实测（NAV-001 交付后） |
| --- | --- | --- |
| `src/features/hall-cruise/controller.ts` | `CB6A9C8D…FEEDD4` | `16484764…B264E0` |
| `src/features/hall-cruise/HallCruiseContainer.vue` | `11DF9A69…FE2522` | `4358C3FD…010F94` |
| `src/features/hall-cruise/index.ts` | `F69A5988…ABD35F9` | `97E276A7…0619C49` |
| `tests/hall-cruise.test.ts` | `1D271C09…BFFA43` | `2854461E…CECF27` |
| `src/views/HallDevicePerspective.vue` | `3963502E…A6E7AE` | `589A6DC7…D1112F` |

### B 类：期望值来自 2026-10-15 快照，当前工作树无对应文件（2 项）

| 文件 | 期望 | 实测 |
| --- | --- | --- |
| `src/styles/base.css` | `22D21F8A…24C602` | `EFB261C3…E11A6B7E`（mtime 2026-10-16 20:09:52） |
| `src/views/HallOperationsPerspective.vue` | `92CC89F8…89846B1` | `368F63FE…568357A1` |

来源已定位（工作区唯一命中处均为审计/历史记录，非文件本体）：

- `22D21F8A…`：`docs/reference/audits/DASH-MERGED-POSTDELIVERY-AUDIT-001/20261015-075045/input-manifest.json`
  记为 `{"path":"src/styles/base.css","sha256":"22D21F8A…","expected":"current tree after UI-LAYOUT-FIX","match":true}`
  —— 该值在 **2026-10-15 08:02** 曾等于当时工作树。
- `92CC89F8…`：同批 `audit-record-signal-rail.json` 原文明示
  「当前 HallOperationsPerspective.vue SHA-256=92CC89F8… 与实施 manifest 9A9C0A3D… 不同；差异内容为
  HallCruiseContainer 巡航挂载（L98-99/L112-120/L1162-1166），属任务包预告的并发 DASH-HALL-CRUISE-001 在途编辑」。
- 两值亦见于 `DASH-HALL-ROOMS/GEO/PROFILE-001.inputs.json`、`DASH-UI-LAYOUT-FIX-001` 历史 inputs，均为 2026-10-14/15 时点值。

⇒ 这两项**没有任何可回退的目标内容**；即使允许回退也无法达成核对。

### C 类：架构侧演进（1 项）

- `AGENTS.md`：期望 `BCD2B9E8…E03283` → 实测 `4D562C89…96F3`，系架构方 2026-10-16 21:29:56 追加
  「温和简化规范体系（B 方案）」条目。属 `simplification-directive.md` 所述正常演进。

## 三、为什么不能"对齐期望值后继续"（阻塞理由）

1. **任务包自述的前置条件未满足**：任务包第 5 行明确「本包 inputs.json 由架构方于**派发前按巡航链交付后基线生成**，
   未生成前不得派发」。实测 inputs 生成于 **2026-10-16 19:50:12**，早于 DASH-HALL-NAV-001 派发（21:10）与交付
   （21:27–21:37），即它冻结的是**巡航链交付后、NAV-001 交付前**的中间基线，并非本包要求的新基线。
2. **回退 A 类期望值会静默推翻已交付成果**：5 项期望值等于 NAV-001 派发前基线；若按期望值对齐工作树，
   将丢失 `select(pageId)`、导航栏挂载与开关态、`nav.ts` 公共导出、NAV-001 的两处方法集断言更新、
   以及设备视图的导航栏底部预留 —— 即**静默回退 DASH-HALL-NAV-001 交付内容**（该交付已声明 implemented）。
3. **B 类无可操作目标**：期望值来源为 2026-10-15 快照，工作区无该内容副本（`dash` 未纳入 git 跟踪，全盘搜索
   仅命中审计/历史记录文本）。且 `base.css` 存在 2026-10-16 20:09:52 的未记录改动，其归属需架构方确认。

因此本包当前不具备可信的"基线工作树零回退锚点"，按任务包与用户指令停止并报告。

## 四、本报告的处置建议（供架构方一次集中处理）

1. **按新基线重生成 `DASH-UI-DEBT-001.inputs.json`**：仅需替换 8 项，其余 60 项当前仍一致。
   建议替换值（当前工作树实测）已列于 [evidence/inputs-verification.log](evidence/inputs-verification.log) 末节「建议的新基线」。
2. **确认 `src/styles/base.css` 20:09:52 的改动归属**：NAV-001 inputs notes 记载该时刻属 DASH-UI-DEBT-001 的
   「未交付改动（run 20261016-200321 无交付物）」；需裁定是保留、回退，还是纳入本包范围。
3. **确认 `AGENTS.md` 采用实际内容不参与强校验**（`simplification-directive.md` §一：删除 AGENTS.md 校验项）。
4. 上述确认后重发派发指令，本方可立即按本包原范围执行（四项验收、允许编辑面、四门禁与浏览器验证均无歧义，
   仅基线哈希待更新）。

## 五、本报告未包含的内容（明确声明）

- **未执行**测试先行、未做任何实现、未运行 `npm test`/`lint`/`build`/`progress`、未做浏览器验证。
- **未改动**任何源码、测试、SPEC、ADR、追踪文件；工作树与核对前一致（`docs/**` 仅新增本 run 交付目录）。
- 因此本包状态为**阻塞（未进入 implemented）**，不产出 `receipt.md` 的 implemented 声明；
  [receipt.md](receipt.md) 仅记录阻塞事实与证据索引。
