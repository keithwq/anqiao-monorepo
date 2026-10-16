# DASH-DEMO-SIM-001 独立审计报告（run 20261016-102956）

- 任务包：`docs/engineering/task-packages/DASH-DEMO-SIM-001.md`（DASH-DEMO-SIM-2026-10-15-v1.0，冻结契约）
- 口径源：`docs/spec/demo-institution-simulation.md` v1.1 §一~§三
- 实施交付：`docs/reference/handoffs/DASH-DEMO-SIM-001/20261015-135143/`
- 审计执行模型：**deepseek-v4.1-flash（goai 路由，DSH harness 独立审计子代理会话）**——与实施会话（qwen3.8-max-0902 20261015-135143）零共享上下文，独立性按证据特征核对
- 审计日期：2026-10-16（+08:00）
- 状态：完成（六项 closed，2 项文档级发现供架构方集中补正）

## 输入核对（input-manifest.json）

- frozenInputs 9 项：**9/9 MATCH**（demo-institution-simulation.md v1.1 = 9B8BF4E7…、AGENTS.md = BCD2B9E8… 等逐一吻合）。
- baselineWorktree 12 项：**6 MATCH / 6 DIFF**：
  - 5 DIFF 属允许编辑范围（nurse-api.mjs、demo-beds.json、demo-patients.json、demo-observations.json、demo-observation-history.json）——实施预期变更，哈希与实施后现状一致；
  - **package.json DIFF**：已查明归属为并行在途切片 B（DASH-DEMO-CLOUD-001，run 20261015-193506）的**允许变更**（+`mysql2` devDependency、+`demo:cloud` script；其 inputs.json 将 package.json 列为 expectedChanges，report.md §二载明），非 SIM 切片越界。SIM 报告"本切片零新依赖"成立。
- handoff `inputs.json` 与派发 `DASH-DEMO-SIM-001.inputs.json` 逐字节一致（两文件内容逐一比对相同，声明 SHA-256 B8206437… 可信）。

## 独立复现方式

- 双轨独立脚本（不依赖实施测试文件，独立断言）：
  - `evidence/scripts/replay-sim-1.mjs`（SIM-001/002）：createHallApiServer 实测 HTTP + 数据文件/registry 纯函数断言 → **23/23 PASS**（raw/replay-sim-1.log）
  - `evidence/scripts/replay-sim-2.mjs`（SIM-003/004/005/006）：纯函数级 + HTTP 级独立断言 → **26/26 PASS**（raw/replay-sim-2.log）
- 门禁复跑：`npm test` 236/236（12 文件）、`npm run lint` 0 errors、`npm run build` 成功、`node scripts/progress.mjs --no-open` exit 0（raw/npm-test-full.log、npm-lint.log、npm-build.log、progress-no-open.log）
- 隔离重放：`node_modules/vitest/vitest.mjs run tests/nurse-demo-sim.test.ts` → **22/22 PASS**（raw/vitest-nurse-demo-sim.log）

## 六项验收结论

### DASH-DEMO-SIM-001 床位对齐 —— **closed**
固定时刻（2026-10-15T14:00+08:00，无引擎活动事件时刻）HTTP 实测 `/api/nurse/bed-list?space=demo`：恰 40 床；四数 24/12/4 与 `/api/dash/hall-overview?space=demo` standard 快照（40/24/12/4）逐项相等；全部 `isDemo=true`、floor=2F、area=东区；222-226 在住 P021-P025、227-236 空床×10、237-240 预留×4；数据文件 201-221 保留 21 条且身份字段原样。证据：replay-sim-1.log（11 项）。

### DASH-DEMO-SIM-002 人口画像 —— **closed**
profiles registry 导入逐字段断言：P021-P025 姓名 `/^[一-龥]XX$/` 且姓氏何/曹/严/金/谢、年龄 76/81/73/85/79（71-90 ✓）、性别 3 女 2 男、护理等级 一级×2/二级×2/三级×1、入住 2023-2026 分布、DEV-DEMO-021~025 / SIM-DEMO-021~025、床位 222-226；24 名名册与 demo-beds（24 occupied）/demo-patients（24 条）双向一致无孤儿；7 名夹具档案与 patients 文件逐字段一致；demo-observations/history 缩编为 7 名夹具专用且无引擎条目（_meta 注记在位）。证据：replay-sim-1.log（12 项）。

### DASH-DEMO-SIM-003 昼夜节律与确定性 —— **closed**
固定时刻 14:00 SH：24h 历史 48 点；凌晨窗（02-05）心率均值 66.0 < 晨间窗（07-09）82.0 −3（Δ=16.0）；全部值在 §3.3 钳制内且非 NaN/负值；同参两次逐字节一致（纯函数 + HTTP 双验）；换种子 diff=37/48 ≥ 24；P001 八时刻（03:00/06:30/09:00/12:00/15:00/18:00/21:00/23:30 SH）各 24h：无 NA-03 异常标记（独立按 SPEC §3.3 阈值判定，不引用实施侧组件）、dataQuality 全 normal、血压串全部可解析、收缩压跨度 20 ≥10、舒张压跨度 4 ≤6。证据：replay-sim-2.log（8 项）。

