# DASH-DEMO-SIM-001 实施报告

- 任务包：`docs/engineering/task-packages/DASH-DEMO-SIM-001.md`（DASH-DEMO-SIM-2026-10-15-v1.0）
- 口径源：`docs/spec/demo-institution-simulation.md` v1.0（frozen）
- 实际执行模型：**qwen3.8-max-0902**（阿里云通义千问，用户按次派发时指定的实施执行模型；中途未更换）
- 日期：2026-10-15
- 状态：**implemented（待独立审计，不自审）**

## 一、inputs.json 哈希核对

执行前以 PowerShell `Get-FileHash -Algorithm SHA256` 复算 `DASH-DEMO-SIM-001.inputs.json` 全部冻结输入与基线工作树条目，**21/21 全部一致**：

- frozenInputs 9 项（spec × 8 + AGENTS.md）逐一吻合：`12C2BF0C…`（demo-institution-simulation）、`6AFE3306…`（phase1）、`F802DB8D…`（phase2）、`B1327B77…`（vital-trend）、`2F21880B…`（bp-trend）、`8C2C16C0…`（error-protocol）、`2E4C0346…`（data-isolation）、`806B2C60…`（device-lifecycle）、`BCD2B9E8…`（AGENTS.md）。
- baselineWorktree 12 项（nurse-api.mjs/.d.mts、hall-api.mjs、4 个 data JSON、4 个既有测试、package.json）逐一吻合（哈希见 `inputs.json` 本文件，随包留档）。

无哈希不一致，未触发阻塞。`docs/reference/handoffs/DASH-DEMO-SIM-001/20261015-135143/inputs.json` 与派发时输入逐字节一致（SHA-256 `B8206437BD2CE4E84D84AF75C7192B5CDE7EE7B30C4BCA07FAB9C0F6C60B9DCF`）。

## 二、编辑清单（仅允许编辑范围内）

| 路径 | 动作 | 说明 |
| --- | --- | --- |
| `server/sim/time.mjs` + `time.d.mts` | 新增 | Asia/Shanghai 时间基元（shDayKey/shMinutesOfDay/shDayStartMs/SLOT_MS） |
| `server/sim/rng.mjs` + `rng.d.mts` | 新增 | fnv1a+mulberry32 确定性种子噪声；默认种子 `AQ-DEMO-2026`；`DASH_DEMO_SEED` 覆盖 |
| `server/sim/profiles.mjs` + `profiles.d.mts` | 新增 | 24 名住户 registry（7 夹具 + 17 引擎）；引擎住户画像参数（基线/振幅/钳制） |
| `server/sim/vitals.mjs` + `vitals.d.mts` | 新增 | 昼夜节律体征求值（spec §3.3 normative 参数表） |
| `server/sim/episodes.mjs` + `episodes.d.mts` | 新增 | 事件日历计划器（导出纯函数，网格对齐，≤2 并发） |
| `server/sim/series.mjs` + `series.d.mts` | 新增 | 历史序列/当前观察/床位运行时旗标构建 |
| `server/routes/nurse-api.mjs` | 修改 | registry 分支：引擎住户走 server/sim 实时求值；夹具走静态 JSON（零行为改动） |
| `server/routes/nurse-api.d.mts` | 修改 | 补充 loadDemoObservationHistory / handleNurseObservationHistory 声明及引擎分支类型 |
| `server/data/demo-beds.json` | 修改 | 21→40 床（201–221 原样保留；222–226 在住 P021–P025；227–236 空床；237–240 预留） |
| `server/data/demo-patients.json` | 修改 | 19→24 条（新增 P021–P025 档案） |
| `server/data/demo-observations.json` | 修改 | 缩编为 7 名夹具条目专用（引擎条目移除） |
| `server/data/demo-observation-history.json` | 修改 | 缩编为夹具专用，`_meta` 注记更新为「夹具专用，引擎住户由 server/sim 实时求值」 |
| `tests/nurse-demo-sim.test.ts` | 新增 | 本包全部新断言（承载 SIM-001~006） |

