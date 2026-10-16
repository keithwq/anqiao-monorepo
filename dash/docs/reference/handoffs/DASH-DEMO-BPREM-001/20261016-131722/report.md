# DASH-DEMO-BPREM-001 实施报告（血压与血氧移出演示数据）

- 任务包：docs/engineering/task-packages/DASH-DEMO-BPREM-001.md（v1.1，DASH-DEMO-BPREM-2026-10-16-v1.1）
- 口径源：docs/spec/demo-institution-simulation.md v1.3
- run-id：20261016-131722（前一 run 20261016-130718 写首处代码前异常退出，零业务产物，未触碰）
- 实际执行模型：**deepseek-v4.1-flash**（goai 路由，DSH harness 执行子代理会话）——report.md 与 receipt.md 如实注明
- 状态：待独立审计（receipt 声明 implemented 不自签）

## 1. 前置检查（2026-10-16）

- SHA-256 逐项核对 inputs.json：frozenInputs 8/8 ＋ baselineWorktree 51/51 全部一致（59/59，无缺失、无漂移）。
- 基线测试：`npm test` 255/255 通过（13 测试文件），退出码 0。日志 evidence/test-baseline.log。
- 前一会话遗留核对：20261016-130718 仅 evidence/test-baseline.log，零业务产物，与本报告运行无关。

## 2. 假设与编辑范围

### 2.1 声明假设

1. P005「血氧异常」演示角色在血氧移出后失去数据依据（当前恒 93、历史全 SpO2<95 均清零）。其 `hasAlert=true`/`alertCount=1` 属既有钉死锚点（server/data/demo-beds.json 为禁改文件；tests/nurse-demo-sim.test.ts 基线断言 205 床 hasAlert=true），本切片**保留**；其 `alertMessage="血氧偏低 (93%)"` 属血氧相关告警文案，按「告警文案集合对应收缩」（spec §3.4 v1.3）置 null。此处置为血氧移出口径下的夹具角色对位，待合并审计复核（与任务包备注「受影响已验收子句对位收口」一致）。
2. 事件类型收缩只影响 `episodes.mjs` 的 EVENT_TYPES（四类→三类）；计划器纯函数结构（count/duration/并发/患者轮转）不变，不消费顺序不变。
3. `vitals.mjs` 移除血氧/血压生成时**保留原 spo2 噪声位的一次 rng 空转**，确保心率/体温同参（同 seed/patientId/slot）输出逐字节不变（任务包「心率/体温节律与噪声流同参输出不变」）。
4. 响应字段集合不变：`bloodPressure`/`bloodOxygen` 字段保留、恒 null（契约向后兼容，BPREM-002）。
5. 云侧 `--purge`+`--apply` 需要隧道与凭据，本会话环境不可用（凭据零落盘）——按任务包「本地 dry-run 构成 implemented 证据，云侧不阻塞」执行。

### 2.2 编辑范围（14 项预期变更＋新增测试）

| 文件 | 变更内容 |
| --- | --- |
| server/sim/vitals.mjs | 移除血氧/血压生成；恒 null；保留 spo2 rng 空转 |
| server/sim/series.mjs | 删血氧偏低事件覆盖、删血氧偏低 alertMessage 文案 |
| server/sim/profiles.mjs | 删 spo2/sys/dia 参数（含 REGULAR_CLAMPS/regularProfile JSDoc） |
| server/sim/episodes.mjs | EVENT_TYPES 删「血氧偏低」 |
| server/sim/serialize.mjs | sim_vitals DDL 删三列、行集删三列、对账同步 |
| server/routes/nurse-api.mjs | 引擎分支两字段显式恒 null |
| server/data/demo-observations.json | 5 名夹具血压/血氧清 null；P005 血氧告警文案置 null |
| server/data/demo-observation-history.json | 3 名有历史夹具血压/血氧清 null；_meta 注记更新 |
| tests/nurse-demo-sim.test.ts | 血压/血氧断言对位 |
| tests/nurse-history.test.ts | 血压/血氧断言对位 |
| tests/nurse-station.test.ts | 血压/血氧断言对位 |
| tests/nurse-bp-trend.test.ts | 演示数据血压断言→空态；能力断言→注入夹具 |
| tests/nurse-trend.test.ts | 血氧演示断言→空态；能力断言→注入夹具 |
| tests/demo-cloud-writer.test.ts | 事件类型正则删血氧偏低、sim_vitals 列断言 |
| tests/demo-bprem.test.ts | 新增（本包全部新断言） |

禁改：src/**、server/sim/rng.mjs|time.mjs、server/hall-api.*、routes/hall-rooms|device-perspective|switch-perspective、台账四件、scripts/**、docs/**（除本交付目录）、package.json、docs/traceability/progress.json、7 名夹具除血压/血氧外数据行。

## 3. 执行进度（随做随写）

- [x] 前置检查与基线
- [ ] 测试先行（先红）
- [ ] 引擎实现
- [ ] 夹具数据清零
- [ ] 既有测试对位
- [ ] 四门禁回归
- [ ] 浏览器验证
- [ ] dry-run 产物
- [ ] 交付物（receipt/inputs/evidence）