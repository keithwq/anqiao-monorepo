# DASH-UI-LAYOUT-FIX-001 实施交接报告

- **任务包**：`docs/engineering/task-packages/DASH-UI-LAYOUT-FIX-001.md`
- **任务包版本**：`DASH-UI-LAYOUT-FIX-2026-10-15-v1.0`
- **run-id**：`20261015-020819`
- **执行模型**：kimi-k3
- **状态声明**：`implemented`（实施与验证证据已落盘，等待独立审计；不自签验收）
- **交付目录**：`docs/reference/handoffs/DASH-UI-LAYOUT-FIX-001/20261015-020819/`

## 一、实施范围与变更

严格按任务包允许范围，仅改动以下三个业务文件：

1. `src/styles/base.css`
   - `.hall-stage-viewport` 增加 `position: relative`，作为舞台绝对定位包含块。
   - `.hall-stage` 改为 `position: absolute; left: 50%; top: 50%`，并以 `translate(-50%, -50%)` 兜底居中。
   - ≤700px 断点复位 `position: static; left/top: auto; transform: none !important`，恢复自然文档流。
2. `src/views/HallOperationsPerspective.vue`
   - `fitStage()` 改为 `translate(-50%, -50%) scale(s)`。
   - 增加移动自然流的单列栅格、可收缩卡片、页眉/页脚换行约束，消除窄视口横向溢出。
3. `src/views/HallDevicePerspective.vue`
   - `fitStage()` 改为 `translate(-50%, -50%) scale(s)`。
   - 增加移动自然流的单列栅格、漏斗/告警区收缩换行及 KPI 文本断行约束，消除窄视口横向溢出。

未修改 SPEC、ADR、接口、业务口径或 `docs/traceability/progress.json`。

## 二、根因与修复结果

原实现是固定 `1920×1080` grid 子项叠加 JS `transform: scale(s)`。任务包记录的缺陷为 1280×720 舞台视觉盒偏移至 `@(320,180)`。修复使用绝对定位中心锚点与自身百分比平移，再叠加缩放：

```css
left: 50%;
top: 50%;
transform: translate(-50%, -50%) scale(s);
```

此组合使任意缩放系数下舞台视觉中心恒等于视口中心，同时保留 1920×1080 固定版式。

## 三、多视口 Chrome 验证

执行命令：

```text
node docs/reference/handoffs/DASH-UI-LAYOUT-FIX-001/20261015-020819/evidence/verify-layout-centering.mjs
```

真实 Chrome：`C:\Program Files\Google\Chrome\Application\chrome.exe`；验证运营/设备两个视图，桌面 7 组视口 + 移动 2 组视口，共 **18/18 checks passed**。

关键测量（两个视图均一致）：

| 视口 | 舞台视觉盒 | scale | 中心偏差 | 可见性 |
|---|---:|---:|---:|---|
| 1920×1080 | `(0,0) 1920×1080` | 1.0000 | `0,0px` | 完整 |
| 1280×720 | `(0,0) 1280×720` | 0.6667 | `0,0px` | 完整 |
| 1536×864 | `(0,0) 1536×864` | 0.8000 | `0,0px` | 完整 |
| 1366×768 | `(0.3,0) 1365.3×768` | 0.7111 | `0,0px` | 完整 |
| 800×600 | `(0,75) 800×450` | 0.4167 | `0,0px` | 完整 |
| 2560×1440 | `(320,180) 1920×1080` | 1.0000 | `0,0px` | 完整 |
| 3840×2160 | `(960,540) 1920×1080` | 1.0000 | `0,0px` | 完整 |

移动 390×844、360×640：两个视图均 `position: static`、`transform: none`、舞台宽度贴合视口、无横向溢出，且 `.hall-stage-viewport` 保持自然流滚动容器。

完整诊断：`evidence/layout-diagnostics.json`。浏览器与服务日志：`evidence/browser-verify.log`、`evidence/dev-api.log`、`evidence/vite-dev.log`。

## 四、回归命令结果

| 命令 | 结果 | 原始日志 |
|---|---|---|
| `npm test` | **119/119 通过，7 个测试文件** | `evidence/test-output.txt` |
| `npm run lint` | **通过，0 错误** | `evidence/lint-output.txt` |
| `npm run build` | **通过，41 modules transformed** | `evidence/build-output.txt` |
| `npm run progress -- --no-open` | **通过**；progress.json 未写入 | `evidence/progress-output.txt` |

## 五、截图索引

截图目录：`evidence/screenshots/`，共 18 张，均由真实 Chrome 自动生成：

- 运营/设备：`operations-1920x1080.png`、`device-1920x1080.png`
- 运营/设备：`operations-1280x720.png`、`device-1280x720.png`
- 运营/设备：`operations-1536x864.png`、`device-1536x864.png`
- 运营/设备：`operations-1366x768.png`、`device-1366x768.png`
- 运营/设备：`operations-800x600.png`、`device-800x600.png`
- 运营/设备：`operations-2560x1440.png`、`device-2560x1440.png`
- 运营/设备：`operations-3840x2160.png`、`device-3840x2160.png`
- 移动：`operations-mobile-390x844.png`、`device-mobile-390x844.png`
- 移动：`operations-mobile-360x640.png`、`device-mobile-360x640.png`

## 六、证据与范围核对

- 输入哈希与最终文件哈希：`inputs.json`。
- `docs/traceability/progress.json` 执行前后 SHA-256 均为 `AF6D9B63B9EE1F252350AB0D0443EEE462AF1D75F6C7EC1614EBC8F78402359B`。
- 本次仅提交任务包允许的三个业务文件；验证脚本、JSON、日志、截图和本报告均落在本 run handoff 目录。
- 既有工作树包含其他项目/切片改动；本次未清理、覆盖或回滚其改动。

## 七、后续

本交回状态为 `implemented`。请由独立审计者按冻结任务包重跑证据并复核反例；本实施报告不替代独立审计。
