# DASH-UI-LAYOUT-FIX-001 实施报告

- **任务包**：`docs/engineering/task-packages/DASH-UI-LAYOUT-FIX-001.md`
- **冻结版本**：DASH-UI-LAYOUT-FIX-2026-10-15-v1.0
- **执行模型**：kimi-k3
- **run-id**：20261014-181638
- **状态声明**：**implemented**（等待独立审计；本报告不自签验收）

## 1. 实施范围与变更

按冻结任务包保留现有业务实现，仅完成舞台定位修复：

- `src/styles/base.css`
  - `.hall-stage-viewport` 增加定位包含块。
  - `.hall-stage` 改为 `absolute`，以 `left/top: 50%` 配合 `translate(-50%, -50%)` 居中。
  - 移动端复位 absolute/left/top/transform，保持自然文档流、可滚动且不横向裁切。
- `src/views/HallOperationsPerspective.vue`
  - `fitStage()` 使用 `translate(-50%, -50%) scale(s)`，其中 `s = min(innerWidth/1920, innerHeight/1080, 1)`。
- `src/views/HallDevicePerspective.vue`
  - 同上，保持两个大厅视图定位契约一致。

未修改 SPEC、ADR、progress.json、业务口径、数据接口或既有验收语义。

## 2. Chrome 多视口诊断

实际执行脚本：`evidence/scripts/run-layout-diagnostic.mjs`，使用本机 Chrome 与临时 API/Vite 服务，覆盖运营/设备两个视图及 8 个视口：

| 视口 | 运营 | 设备 | 观测舞台盒 |
|---|---:|---:|---|
| 1920×1080 | PASS | PASS | 1920×1080 @(0,0) |
| 1280×720 | PASS | PASS | 1280×720 @(0,0) |
| 1536×864 | PASS | PASS | 1536×864 @(0,0) |
| 1366×768 | PASS | PASS | 1365.333×768 @(0.333,0) |
| 800×600 | PASS | PASS | 800×450 @(0,75) |
| 390×844 | PASS | PASS | 自然流，scrollWidth=390 |
| 2560×1440 | PASS | PASS | 1920×1080 @(320,180) |
| 3840×2160 | PASS | PASS | 1920×1080 @(960,540) |

- **总计**：16/16 PASS。
- 非移动视口：视觉盒中心偏差均为 0.00px（1366×768 的浮点中心误差约 0.00006px），且完整可见。
- 移动视口：无横向裁切，允许纵向自然滚动。
- 缺陷基线与参考结果：`evidence/diagnostic-before.json`、`evidence/diagnostic-after.json`。
- 本次实际复现：`evidence/diagnostic-run.json`。
- 截图：`evidence/shots/run/`；同时保留 before/after 截图目录供独立审计目视复核。

## 3. 命令证据

| 命令 | 结果 | 证据 |
|---|---|---|
| `npm test` | 119/119 通过，退出码 0 | `evidence/test-output.txt` |
| `npm run lint` | 通过，退出码 0 | `evidence/lint-output.txt` |
| `npm run build` | Vite 构建成功，退出码 0 | `evidence/build-output.txt` |
| `npm run progress -- --no-open` | 退出码 0 | `evidence/progress-output.txt` |

Chrome harness 仅有 Node `DEP0190`（shell child-process）弃用提示，不影响命令结果或页面断言。

## 4. 证据与限制

- 输入/哈希清单：`inputs.json`；任务包副本：`inputs/task-package.md`。
- 本次只声明实施完成（implemented），不声明 independently-accepted 或 production-ready。
- 未生成独立审计记录、未修改追踪签收状态、未自签审计。
- 图片已实际由 Chrome 截取并落盘；本报告的几何结论以脚本 DOM/布局断言为准，独立审计者仍可使用 `evidence/shots/` 进行目视复核。
