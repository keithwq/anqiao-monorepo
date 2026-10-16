# DASH-UI-LAYOUT-FIX-001 交付任务包

版本：DASH-UI-LAYOUT-FIX-2026-10-15-v1.0。任务类型：缺陷修复。范围：大厅运营/设备舞台在冻结的 1920×1080 与 1280×720 等比缩放基线下正确居中。

## 已证实缺陷

在真实 Chrome 多视口诊断中，1280×720 视口的 `.hall-stage` 渲染盒为 `1280×720 @(320,180)`，中心偏离视口中心 `(640,360)`；1536×864、1366×768 同样右下偏移。2560×1440 主舞台正常。根因是固定 1920×1080 grid 子项与 transform scale 组合的定位偏移。

## 允许修改

- `src/styles/base.css`
- `src/views/HallOperationsPerspective.vue`
- `src/views/HallDevicePerspective.vue`
- 新增/修改布局回归测试或 `.tmp_verify` 诊断证据；不得修改业务口径、SPEC、数据接口或既有验收语义。

## 完成条件

1. 1920×1080 舞台仍 1:1；1280×720、1536×864、1366×768、800×600 的舞台视觉盒中心与视口中心偏差 ≤1px，完整可见。
2. 2560×1440/3840×2160 保持 1920×1080 居中；≤700px 移动自然流保持可滚动，不横向裁切。
3. 不改固定设计版式与颜色令牌；`npm test`、`npm run lint`、`npm run build`、`npm run progress -- --no-open` 全绿。
4. 交回实际诊断 JSON、截图路径、命令和变更清单；不得修改 progress.json 签收状态。
