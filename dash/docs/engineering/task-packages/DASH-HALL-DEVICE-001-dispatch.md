# DASH-HALL-DEVICE-001 派发记录

**派发时间**：2026-01-15  
**执行者**：Gemini 3.8 Flash（通过 Antigravity 或 dsh）  
**任务包**：[DASH-HALL-DEVICE-001.md](DASH-HALL-DEVICE-001.md) v1.0  
**冻结 SPEC**：[hall-device-perspective.md](../../spec/hall-device-perspective.md) v1.0  
**派发方**：用户（架构方已准备完毕）

## 派发指令

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-DEVICE-001.md。

先读适用 AGENTS.md，核对冻结输入哈希，声明假设和编辑范围。
按测试先行流程实现设备维度页面与切换组件（基于演示数据）。

交回报告路径、证据索引、六项验收结果和实际启动命令。
不修改 SPEC/ADR/追踪，缺口交回架构方。

执行模型固定为 Gemini 3.8 Flash；若不可用，报告阻塞，不换模型。
```

## 预期交付

### 产物
- 设备维度页面（`src/views/HallDevicePerspective.vue`）
- 维度切换组件（`src/components/PerspectiveSwitcher.vue`）
- 后台设备聚合接口（`server/routes/device-perspective.mjs`）
- 演示设备台账（≥12 台，7 状态分布）
- 演示告警（≥5 条，3 状态）
- 公共接口测试（`tests/hall-device.test.ts`）

### 验收范围
6 项验收编号：DASH-HALL-DEVICE-001~006
- 设备维度聚合指标正确展示
- 运营→设备 & 设备→运营双向切换
- 切换失败/取消保持原维度
- 供数故障处理
- 演示/真实数据隔离

### 必交证据
- 实施报告（`docs/reference/handoffs/DASH-HALL-DEVICE-001/<run-id>/report.md`）
- 测试日志、Lint 日志、Build 日志
- 6 张浏览器截图（对应 6 项验收）
- 输入文件 manifest（SHA-256）

## 后续流程

1. **等待 Gemini 交回** → 架构方核对必交产物
2. **核对通过** → 派发独立审计包（用户选定审计模型）
3. **独立审计通过** → 升级 independently-accepted
4. **并行推进** → 准备护士台首个切片 SPEC（NA-001~003）

## 已知依赖

- ✅ DASH-HALL-FEED-001~004（已独立验收，无阻塞）
- ✅ 维度切换规格已冻结（perspective-switch.md v1.2）
- ✅ 设备生命周期已冻结（device-lifecycle.md v1.0）
- ⏸️ 真实 MySQL 接入暂缓（双轨推进策略，演示路径先行）

## 风险提示

- Gemini 已成功交付 FEED-001（4 项验收全通过），DEVICE-001 高度相似，成功率高
- 若交付质量不符合规范，架构方会要求修订（参考 PREP-001 修订流程）
- 独立审计模型由用户按次自由选择（不预设固定模型）

---

**状态**：等待 Gemini 3.8 Flash 交回实施报告