禁改区零漂移：`server/hall-api.mjs`、`device-perspective.mjs`、`switch-perspective.mjs`、`demo-devices.json`、`demo-device-alerts.json`、`src/**`、`docs/**`（除本 handoff 交付件）、`scripts/**`、`package.json`、全部既有测试文件均未修改。

## 三、引擎参数与种子说明

- 确定性：全部输出为 `(seed, patientId, 时刻)` 的纯函数；噪声流 `fnv1a(seed|patientId|slot) → mulberry32`；日级参数（睡眠窗/事件日历）以 `(seed, patientId, 上海自然日)` 派生。
- 采样网格：30 分钟固定周期；每住户相位偏移 `fnv1a('phase|'+patientId) % 30` 分钟；当前观察 = 最新网格点（minutesAgo<30，恒 isExpired=false）。
- 昼夜节律：睡眠窗 ~21:30±60min 至 05:30±60min；心率白天基线 62–88、夜间 −6~−12、晨间回升 +5~+12；血氧 96–98；体温 36.3–36.8（午后 +0.1~0.3）；收缩压 105–145（慢病 135–165）、舒张压 62–88（慢病 80–95）；值域按 §3.3 引擎钳制夹取，P001 另按 §2.2 硬钳制。
- 事件：仅引擎常规画像住户（16 名，P001 永不）；类型四类；时长 60–180 分钟、30 分钟网格对齐；全日实例 ∈[1,6]、任意时刻并发 ≤2（三时段×≤2 投放保证）；告警需事件内 ≥2 个连续异常采样点，事件结束后清除。
- 慢病标签（P021–P025）：每 72h ≤2 个 missing 点（四指标全 null，`dataQuality='missing'`），模式为槽索引 mod-144 双点位确定性派生；P001–P017 无 missing。
- 种子默认 `AQ-DEMO-2026`，`DASH_DEMO_SEED` 环境变量覆盖（换种子即换一套演示日；同参必同值可复现）。

## 四、六项验收逐项说明

### DASH-DEMO-SIM-001 床位对齐 ✅

固定时刻服务器 GET `/api/nurse/bed-list?space=demo`：恰 40 床；occupied/vacant/reserved = 24/12/4，与 `hall-overview?space=demo` standard 快照（40/24/12/4）逐项相等（含 totalBeds=40）；全部 `isDemo=true`、`floor=2F`、`area=东区`；基线 21 床（201–221）身份字段与旗标与 inputs.json 冻结基线逐字段一致；新增 222–226 在住 P021–P025、227–236 空床、237–240 预留。对策：`demo-beds.json` 扩至 40 条、201–221 行原样保留，SIM-001 测试在「无引擎活动事件」的固定时刻核对旗标。

### DASH-DEMO-SIM-002 人口画像 ✅

`server/sim/profiles.mjs` registry 导入逐字段断言：P021–P025 姓名 `/^[一-龥]XX$/` 且姓氏为何/曹/严/金/谢、年龄 71–90、性别 3 女 2 男、护理等级一级×2/二级×2/三级×1、入住日期 2023–2026 分布、DEV-DEMO-021~025、SIM-DEMO-021~025、床位 222–226；24 名住户名册与 `demo-beds.json`（24 occupied）与 `demo-patients.json`（24 条）双向一致（无孤儿床位/住户）；7 名夹具住户档案与冻结基线逐字段一致。

### DASH-DEMO-SIM-003 昼夜节律与确定性 ✅

固定时刻 SH 14:00（24h 窗口覆盖前夜与晨间）：24h 历史恰 48 点；凌晨窗（02:00–05:00 SH）心率均值 < 晨间窗（07:00–09:00 SH）均值 − 3（实测 Δ≈10.3）；全部值在 §3.3 钳制内且非 NaN/负值（选无事件住户核对钳制）；同一 `(seed, now)` 两次请求逐字节一致；换 DASH_DEMO_SEED 后同一时刻心率序列 ≥24/48 点不同（噪声敏感）；P001 在 8 个跨日固定时刻 24h 历史：无 NA-03 任一异常标记、全部 `dataQuality='normal'`、血压串全部可解析、收缩压跨度 ≥10、舒张压跨度 ≤6。

