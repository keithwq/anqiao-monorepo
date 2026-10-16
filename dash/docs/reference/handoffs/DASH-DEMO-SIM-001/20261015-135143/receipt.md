# DASH-DEMO-SIM-001 实施收据

- 包版本：DASH-DEMO-SIM-2026-10-15-v1.0
- 实际执行模型：**qwen3.8-max-0902**（阿里云通义千问，用户按次派发时指定的实施执行模型；中途未更换）
- 日期：2026-10-15
- 状态：**implemented（等待独立审计，不自审）**

## 一、哈希核对

执行前以 PowerShell `Get-FileHash -Algorithm SHA256` 复算 `DASH-DEMO-SIM-001.inputs.json` 全部冻结输入与基线工作树条目，**21/21 全部一致**（详见 `report.md` 第 2 节）。`docs/reference/handoffs/DASH-DEMO-SIM-001/20261015-135143/inputs.json` 与派发时输入逐字节一致（SHA-256 `B8206437BD2CE4E84D84AF75C7192B5CDE7EE7B30C4BCA07FAB9C0F6C60B9DCF`）。

## 二、必交产物清单

1. `report.md`（包版本、实际执行模型、inputs.json 哈希核对结果、编辑清单、六项验收逐项说明、限制）——已落盘。
2. `receipt.md`（摘要、证据索引、声明 implemented 不自签）——已落盘。
3. `evidence/build-output.txt`（npm run build 原始输出与退出码）——已落盘。
4. `evidence/progress-output.txt`（node scripts/progress.mjs --no-open 原始输出与退出码）——已落盘。
5. 浏览器验证证据（1920×1080）：护士台 40 床列表、引擎住户 24h 昼夜趋势、当前观察卡与图表最新点一致的截图与断言记录——已落盘（4 张截图 + assertions.log）。

## 三、声明

本包完成六项验收（DASH-DEMO-SIM-001~006），测试全绿、lint/build/progress 退出码 0；既有全部套件零回退。**声明 implemented，等待独立审计，不自审**。不改 SPEC/ADR/追踪签收状态；规范缺口已无。

## 四、证据索引

- `report.md`：包详情 + 六项验收逐项说明
- `receipt.md`：摘要 + 声明
- `evidence/build-output.txt`：npm run build 原始输出与退出码
- `evidence/progress-output.txt`：node scripts/progress.mjs --no-open 原始输出与退出码
- `evidence/lint-output.txt`：npm run lint 原始输出与退出码
- `evidence/test-output.txt`：npm test 原始输出与退出码（158/158 通过）
- `evidence/browser-assertions.log`：7/7 浏览器断言通过记录
- `evidence/browser-bed-list-40.png`、`browser-current-obs-consistency.png`、`browser-trend-circadian.png`、`browser-alert-beds.png`：浏览器验证截图
- `evidence/inputs.json`：执行时输入哈希复核

所有产物落盘于 `docs/reference/handoffs/DASH-DEMO-SIM-001/20261015-135143/`。已完成。