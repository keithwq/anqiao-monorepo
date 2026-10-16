# DASH-HALL-DEVICE-TREND-001 回执

- **run-id**：20261015-021001
- **包版本**：DASH-HALL-DEVICE-TREND-2026-10-15-v1.0
- **执行模型**：kimi-k3（DeepSeek Harness coding agent；本会话执行，中途未更换）
- **状态**：**implemented（等待独立审计；本回执不构成独立验收）**

## 摘要

大厅核心设备「运行与数据质量」卡已加入「当日 / 近 7 日」页签。近 7 日随演示快照返回 7 个 Asia/Shanghai 日点，渲染在线率与采样量两条独立 SVG 折线，覆盖分母为 0、无采样日、全空趋势、过期保留、真实未接入、供数故障和数据隔离边界。既有设备聚合、告警、生命周期、切换与页面版式保持。

## 结果

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 测试先行 | 红灯 4/119；随后绿灯 119/119 | `evidence/test-initial-failure.log`、`evidence/test-output.txt` |
| Lint | 通过，退出码 0 | `evidence/lint-output.txt` |
| Build | 通过，退出码 0 | `evidence/build-output.txt` |
| Progress | 通过，退出码 0 | `evidence/progress-output.txt` |
| 浏览器 | 28/28 断言通过 | `evidence/browser-verification.json` |
| 截图 | 1920×1080 与实际 1280×720 | `evidence/screenshot-*.png` |

## 验收覆盖

- **DASH-HALL-DEVICE-TREND-001**：7 点升序、DT2 在线率、DT3 采样量、D-0 对齐、300s 有效期、双 SVG 折线与标签。
- **DASH-HALL-DEVICE-TREND-002**：`—`、0 次、暂无趋势数据、设备指标不触发人数小样本保护。
- **DASH-HALL-DEVICE-TREND-003**：real 503 无趋势、故障 503 无回退、过期保留、演示响应无禁止字段。
- **DASH-HALL-DEVICE-TREND-004**：既有设备切片与切换回归、页签卡内布局、四项工程门禁。

## 证据索引

- `inputs.json`：派发输入逐项 SHA-256 复核。
- `evidence/test-initial-failure.log`：测试先行红灯原始日志。
- `evidence/test-output.txt`：最终测试原始日志。
- `evidence/lint-output.txt`、`build-output.txt`、`progress-output.txt`：门禁原始日志。
- `evidence/verify-device-trend-browser.mjs`：浏览器复核脚本。
- `evidence/browser-verification.json`：28/28 程序化断言与网络记录。
- `evidence/screenshot-device-tab-today-1920x1080.png`：当日页签回归。
- `evidence/screenshot-device-trend-7d-1920x1080.png`：7 日双序列趋势。
- `evidence/screenshot-device-trend-7d-1280x720.png`：1280×720 等比缩放。
- `evidence/screenshot-device-trend-expired-1920x1080.png`：过期保留。
- `evidence/screenshot-device-trend-empty-1920x1080.png`：暂无趋势数据。

真实趋势投影仍待 OPEN-02/03；未修改 SPEC、ADR、progress.json；未声明独立验收。
