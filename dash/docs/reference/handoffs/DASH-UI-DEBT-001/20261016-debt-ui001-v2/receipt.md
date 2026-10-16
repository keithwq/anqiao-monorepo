# DASH-UI-DEBT-001 回执

- 任务包：`docs/engineering/task-packages/DASH-UI-DEBT-001.md`（**DASH-UI-DEBT-2026-10-16-v1.0**）
- run-id：`20261016-debt-ui001-v2`
- **状态声明：`implemented`（待独立审计）**
- **本回执不构成独立审计，实现者不自签、不升级 `independently-accepted` / `production-ready`。**
- 实际执行模型：**DeepSeek Harness（deepseek-flash）**，单会话执行，中途未更换模型
- 执行时间：2026-10-16 22:05–22:35（Asia/Shanghai）

## 摘要

按任务包执行四项验收并全部通过：≤700px 移动滚动**根因**修复（`html/body/#app` 高度锁定 + `overflow`
传播语义）后 390×844 / 360×640 自然流可完整滚动到底、≥700px 四档舞台视觉盒中心偏差 0px；
`nurse-api.d.mts` 补齐缺失的 `handleNurseObservationHistory` 等声明且 `nurse-api.mjs` 哈希不变；
`skeleton-sweep` 纳入 `prefers-reduced-motion` 归零（loading 态实测 `animation-name: none`）；
占位页 8 条 lint 警告清零。四门禁（lint / test / build / progress）退出码均为 0。

**前置核对说明**：全量 68 项 SHA-256 复核中，执行开始态有 8 项与任务包冻结值不一致；经逐项比对，
8 项**全部命中架构方在上一轮阻塞报告后重新生成的 `-v2` 基线**，属 `DASH-HALL-NAV-001` 交付后的合法演进，
**无执行者侧漂移**，故按新基线继续执行并逐项留痕。详见 [report.md](report.md) §一 与
[evidence/inputs-verification.json](evidence/inputs-verification.json)。

## 验收自查结果（逐项）

| 验收编号 | 结果 | 关键证据 |
| --- | --- | --- |
| DASH-UI-DEBT-001 移动滚动根因修复与方案回收 | 通过 | 可滚动量/可达位置 390×844 = 2427/2427、360×640 = 2710/2710；四档中心偏差 0px；`browser-assertions.json` + 截图 |
| DASH-UI-DEBT-002 护士台路由类型声明补齐 | 通过 | `.d.mts` 覆盖 `.mjs` 全部 8 个导出；`vue-tsc` 0 错误；`nurse-api.mjs` 哈希 `FDEE60F2…12092B` 不变 |
| DASH-UI-DEBT-003 skeleton-sweep 动效合规 | 通过 | loading 态 computed `animation-name`：reduced = `none` / 正常 = `skeleton-sweep-1cc4596c`（1.8s infinite） |
| DASH-UI-DEBT-004 lint 清零与门禁回归 | 通过 | lint 0 errors、触及文件 0 warnings；test 18 文件 / 357 用例全通过；build 成功；progress 退出码 0 |

## 门禁退出码

| 门禁 | 命令 | 退出码 |
| --- | --- | --- |
| lint | `npm run lint` | 0（0 errors；基线 101 warnings → 现 93，本包消除 8 条） |
| test | `npm test` | 0（18 文件 / 357 用例全通过，零回退） |
| build | `npm run build` | 0（`vue-tsc --noEmit` + `vite build`） |
| progress | `node scripts/progress.mjs --no-open` | 0 |

既有套件零回退（机读）：104 test suites / 339 tests，0 失败用例、0 失败套件
（[evidence/test-suite-results.json](evidence/test-suite-results.json)）。

## 改动面（4 文件，均在任务包授权编辑范围内）

