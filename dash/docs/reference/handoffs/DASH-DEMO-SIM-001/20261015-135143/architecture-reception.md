# DASH-DEMO-SIM-001 架构接收记录（第二轮：补齐后核对通过）

日期：2026-10-15。核对会话：当前架构 agent（用户当前选择的主 agent 会话）。核对对象：`docs/reference/handoffs/DASH-DEMO-SIM-001/20261015-135143/` 全部交付产物。实施执行模型（report/receipt 注明）：**qwen3.8-max-0902**（用户按次派发时指定，中途未换）。

性质：**架构接收核对，非独立审计**。依据 [证据状态契约](../../../spec/delivery-evidence.md)：本记录只允许挂接 implemented，不构成 independently-accepted 证据，不代替独立审计。

第一轮核对（缺失 5 项必交产物、未挂接）见 [reviews/DASH-DEMO-SIM-001-receipt-check.md](../../../engineering/reviews/DASH-DEMO-SIM-001-receipt-check.md)。本轮为补齐后复核。

## 一、必交产物齐备性（任务包「必交产物」逐项）

| 必交项 | 文件 | 状态 |
| --- | --- | --- |
| 实施报告 | `report.md`（10,042 B） | ✅ 含包版本、实际执行模型、哈希核对、编辑清单、六项逐项说明、限制 |
| 收据 | `receipt.md`（2,500 B） | ✅ 声明 implemented 不自签 |
| 红灯证据 | `evidence/test-initial-failure.log` | ✅ Cannot find module `server/sim/episodes.mjs`（新套件先行失败，exit 失败态） |
| 全量测试 | `evidence/test-output.txt` | ✅ vitest 158/158（9 文件，含 `nurse-demo-sim.test.ts` 22 项） |
| lint | `evidence/lint-output.txt` | ✅ `vue-tsc --noEmit && eslint .` 原始输出，无错误行 |
| build | `evidence/build-output.txt` | ✅ 41 modules、✓ built in 279ms |
| progress | `evidence/progress-output.txt` | ✅ counts JSON（implemented 59 / accepted 49 / total 77）落盘 |
| 浏览器证据 | `evidence/browser-assertions.log` ＋ `browser-verify-log.txt` ＋ 4 张截图（`browser-bed-list-40.png`、`browser-current-obs-consistency.png`、`browser-trend-circadian.png`、`browser-alert-beds.png`，PNG 头有效，~207 KB） | ✅ 7/7 断言通过 |
| 输入快照 | `inputs.json`（3,596 B） | ✅ SHA-256 `B8206437BD2CE4E84D84AF75C7192B5CDE7EE7B30C4BCA07FAB9C0F6C60B9DCF`，与派发时清单逐字节一致 |

第一轮缺失的 5 项（report/receipt、build/progress 输出、浏览器证据）已全部补齐且非空。另有 `baseline-test.txt`、`test-run-1.log`、`ts-check.txt`、`browser-verify.mjs`、`browser-assertions.json` 及数据快照随包留档（超出必交清单，不拒收）。

## 二、门禁声称 vs 原始日志一致性

| report 声称 | 日志核实 | 结论 |
| --- | --- | --- |
| 基线 136/136（执行前） | `baseline-test.txt`：8 既有文件 136 passed ＋ 新套件 1 failed（模块缺失） | 一致（既有套件零回退基线成立；见备注 3） |
| 测试先行红 | `test-initial-failure.log`：FAIL Cannot find module | 一致 |
| 全量 158/158、0 失败 | `test-output.txt`：Tests 158 passed (158)，9 文件 | 一致 |
| lint 0 错误 | `lint-output.txt` 无错误输出（vue-tsc 亦在 build 中通过） | 一致（见备注 2） |
| build 成功 exit 0 | `build-output.txt`：✓ built in 279ms | 一致（见备注 2） |
| progress exit 0 | `progress-output.txt`：counts JSON 正常输出 | 一致（见备注 2） |
| 浏览器 7/7 | `browser-assertions.log` / `browser-verify-log.txt`：7 PASS 0 FAIL，数值与 report §五一致（Δ=10.3 等） | 一致 |

## 三、禁改区零漂移（架构会话 SHA-256 复算）

dash 目录未入 git 追踪，以各交接/审计包冻结哈希为锚点复算当前工作树：

