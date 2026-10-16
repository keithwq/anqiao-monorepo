# DASH-HALL-CRUISE-001 派发文档

**版本**: DASH-HALL-CRUISE-ENGINE-2026-10-16-v1.0  
**派发时刻**: 2026-10-16T23:50:00+08:00  
**派发方**: 架构 agent（当前会话）  
**执行模型**: deepseek-v4.1-flash（deepseek-official/deepseek-flash，用户指定）  
**任务类型**: 实施

---

## 派发指令

工作目录：`D:\Project\中科安樵\dash`

先读入口文档：
- `AGENTS.md`

再执行任务包：
- `docs/engineering/task-packages/DASH-HALL-CRUISE-001.md`

---

## 交付要求

按任务包要求：
1. 核对 `DASH-HALL-CRUISE-001.inputs.json` 冻结输入（SHA-256）
2. 测试先行实现大厅巡航引擎切片
3. 完成六项验收（DASH-HALL-CRUISE-001~006）与浏览器验证
4. 交回报告路径、证据索引、测试结果
5. 声明 `implemented`，不自审
6. 不改 SPEC/ADR/追踪，缺口交回架构方

---

## 派发依据

- 任务包：[DASH-HALL-CRUISE-001.md](../../engineering/task-packages/DASH-HALL-CRUISE-001.md)
- inputs.json：[DASH-HALL-CRUISE-001.inputs.json](../../engineering/task-packages/DASH-HALL-CRUISE-001.inputs.json)
- 裁决记录：[DASH-HALL-CRUISE-001-decision.md](../../engineering/reviews/DASH-HALL-CRUISE-001-decision.md)
- 口径源：[hall-cruise.md](../../spec/hall-cruise.md) v1.0（frozen）