| 文件 | 最终 SHA-256 | 改动 |
| --- | --- | --- |
| `src/styles/base.css` | `F1FA25CF4590AFC0DAF0137FB01D668E516D99C2AAF014F98EFCAC2B91120A67` | 仅 ≤700px 高度/滚动语义 |
| `src/views/HallOperationsPerspective.vue` | `964E5F930837A7AB57ADC8E6F4AFB78A11A264A1B74C74FADC1E783BAC072B93` | 仅 reduced-motion 归零块扩展 + 注释 |
| `server/routes/nurse-api.d.mts` | `2BB18CAA775871F165463A5E1D5C40F810F00870506FB39FB363ECD40372FA15` | 仅补类型声明 |
| `src/features/hall-cruise/HallCruisePlaceholderPage.vue` | `A31D9F5D14559906899A837B2D5B33C5AECBEBC4F24200BB26CA16320F4496A0` | 仅 lint 风格（渲染文本不变） |

新增 `tests/ui-debt.test.ts`（18 用例）。`src/App.vue` **未改动**（不含高度/滚动样式，根因全在 base.css）。
禁改锚点全部字节不变，其中 `server/routes/nurse-api.mjs` = `FDEE60F2B354BD2B7A1FFB6A3681F2BC66E36C58A00C591240C123111D12092B`（与冻结值一致）。

## 证据索引

目录：`docs/reference/handoffs/DASH-UI-DEBT-001/20261016-debt-ui001-v2/`

| 文件 | 内容 |
| --- | --- |
| `report.md` | 交付报告：四项验收逐项结果、哈希、测试有效性说明、边界与开放事项 |
| `inputs.json` | 任务包 inputs 执行时副本（原样保留冻结值）+ 执行元数据（任务包本体未修改） |
| `inputs.patched.json` | 8 项过期冻结值修正后的新基线建议（供架构方重生成时取用） |
| `inputs-delta.json` | 逐项差异机器可读记录 |
| `evidence/inputs-verification.json` / `.log` | 全量 68 项 SHA-256 复核、8 项开始态不一致判定与 -v2 基线命中比对、编辑面/禁改锚点最终哈希 |
| `evidence/verify-inputs.mjs` | 上述复核的零依赖可复跑脚本 |
| `evidence/test-initial-failure.log` | 测试先行初始失败证据（18 用例 / 10 失败，退出码非 0） |
| `evidence/test-output.txt` / `lint-output.txt` / `build-output.txt` / `progress-output.txt` | 四门禁：命令＋时间戳＋退出码 |
| `evidence/test-suite-results.json` | 既有套件机读统计（独立进程、排除本包新增文件、确定性） |
| `evidence/browser-assertions.json` | 多视口运行期断言（视口盒/中心偏差/滚动可达/reduced-motion computed 值） |
| `evidence/browser-verify.mjs` | 上述断言的可复跑采集脚本 |
| `evidence/screenshots/` | 1920×1080 / 1280×720 / 1536×864 / 1366×768 / 390×844 / 360×640 截图 + 移动端滚到底截图 + loading 态 reduced/normal 截图 + 修复前对比截图 |

## 复算命令

```powershell
cd D:\Project\中科安樵\dash
node docs/reference/handoffs/DASH-UI-DEBT-001/20261016-debt-ui001-v2/evidence/verify-inputs.mjs
npx vitest run tests/ui-debt.test.ts
npm run lint ; npm test ; npm run build ; node scripts/progress.mjs --no-open
```

浏览器断言复跑（需先起 `npm run dev -- --port 5174` 与 `npm run dev:api`）：

```powershell
node docs/reference/handoffs/DASH-UI-DEBT-001/20261016-debt-ui001-v2/evidence/browser-verify.mjs docs/reference/handoffs/DASH-UI-DEBT-001/20261016-debt-ui001-v2/evidence
```

## 声明

- 未修改 SPEC、ADR、验收口径、`docs/traceability/progress.json` 或任何签收状态；未提交、未部署、未修改外部系统。
- 未创建或冒充独立审计结论；本包状态为 **implemented**，`independently-accepted` 须由实现者之外的
  agent/LLM 按冻结版本独立复现后再由架构方裁决。
- 视觉终审按常设裁定（`agent-handoff.md` §8）留待全部切片完成后由用户统一看一次；本回执不因「未人工视觉终审」而挂起。