| 文件 | 锚点来源 | 结果 |
| --- | --- | --- |
| `server/hall-api.mjs` | 本包 inputs.json baselineWorktree（99D3FF64…） | MATCH |
| `package.json` | 同上（CB38B869…）；kimi 合并后置审计 protectedFilesUnchanged 同值 | MATCH（零新依赖） |
| `tests/nurse-station / nurse-history / nurse-trend / nurse-bp-trend .test.ts`（4 个） | 本包 inputs.json baselineWorktree | 4/4 MATCH |
| `server/routes/device-perspective.mjs` | kimi 合并后置审计（20261015-075045，1C98FA08…） | MATCH |
| `tests/hall-device.test.ts`（22D1A401…）、`tests/hall-admission-projection.test.ts`（9BB22C71…） | 同上 | MATCH |
| `tests/hall-overview.test.ts`（D26D99BA…）、`tests/hall-api-feed.test.ts`（D1EC2752…） | DASH-HALL-ADMISSION-001 inputs.json | MATCH |
| `server/routes/switch-perspective.mjs` | DASH-HALL-DEVICE-AUDIT-001（20261013，2BA373DD…） | MATCH |
| `server/data/demo-device-alerts.json` | 同上（8E1A3975…） | MATCH |
| `server/data/demo-devices.json` | DASH-UI-RESKIN-001 运行档＋grok 审计 sha256Now（6BA2581C…） | MATCH |
| `src/**`、`scripts/**` | 最新 mtime 分别为 2026-10-15 08:32（HistoryPanel.vue，BP-TREND run）与 10-14 07:32，均早于本包派发（13:10），实施窗口内无改动 | 时间戳佐证无漂移 |
| 9 项冻结输入（8 SPEC＋AGENTS.md） | 本包 inputs.json frozenInputs | 9/9 MATCH（含 demo-institution-simulation.md v1.1＝9B8BF4E7…） |

编辑清单核对：实际变更仅落在允许范围（`server/sim/` 新增 6 模块＋类型声明、`nurse-api.mjs/.d.mts`、`demo-beds/patients/observations/observation-history.json`、新增 `tests/nurse-demo-sim.test.ts`），与 report §二 一致。

## 四、六项验收核对（report §四 vs 证据）

| 编号 | report 说明 | 证据承载 | 核对结论 |
| --- | --- | --- | --- |
| DASH-DEMO-SIM-001 床位对齐 | 40 床、24/12/4 与大厅逐项相等、201–221 基线一致 | `nurse-demo-sim.test.ts` describe 块 SIM-001；第一轮架构抽检 BED_ALIGN_OK；本轮 `demo-beds.json` 实数 40/24/12/4、P021→222、末床 240；浏览器 SIM-BV-1（bed-row=40） | 覆盖一致 |
| DASH-DEMO-SIM-002 人口画像 | P021–P025 画像、24 人名册双向一致、夹具原样 | 测试 describe 块 SIM-002；`demo-patients.json` 实数 24 条 | 覆盖一致 |
| DASH-DEMO-SIM-003 昼夜节律与确定性 | 48 点、夜/晨 Δ≈10.3、同参逐字节一致、换种子敏感、P001 八时刻不变量 | 测试 describe 块 SIM-003；浏览器 SIM-BV-2a/2b（night=67.7 morning=78.0）；第一轮抽检 P001 收缩 20/舒张 4、0 异常 | 覆盖一致 |
| DASH-DEMO-SIM-004 采样与一致性 | 12/48/144 点、当前观察=最新点、minutesAgo<30、missing ≤2 | 测试 describe 块 SIM-004；浏览器 SIM-BV-3（逐字段一致）；第一轮抽检 P006 coherent、P021 missing=2 | 覆盖一致 |
| DASH-DEMO-SIM-005 事件与告警 | 计划器纯函数、≤2 并发、旗标点亮/清除、≥10 无告警 | 测试 describe 块 SIM-005；浏览器 SIM-BV-4/SIM-BV-5（svgCount=5、alertBeds=4） | 覆盖一致（昼夜/事件细粒度留独立审计复现） |
| DASH-DEMO-SIM-006 隔离与回归 | space=real 503、scenario=error 503、404、恒 demo、四门禁全绿 | 测试 describe 块 SIM-006；第一轮抽检 P021 space=real→503；四门禁原始日志 | 覆盖一致 |

