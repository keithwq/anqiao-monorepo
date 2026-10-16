# DASH-OPS-METRICS-001 运营指标字典补充任务包

版本：v1.0。日期：2026-01-15。责任方：Gemini 3.8 Flash（用户已指定执行者）。任务类型：文档补充。

## 任务目标

补充运营维度指标字典，定义首版必交的运营指标公式，关闭 OPEN-07。基于已实现的大厅运营维度前端和演示数据，明确指标计算规则。

## 冻结输入

- **已验收实施**：DASH-HALL-FEED-001~004（independently-accepted）
- **已实现演示数据**：`server/data/demo-beds.json`、`server/data/demo-patients.json`
- **已冻结 SPEC**：[hall-operations-overview.md](../../spec/hall-operations-overview.md) v1.0
- **参考 SPEC**：[institution-boards.md](../../spec/institution-boards.md) v1.1
- **后台核查**：[DASH-BACKEND-RECON-001](../../reference/handoffs/DASH-BACKEND-RECON-001/20261013-120000/recon-report.md)

## 任务范围

补充以下运营指标的**公式定义**（不实施计算逻辑，只定义规则）：

### 1. 入住率（Occupancy Rate）
- **已实现**：`occupied / totalBeds`
- **需补充**：
  - 分母为 0 时的处理（已实现显示"—"）
  - 小样本保护规则（人数 < 5 时是否不展示？）
  - 预约保留床位是否计入总床位？
  - 维护中床位是否计入总床位？

### 2. 照护任务完成率（Care Task Completion Rate）
- **公式**：已完成任务数 / 当日总任务数
- **需明确**：
  - "当日"的定义（0:00~23:59 还是当前班次？）
  - 已取消任务是否计入分母？
  - 过期未完成任务如何处理？
  - 小样本保护规则（任务数 < 5 时？）

### 3. 事件处置率（Event Handling Rate）
- **公式**：已处置事件数 / 当日总事件数
- **需明确**：
  - "事件"包括哪些类型？（告警 / 护理事件 / 突发事件？）
  - "已处置"的定义（handled 状态 还是 handled + dismissed？）
  - 误报是否计入分母？
  - 小样本保护规则（事件数 < 5 时？）

### 4. 小样本保护阈值
- **用户已裁定**：5 人
- **需明确**：
  - 适用于所有聚合指标？
  - 设备数量本身不触发阈值（已明确）
  - 跨机构聚合是否有不同阈值？

## 执行要求

### 1. 前置检查
- 读取适用 AGENTS.md
- 核对已验收的运营维度实现（DASH-HALL-FEED-001）
- 查看演示数据结构（`server/data/demo-beds.json`）

### 2. 补充指标字典
创建 `docs/spec/operations-metrics-dictionary.md` 文件，包含：

```markdown
# 运营维度指标字典

版本：DASH-OPS-METRICS-2026-01-15-v1.0。状态：frozen（首版必交指标）。

## 一、入住率（Occupancy Rate）

**定义**：当前在住床位数占总可用床位数的比例。

**公式**：
```
入住率 = occupied / totalBeds
```

**计算规则**：
- `totalBeds`：总床位数（包含/不包含预约保留和维护中？）
- `occupied`：在住床位数（status = 'occupied'）
- `vacant`：空床数（status = 'vacant'）
- `reserved`：预约保留床位数（status = 'reserved'，是否计入 totalBeds？）

**边界处理**：
- 分母为 0：显示"—"（不显示 0% 或 N/A）
- 小样本保护：（人数 < 5 时是否触发？）

**展示格式**：
- 一位小数百分比（如 60.0%）
- 分母为 0 时显示"—"

---

## 二、照护任务完成率（Care Task Completion Rate）

**定义**：...

## 三、事件处置率（Event Handling Rate）

**定义**：...

## 四、小样本保护规则

**阈值**：5 人（用户已裁定）

**适用范围**：...
```

### 3. 关闭 OPEN-07
在指标字典中明确回答 OPEN-07 的问题：
- 运营指标完整清单（首版必交）
- 每个指标的公式定义
- 边界处理规则
- 小样本保护规则

### 4. 不实施计算逻辑
本任务包**只补充文档**，不修改代码。照护任务完成率和事件处置率的实际计算逻辑在后续切片实现。

## 允许编辑范围

**新增文件**：
- `docs/spec/operations-metrics-dictionary.md`

**不得修改**：
- 已验收的实施代码
- 其他 SPEC 文件
- ADR 或追踪文件

## 完成条件

- `operations-metrics-dictionary.md` 文件存在且完整
- 四个指标公式明确定义
- 小样本保护规则明确
- 边界处理规则明确
- OPEN-07 可据此关闭

## 交回方式

在执行会话回复：

```
DASH-OPS-METRICS-001 已完成运营指标字典补充。

文件路径：docs/spec/operations-metrics-dictionary.md

补充内容：
- 入住率公式与边界处理
- 照护任务完成率公式
- 事件处置率公式
- 小样本保护规则（5人阈值）

OPEN-07 可据此关闭。
```

## 参考资料

- [大厅运营概览 SPEC](../../spec/hall-operations-overview.md)
- [双看板规格](../../spec/institution-boards.md)
- [后台核查报告](../../reference/handoffs/DASH-BACKEND-RECON-001/20261013-120000/recon-report.md)
- [已实现演示数据](../../server/data/demo-beds.json)

---

**派发指令**（待用户发送给 Gemini 3.8 Flash）：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-OPS-METRICS-001.md。

先读适用 AGENTS.md，核对已验收的运营维度实现。
补充运营指标字典文档（docs/spec/operations-metrics-dictionary.md），定义入住率、照护任务完成率、事件处置率公式和小样本保护规则。
只补充文档，不修改代码。

交回文件路径和关闭 OPEN-07 的说明。

执行模型：Gemini 3.8 Flash
```