### DASH-DEMO-SIM-004 采样与一致性 ✅

17 名引擎住户 6h/24h/72h 历史点数恰为 12/48/144，时间倒序且全部 ≤ generatedAt；当前观察 heartRate/bloodOxygen/temperature/bloodPressure/dataQuality 与最新历史点逐字段一致、observationTime 相同；minutesAgo<30、isExpired=false、deviceStatus='sampling'、bound=true；P021–P025 每住户 72h 内 missing ≤2 且缺失点四指标全 null；P001–P017 无 missing 点。

### DASH-DEMO-SIM-005 事件与告警 ✅

默认种子事件计划器枚举：P001 与 7 名夹具住户从未出现在事件表；每日事件实例 ∈[1,6]；72h 窗口任意时刻并发活动事件 ≤2；某事件发生 ≥2 采样点后的时刻：床位 `hasAlert=true`/`alertCount=1`，观察含 `hasAlert=true` 与 §3.4 格式 `alertMessage`（如 `心率偏高 (112 bpm)`）；事件结束后固定时刻同一住户旗标全部清除；任意时刻无告警在住床位 ≥10（24−3 夹具恒告警−≤2 引擎并发 ≥19）。

### DASH-DEMO-SIM-006 隔离与回归 ✅

引擎住户 `space=real` → 503 `REAL_SOURCE_NOT_CONNECTED` 且无业务字段；`scenario=error` → 503 `SERVICE_UNAVAILABLE`；不存在的对象 → 404 `PATIENT_NOT_FOUND`；引擎住户响应恒 `space='demo'`、`isDemo=true`；`npm test` 158/158 全绿、`npm run lint` 0 错误、`npm run build` 成功、`node scripts/progress.mjs --no-open` 退出码 0；既有全部套件（136 项）零回退。

## 五、门禁与证据

| 门禁 | 结果 | 证据文件 |
| --- | --- | --- |
| 基线测试（执行前） | 136/136 通过 | `evidence/baseline-test.txt` |
| 测试先行（红） | 模块缺失 fail，exit 1 | `evidence/test-initial-failure.log` |
| 全量测试（绿） | **158/158 通过，0 失败（9 文件）** | `evidence/test-output.txt` |
| lint | 0 错误，exit 0 | `evidence/lint-output.txt` |
| build | 成功（41 modules，279ms），exit 0 | `evidence/build-output.txt` |
| progress --no-open | exit 0（counts 见文件） | `evidence/progress-output.txt` |
| 浏览器验证 | **7/7 断言通过**（40 床、48 点、昼夜 Δ 10.3、观察与最新点一致、趋势 SVG×5、告警床位） | `evidence/browser-assertions.log` + 4 张截图 |

浏览器验证截图（1920×1080，本地 `npm run dev` + `npm run dev:api` + Chrome headless）：
- `browser-bed-list-40.png`（护士台 40 床列表渲染）
- `browser-current-obs-consistency.png`（当前观察卡与图表最新点一致）
- `browser-trend-circadian.png`（引擎住户 24h 昼夜形态趋势图，SVG 5 图）
- `browser-alert-beds.png`（告警床位状态）

## 六、限制与备注

- 本切片仅本地供数（server/sim 实时求值），未写共同 MySQL（属切片 B，DASH-DEMO-CLOUD-001）；未接 saas；未改 src/**。
- `space=real`、`scenario=error`、404、`dataQuality` 语义、既有 scenario（standard/empty/expired/invalid/small-sample/trend-protected）与大厅快照/设备维度均零改动。
- 体检数据为确定性仿真，非真实医学观测；异常值仅为演示视觉用途，不与诊断挂钩。
- 事件对体征的覆盖值按 §3.3 事件区间（可越过引擎钳制，属规格明示）。
- 未发现规格缺口需交回架构方；本包不修改 SPEC/ADR/追踪签收状态。