# 下一步行动：DASH-HALL-DEVICE-001

> ⚠️ **已归档（2026-10-14，架构方）**：本文件是历史过程快照，内容已过时，不作为当前状态依据。当前状态以 [SPEC-HANDOFF.md](../../SPEC-HANDOFF.md)、[task-packages.md](task-packages.md) 与 [progress.json](../traceability/progress.json) 为准。

架构方：当前架构 agent  
日期：2026-01-15  
用户输入：凯健项目尚未安装，暂无真实数据；首版护士台不含 NA-009/010

## 已完成对齐

✅ **SPEC 更新**：
- 护士台最小动作集收窄至 NA-001~008（NA-009/010 首版非必交）
- OPEN-14 已关闭，回填至 [institution-boards.md](../spec/institution-boards.md)
- [open-decisions.md](open-decisions.md) 已更新至 v0.7

✅ **架构决策**：
- 双轨推进策略（[DASH-STRATEGY-001.md](task-packages/DASH-STRATEGY-001.md)）
  - 轨道 A：演示路径立即推进，建立可运行骨架
  - 轨道 B：真实接入预留契约，等待 saas 接口资料

✅ **SPEC 已冻结**：
- [hall-device-perspective.md](../spec/hall-device-perspective.md) v1.0
  - 设备维度 4 类聚合指标定义
  - 维度切换交互流程
  - 6 项验收编号（DASH-HALL-DEVICE-001~006）

✅ **实施包已就绪**：
- [DASH-HALL-DEVICE-001.md](task-packages/DASH-HALL-DEVICE-001.md)
  - 冻结输入、验收范围、允许编辑文件
  - 测试先行流程、必交产物、完成条件

## 立即可派发

### 派发对象
Gemini 3.8 Flash（通过 Antigravity 或 dsh）

### 派发指令

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-DEVICE-001.md。

先读适用 AGENTS.md，核对冻结输入哈希，声明假设和编辑范围。
按测试先行流程实现设备维度页面与切换组件（基于演示数据）。

交回报告路径、证据索引、六项验收结果和实际启动命令。
不修改 SPEC/ADR/追踪，缺口交回架构方。

执行模型固定为 Gemini 3.8 Flash；若不可用，报告阻塞，不换模型。
```

### 预期交付
- 设备维度页面（4 类聚合指标）
- 维度切换组件（密码输入、双向切换）
- 本地演示数据供数接口
- 演示设备台账（≥12 台，7 状态分布）
- 演示告警（≥5 条，3 状态）
- 6 项验收通过（测试 + 浏览器验证）

### 后续流程
1. Gemini 交回实施报告与证据
2. 架构方核对必交产物
3. 派发独立审计包（用户选定审计模型）
4. 独立审计通过后升级 independently-accepted

## 并行准备（不阻塞派发）

### ✅ 护士台首个切片 SPEC（已完成）
- **已冻结**：[nurse-station-phase1.md](../spec/nurse-station-phase1.md) v1.0
- **实施包就绪**：[DASH-NURSE-PHASE1-001.md](task-packages/DASH-NURSE-PHASE1-001.md)
- 范围：NA-001~003（床位/对象列表、选中对象、查看观察）
- 8 项验收定义（DASH-NURSE-001~008）
- 基于演示数据（≥20 张床位、12 有观察对象）
- 首版只读路径，无写操作

**可立即派发**：用户决定是否与 DEVICE-001 并行执行

---

### 真实接入契约文档（待编写）
- 范围：NA-001~003（床位/对象列表、选中对象、查看观察）
- 只读展示路径，无写操作
- 基于演示数据

### 真实接入契约文档
- dash ↔ saas 后台公共接口协议
- 预留照护任务、入住历史等适配器接口
- saas 接口对接清单（等待 saas 团队确认）

## 不阻塞事项

- OPEN-02/03（真实 MySQL 映射）→ 等待 saas 接口资料
- OPEN-04（隔离实施方案）→ 基于演示数据先行，真实适配器预留
- OPEN-07（指标字典）→ 设备维度指标已冻结，运营维度补充中

---

**架构方下一步**（派发 DEVICE-001 后）：
1. 冻结护士台首个切片 SPEC（NA-001~003）
2. 编写真实接入契约文档
3. 准备 saas 接口对接清单
4. 等待 Gemini 交回 DEVICE-001 实施报告
