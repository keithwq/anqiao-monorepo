# DASH-DEMO-SIM-001 架构核对记录（第一轮：交付不完整，未挂接）

日期：2026-10-15。核对人：架构方。核对对象：用户转述「切片A完成」＋交付目录 `docs/reference/handoffs/DASH-DEMO-SIM-001/20261015-135143/`（实际执行模型以执行者补交的 report.md 为准，本轮未见自报）。

## 已核实的执行事实

1. **实现已落树**：`server/sim/`（rng/profiles/vitals/episodes/series/time 六模块）＋`tests/nurse-demo-sim.test.ts`（22 测试）；允许编辑范围内文件按预期变更。
2. **禁改区零漂移（架构方复算）**：`server/hall-api.mjs`、`package.json`、`tests/nurse-station.test.ts`、`tests/nurse-history.test.ts`、`tests/nurse-trend.test.ts`、`tests/nurse-bp-trend.test.ts`、`AGENTS.md`、`docs/spec/demo-institution-simulation.md` 共 8 项 SHA-256 全部 MATCH；`server/data/demo-devices.json`（4631B）/`demo-device-alerts.json`（1618B）字节大小与基线一致。
3. **测试先行证据**：`baseline-test.txt`（工作前基线 136/136 全绿＋新套件因模块缺失 FAIL）→ `test-initial-failure.log`（失败输出留存）→ `test-output.txt`（**158/158 全绿**，含新套件 22 项）；`lint-output.txt` 已落盘。
4. **架构方功能抽检**（固定时刻 2026-10-15T14:00+08:00 起服务）：
   - 床位 40/24/12/4 与大厅四数逐项相等（BED_ALIGN_OK=true）→ SIM-001 语义达成；
   - P001 24h：48 点、0 异常点、0 质量异常、0 血压缺失、收缩压跨度 20（≥10）、舒张压跨度 4（≤6 且≠收缩跨度）→ SIM-003 P001 不变量与 BP1 钉死约束达成；
   - P006 当前观察与最新历史点逐字段一致（coherent=true，minutesAgo=18<30，isExpired=false）→ SIM-004 达成；
   - 夹具保持：P004=105、P005=93、P002 unbound → 零回退；
   - P021 72h=144 点、missing=2（≤2）→ SIM-004 新住户约束达成；
   - P021 `space=real` → 503 → SIM-006 隔离语义达成。
   （昼夜节律/事件告警/种子随机性由新套件 22 项测试承载，本轮未逐项重放，留独立审计复现。）

## 缺失的必交产物（不满足完成条件）

按任务包「必交产物」，以下文件未落盘：

1. `report.md`（包版本、实际执行模型、哈希核对结果、编辑清单、六项验收逐项说明、限制）
2. `receipt.md`（摘要、证据索引、声明 implemented 不自签）
3. `evidence/build-output.txt`（`npm run build` 原始输出与退出码）
4. `evidence/progress-output.txt`（`node scripts/progress.mjs --no-open` 原始输出与退出码）
5. 浏览器验证证据（1920×1080）：40 床列表、引擎住户 24h 昼夜趋势、当前观察卡与图表最新点一致的截图与断言记录

（run 目录内 `inputs.json` 为冻结清单原样拷贝，未见执行者哈希复核结论记录——并入 report.md 补交。）

## 结论与状态

- 实现质量信号良好，但按 [证据状态契约](../../spec/delivery-evidence.md)「必交文件真实存在且覆盖本包」，**完成条件未满足，不挂接 implemented**；追踪保持「已派发、待补齐交付」。
- 已向用户转交补交清单（执行会话补齐上述 5 项后交回，不改实现与已落盘证据）；补齐后架构方复核再挂接 implemented，独立审计按克制原则随后合并安排。