## 五、如实记录的发现（不阻断接收，按效率规则处置）

1. **report §一 哈希引用笔误（文案，非证据缺口）**：report 引 `demo-institution-simulation.md` 哈希 `12C2BF0C…` 且抬头注口径源 v1.0；而逐字节一致的 inputs.json 记录的是 v1.1 就地补正后哈希 `9B8BF4E7…`（rechecks 注记：v1.0→v1.1 仅涉 §四 切片 B 部分，本切片验收语义零变化）。当前工作树实哈希＝`9B8BF4E7…`，输入完整性成立。属可明确纠正的引用笔误，集中补正即可，不构成业务失败。
2. **证据日志未逐字落盘退出码**：test/lint/build/progress 四份输出为命令原始输出，未见显式「exit 0」结论行（任务包要求「保存原始日志」，交接协议效率规则第 6 条要求命令＋时间戳＋结论行）。所载事实（vitest 158/158 passed、build ✓ 279ms、lint 无错误输出、progress counts 正常）与 exit 0 声称互洽且有 build（含 vue-tsc）交叉佐证；按「证据格式缺陷且事实多方确认」就地留注，不整轮回转。
3. **baseline-test.txt 标注欠精确**：该文件实为「既有 136 项全绿＋新套件红灯」的执行前快照，report 表格标注「基线测试（执行前）136/136 通过」未提并列红灯，事实一致、标注从简。
4. **进度工具登记缺漏（架构方责任，接收挂接时发现并机械补正）**：任务包六项验收标题原为「### 编号 名称」格式，`scripts/progress.mjs` 仅识别「### 编号」独占标题行，六个编号从未进入登记（此前 total=77 不含 SIM）。属派发前机械自检缺漏（交接协议效率规则 7 计架构方责任）。已补正为编号独占行＋名称入正文首行，Given/When/Then 逐字未动；补正后 `npm run progress -- --no-open` exit 0（total 83、implemented 65）。无任何 manifest 哈希锚定该文件（已核验），冻结契约语义不受影响。

## 六、结论

- 必交产物齐备非空、门禁声称与原始日志一致、禁改区零漂移、六项验收证据覆盖一致。按证据状态契约，**接收通过，DASH-DEMO-SIM-001~006 挂接 implemented**（specVersion：任务包 DASH-DEMO-SIM-2026-10-15-v1.0，冻结契约＝本包）。
- 不升级 independently-accepted：本记录为架构接收核对，非独立审计；升级仍须独立审计＋auditRecord＋架构 acceptanceDecision。
- 审计按克制原则备妥待命，不自动派发：可与切片 B（DASH-DEMO-CLOUD-001，待 SIM 交付后基线派发）合并或聚焦反例定向执行。
- 未发现规格缺口需改 SPEC/ADR；上述 3 项发现均为文案/格式级，留档不改历史证据。

## 七、终裁附记（架构署名 erratum，2026-10-16）

独立审计（run 20261016-102956）发现并经架构核实，按效率规则就地补正、报告原文保留不改：

1. **report §二 编辑清单「server/routes/nurse-api.d.mts｜修改」陈述失实**：该文件与冻结基线逐字节一致（SHA-256 9A646779…，mtime 早于实施窗口），实施期间实际未改动；引擎分支类型声明未落入 .d.mts。行为经审计实测正确（六项验收、vue-tsc 0 错误），不影响验收结论。`.d.mts` 类型声明缺口登记为非阻断技术注记，并入下一个触及 server 路由类型声明的切片补齐。
2. **audit-record-sim.json `specPath` 字段机械补正**：审计者原填口径源 spec 文件（demo-institution-simulation.md，当前 v1.1），与其自引任务包版本 v1.0 不匹配；架构署名补正为冻结契约路径 `docs/engineering/task-packages/DASH-DEMO-SIM-001.md`，checks 与证据零改动。
3. 本接收记录 §五.1 所录「report §一 口径源哈希引用 v1.0 旧值」经审计复核确认，维持已留档处置。

裁决见 [DASH-DEMO-SIM-001-acceptance.md](../../../engineering/reviews/DASH-DEMO-SIM-001-acceptance.md)：SIM-001~006 升级 independently-accepted。
