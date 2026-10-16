# DASH-DEMO-BPREM-001 交接回执（receipt）

- run-id：20261016-145309
- 任务包：docs/engineering/task-packages/DASH-DEMO-BPREM-001.md（v1.1，DASH-DEMO-BPREM-2026-10-16-v1.1）
- 实际执行模型：**deepseek-v4.1-flash**（DSH harness 执行子代理会话）
- 交接类型：实施交回（implemented）
- 签署声明：**本回执仅由执行会话出具，声明 implemented 不自签**——独立审计与状态升级（independently-accepted / production-ready）由架构方按冻结证据契约另行安排独立审计者执行，不由实现者自审。

## 1. 提交文件清单（本包编辑面，共 15 件）

**引擎与夹具（8 件）**
- server/sim/vitals.mjs（血压/血氧移出，仅心率/体温；保留噪声位 rng 空转）
- server/sim/series.mjs（删血氧偏低事件区间与文案）
- server/sim/profiles.mjs（删 spo2/sys/dia 参数）
- server/sim/episodes.mjs（EVENT_TYPES 四类→三类）
- server/sim/serialize.mjs（sim_vitals DDL/行集删血压血氧三列，对账同步）
- server/routes/nurse-api.mjs（引擎分支两字段恒 null）
- server/data/demo-observations.json（7 名夹具血压/血氧清 null；P005 告警文案置 null）
- server/data/demo-observation-history.json（历史全部点清 null；_meta 注记更新）

**测试（7 件）**
- tests/nurse-demo-sim.test.ts、nurse-history.test.ts、nurse-station.test.ts、nurse-bp-trend.test.ts、nurse-trend.test.ts、demo-cloud-writer.test.ts（血压/血氧相关断言对位）
- tests/demo-bprem.test.ts（新增，承载本包全部新断言，19 测试）

**零改动（禁改面）**：src/**、server/sim/rng.mjs|time.mjs、server/hall-api.mjs|hall-api.d.mts、routes/hall-rooms|device-perspective|switch-perspective、台账四件、scripts/**、docs/**（除本交付目录）、package.json、docs/traceability/progress.json、7 名夹具除血压/血氧外数据行。

## 2. 证据清单

| 证据文件 | 时间 | 结论 |
| --- | --- | --- |
| evidence/test-initial-failure.log | 14:53 | BPREM 断言先红：19 测试 11 失败 |
| evidence/lint-initial.log | 14:53 | demo-bprem 草稿 TS 错误（TS6133/TS2305/TS2724 等） |
| evidence/progress-output.txt | 15:46 | node scripts/progress.mjs --no-open exit 0 |
| evidence/test-output.txt | 16:27 | 15 files / 293 passed / exit 0 全绿（含 demo-bprem 19 断言） |
| evidence/lint-output.txt | 16:29:30 | exit 2 红——仅 tests/hall-profile.test.ts（TS18046/TS2307），并行 PROFILE 会话文件，非本包缺陷 |
| evidence/build-output.txt | 16:29:30 | exit 2 红——同上归因 |
| evidence/dry-run.sql | 16:31 | 2.16MB；血压/血氧 token 0 命中；sim_vitals 2448 行守恒 |
| evidence/dry-run-run.log | 16:31 | dry-run ok（未连库），simVitals=2448 |
| evidence/purge.sql | 16:31 | --purge dry-run：仅清演示行＋DROP sim_ 表 |
| evidence/purge-run.log | 16:31 | purge dry-run 形式完成（未连库） |

基线测试承接 20261016-131722/evidence/test-baseline.log（255/255、13 文件、exit 0）。

## 3. 复核与哈希登记

- frozenInputs 8/8：执行后 node 复算 SHA-256 与派发 inputs.json 一致。
- baselineWorktree 51/51：14 项预期变更文件已执行（inputs.json 标 `changed(executed)`，当前新哈希逐项列示）；37 项禁改锚点中 34 项与派发值一致、**3 项漂移**（server/hall-api.mjs、server/hall-api.d.mts、src/features/hall-cruise/HallCruiseContainer.vue，mtime 16:30–16:34 晚于派发 inputs 生成 14:33）——归因并行 DASH-HALL-PROFILE-001 会话并发修改（归 GEO/PROFILE 属主、本包未触碰），inputs.json 标 `drifted(external)`，已即时上报架构裁决。
- 执行后复核哈希明细见同目录 inputs.json（含 newFiles：tests/demo-bprem.test.ts）。

## 4. 遗留事项

1. **浏览器验证待架构裁决**：1920×1080 观察卡/历史列表/趋势图空态实测与截图未执行（收尾会话多次运行环节异常终止）；HTTP 空态断言由 tests/demo-bprem.test.ts 承载并全绿，浏览器实测与前端 null 渲染复核留待架构接收裁决（本包 src/** 零改动，未发现需交回的渲染缺陷）。
2. **lint/build 全量红归因**：exit 2 失败全在 tests/hall-profile.test.ts（TS18046/TS2307），为并行 DASH-HALL-PROFILE-001 会话测试先行红文件所致，非本包缺陷；本包隔离面未单独复跑，全量门禁结论留待架构裁决（PROFILE 转绿后重跑即可）。
3. **3 项禁改锚点并行漂移**：hall-api.mjs / hall-api.d.mts / HallCruiseContainer.vue 当前哈希≠派发值（并行会话并发修改），待架构裁决重基线或按漂移接受。
4. **云侧 purge/apply 待执行**：本地 dry-run/purge 产物已构成 implemented 证据；云侧 `--purge`+`--apply` 需隧道与凭据（凭据零落盘），按 CLOUD 授权模式由用户开隧道供凭据或自行执行后交回行数证据。
5. **合并审计对位**：受影响已验收子句（SIM-003/SIM-004/SIM-005/CLOUD-002/BP-TREND/NT1/HIST/NA-003）按交付时冻结口径验收成立，本切片交付后由合并审计按 v1.3 口径对位复核（巡航链＋BPREM＋DEBT 一次审计覆盖）。

## 5. 状态

**implemented（待独立审计）**——不自签，不视为已验收。
