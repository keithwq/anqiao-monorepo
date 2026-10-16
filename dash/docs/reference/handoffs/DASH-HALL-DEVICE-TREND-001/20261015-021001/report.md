# DASH-HALL-DEVICE-TREND-001 实施报告

- **run-id**：20261015-021001
- **包版本**：DASH-HALL-DEVICE-TREND-2026-10-15-v1.0
- **执行模型**：kimi-k3（DeepSeek Harness coding agent；本会话执行，中途未更换）
- **状态**：implemented（待独立审计；本报告不构成独立验收）
- **环境**：Windows；Node v24.13.1；npm 11.13.0；Vitest 5.0.4；Chrome（puppeteer-core）

## 1. 输入核对

冻结输入与基线哈希复核见 [inputs.json](inputs.json)。冻结 SPEC/AGENTS 8/8 一致；4 个授权基线文件已核对。未修改 SPEC、ADR、progress.json。

## 2. 实施内容

仅修改任务包允许的 4 个文件：

- `server/routes/device-perspective.mjs`：新增确定性 DT1~DT4 近 7 日设备趋势；7 个 Asia/Shanghai 日期点；在线率按应在线设备分母计算；采样量按 sampling 设备有效观察次数的演示固定公式；空设备系集产生全空趋势；演示快照携带 `trend`，真实空间不携带。
- `server/hall-api.mjs`：增加仅演示场景可用的 `expired` 与 `trend-empty`；保留 real 503、供数故障 503 与既有路由错误语义。
- `src/views/HallDevicePerspective.vue`：运行与数据质量卡内新增「当日 / 近 7 日」页签；近 7 日渲染在线率、采样量两条独立 SVG 折线；实现空趋势、过期保留、单位/窗口/来源标签；不新增顶层网格行。
- `tests/hall-device.test.ts`：测试先行新增趋势契约、公式、边界、隔离、过期、泄漏与回归断言。

最终授权文件 SHA-256：

```text
1C98FA08F41F90DCD91793F040C9A61A3609DAFF45C31992119C834EBB98A7CC  server/routes/device-perspective.mjs
99D3FF64DFFD1A66A37448219BAC9391C3B0C4BC5FBA4EEEBACD041E663B6E5D  server/hall-api.mjs
C5DBB6FE24D3F237808CEB9CA3E1EFA33BBD4E0F0508CC5B56328BAA10DD4270  src/views/HallDevicePerspective.vue
22D1A4011E034ABD5ADC1174198459C1FE28B430BDE88AC578A45036BEA773A1  tests/hall-device.test.ts
```

## 3. 测试先行与工程门禁

- 初始红灯：4 failed / 115 passed / 119，退出码 1；原始日志见 `evidence/test-initial-failure.log`。
- 最终 `npm test`：119/119 passed，退出码 0；见 `evidence/test-output.txt`。
- `npm run lint`：退出码 0；见 `evidence/lint-output.txt`。
- `npm run build`：Vite 构建成功，退出码 0；见 `evidence/build-output.txt`。
- `npm run progress -- --no-open`：退出码 0；见 `evidence/progress-output.txt`。

## 4. 四项验收覆盖

### DASH-HALL-DEVICE-TREND-001 — implemented

标准演示快照 `trend.window='7d'`，恰 7 个升序点；在线率序列为 `[9/12, 11/12, 10/12, 8/12, 10/12, 11/12, 10/12]`；采样量序列为 `[292, 275, 340, 0, 324, 308, 324]`；D-0 与当日 KPI 对齐；快照和趋势有效期均为 300 秒。页面程序化断言验证两个页签、两条独立 SVG 折线、7 点、单位与窗口标签。

### DASH-HALL-DEVICE-TREND-002 — implemented

分母为 0 返回 `onlineRate: null`，界面显示「—」；演示序列含 0 次采样日；空设备系集全序列为空并显示「暂无趋势数据」；两台设备的在线率仍返回数字，不触发人数小样本保护。趋势区没有个体小样本文案；既有健康速览中的体征保护说明保持不变。

### DASH-HALL-DEVICE-TREND-003 — implemented

`space=real` 返回 503 `REAL_SOURCE_NOT_CONNECTED` 且无趋势；供数故障返回 503 `SERVICE_UNAVAILABLE` 且无趋势；expired 场景保留 7 点趋势并标注「快照已过期」；演示快照不含 resident/bed/ward/sim/姓名/财务字段。浏览器断言 28/28 通过。

### DASH-HALL-DEVICE-TREND-004 — implemented

当日 MetricRow、设备聚合、告警、生命周期、维度切换回归通过；页签位于现有运行与数据质量卡内，`stage-main > section` 仍为 3；未新增图表依赖。1920×1080 与 1280×720 截图及程序化浏览器证据已落盘。

## 5. 浏览器证据

脚本及结果：

- `evidence/verify-device-trend-browser.mjs`
- `evidence/browser-verification.json`：28/28 断言通过
- `evidence/screenshot-device-tab-today-1920x1080.png`
- `evidence/screenshot-device-trend-7d-1920x1080.png`
- `evidence/screenshot-device-trend-7d-1280x720.png`（实际尺寸 1280×720）
- `evidence/screenshot-device-trend-expired-1920x1080.png`
- `evidence/screenshot-device-trend-empty-1920x1080.png`

验证使用隔离本地端口 API 3102、Vite 5175，未处置其他会话占用的 3101/5173/5174 进程。

## 6. 限制与交回

真实设备趋势投影仍待 OPEN-02/03；本实现仅提供冻结口径下的本地演示只读路径，不连接真实 MySQL、硬件云或设备直连。状态为 `implemented`，等待架构方按需安排独立审计；不声明独立验收或生产就绪。