### DASH-DEMO-SIM-004 采样与一致性 —— **closed**
17 名引擎住户 6h/24h/72h 点数恰 12/48/144、时间倒序且全部 ≤ generatedAt（17×3 全对）；当前观察 heartRate/bloodOxygen/temperature/bloodPressure/dataQuality 与最新历史点逐字段一致、observationTime 相同；minutesAgo<30、isExpired=false、deviceStatus='sampling'、bound=true（17 名全对）；P021-P025 72h missing ≤2 且缺失点四指标全 null、P001-P017 无 missing 点（HTTP 抽验 P001/P025 72h=144）。证据：replay-sim-2.log（6 项）。

### DASH-DEMO-SIM-005 事件与告警 —— **closed**
计划器纯函数枚举（默认种子，4 日窗口 16 事件）：P001 与 7 名夹具从不进事件表；每日实例 4/3/6/3 ∈[1,6] 且每住户每日至多 1 个；72h 每 30 分钟并发检查 maxActive=2 ≤2；事件进行 ≥2 采样点（DEMO-P017 心率偏低 start=210）床位 hasAlert=true/alertCount=1、观察 hasAlert=true 且 alertMessage=`心率偏低 (52 bpm)` 符合 §3.4 格式；事件结束后旗标全部清除；全院无告警在住床位 minFree=21 ≥10。证据：replay-sim-2.log（6 项）。

### DASH-DEMO-SIM-006 隔离与回归 —— **closed**
隔离：引擎住户 `space=real` → 503 REAL_SOURCE_NOT_CONNECTED 且无 heartRate/points/patientId/beds 业务字段；`scenario=error` → 503 SERVICE_UNAVAILABLE；不存在对象 → 404 PATIENT_NOT_FOUND（2 id × 3 端点）；引擎住户响应恒 space='demo'/isDemo=true（纯函数+HTTP 17 名）；resolveSeed 默认/覆盖、fnv1a 可复现。
回归：隔离重放 nurse-demo-sim 22/22；全量 `npm test` **236/236（12 文件）全绿**——其中 SIM 交付时的 9 文件 158 项全部零回退（对照实施交付 evidence/test-output.txt 158/158 交叉佐证一致），新增 3 文件（hall-cruise 30、hall-signal-rail 24、demo-cloud-writer 24）属并行在途切片（HALL-CRUISE/SIGNAL-RAIL/CLOUD），全绿无失败点；`npm run lint` 0 errors（8 个既有 warning，exit 0）；`npm run build` 成功（51 modules，exit 0）；`node scripts/progress.mjs --no-open` exit 0。证据：replay-sim-2.log + 门禁四日志。

## 发现（文档级，不阻断，供架构方集中补正）

1. **nurse-api.d.mts 声称"修改"但实际零改动（报告与事实不符）**：实施报告编辑清单声称"修改 nurse-api.d.mts 补充 loadDemoObservationHistory / handleNurseObservationHistory 声明及引擎分支类型"，但该文件哈希与冻结基线逐字节一致（9A646779… MATCH）、mtime 2026-10-13 早于实施窗口，且文件内容确无这两个函数的类型声明。行为由 .mjs 承载且六项验收实测正确，lint（vue-tsc --noEmit）0 错误；影响限于报告陈述失实与 d.mts 类型声明缺口（未来 TS 消费风险），建议架构方在接收文档中更正陈述并评估是否补声明。
2. **package.json 与派发基线哈希不同**：属并行在途切片 B（CLOUD）允许变更（mysql2 + demo:cloud），已核实非 SIM 越界；仅作归属说明，供追踪核对参考。
3. **实施报告 §一 口径源版本/哈希引用为 v1.0 旧值（12C2BF0C…）**：任务包与 inputs.json 冻结值实为 v1.1（9B8BF4E7…）；v1.1 补正仅涉 §四（切片 B），本切片验收语义零变化，架构接收已留档同类发现，不构成业务失败。

## 限制

- 未目视实施交付的浏览器截图（6 张 PNG 均存在且非空）；浏览器断言逻辑以 `evidence/browser-verify.mjs` 与 `browser-assertions.log` 程序化交叉核对（7/7 断言、SIM-BV-1~5 脚本一致）。
- 本次审计未重跑浏览器端（1920×1080 渲染），浏览器证据以实施交付为准并核对脚本/日志一致性。
- 未写共同 MySQL（属切片 B，不在本审计范围）；`space=real`/`scenario=error` 语义按既有错误协议核验。
