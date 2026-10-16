# dash 前端 UI 设计资产门户

版本：DASH-UI-DESIGN-2026-01-15-v1.0（**frozen**，用户 2026-01-15 视觉确认通过）。
规范文本：[../spec/ui-design-language.md](../spec/ui-design-language.md)（原则/令牌/版式/验收映射/不变量）。

## 打开方式（真实人类视线核验）

`mockups/` 下每个文件均为**自包含静态 HTML**，双击即可在浏览器打开；画布固定 1920×1080 并随窗口等比缩放，渲染效果与 `screenshots/` 的 PNG（puppeteer 1920×1080 实渲）一致。

| 画面 | 设计稿 | 实渲图 | 对应冻结 SPEC |
| --- | --- | --- | --- |
| 大厅 · 机构运营维度 | [mockups/hall-operations.html](mockups/hall-operations.html) | ![hall-operations](screenshots/hall-operations.png) | [hall-operations-overview](../spec/hall-operations-overview.md) |
| 大厅 · 核心设备维度 | [mockups/hall-device.html](mockups/hall-device.html) | ![hall-device](screenshots/hall-device.png) | [hall-device-perspective](../spec/hall-device-perspective.md) |
| 大厅 · 维度切换密码弹层 | [mockups/hall-switch.html](mockups/hall-switch.html) | ![hall-switch](screenshots/hall-switch.png) | [perspective-switch](../spec/perspective-switch.md)（双兼容输入已裁定） |
| 护士台 · 浅色作业区 | [mockups/nurse-station.html](mockups/nurse-station.html) | ![nurse-station](screenshots/nurse-station.png) | [nurse-station-phase1](../spec/nurse-station-phase1.md) |
| 状态视觉语言总表 | [mockups/states.html](mockups/states.html) | ![states](screenshots/states.png) | [error-protocol](../spec/error-protocol.md) + 隔离模型 |

令牌源文件：[tokens.css](tokens.css)。实施切片引用此文件；品牌色替换只改 `:root` 变量。

## 重要边界（防误读）

- 设计稿中数值为合成占位或与已冻结算例一致（运营页四床位数 40/24/12/4 与 [DASH-HALL-OVERVIEW-002](../spec/hall-operations-overview.md) 算例一致）；**不是业务数据承诺，不代表真实接入已完成**。
- 标注 `待冻结` 的面板中：「今日照护服务与事件」指标口径已随 OPEN-07 关闭冻结（[operations-metrics-dictionary](../spec/operations-metrics-dictionary.md) v1.0），真实权威来源仍挂 OPEN-02；「近 7 日入住趋势」口径未定（需历史快照投影），未冻结前不进入实施包。
- 设备生命周期命名冲突（OPEN-15）已于 2026-01-15 裁决：以 [device-lifecycle](../spec/device-lifecycle.md) 为准，[hall-device-perspective](../spec/hall-device-perspective.md) 已升 v1.1 完成命名对齐；设计稿保留设备生命周期面板展示新 7 态。
- 换肤实施排队规则：须等待 NURSE 审计收口之后派发（DEVICE F-01/F-02/F-03 修订已于 2026-01-15 终裁闭环，见 [最终裁决](../engineering/reviews/DASH-HALL-DEVICE-001-final-acceptance.md)），且实现截图须与本目录实渲图同屏对比验收（[ui-design-language §6.2](../spec/ui-design-language.md)）。

## 重新渲染

```bash
node .tmp_verify/capture-design.mjs            # 全部五张
node .tmp_verify/capture-design.mjs hall-device # 单张
```

依赖 `puppeteer-core` + 系统 Chrome（`C:\Program Files\Google\Chrome\Application\chrome.exe`），与既有审计脚本同一工具链。
