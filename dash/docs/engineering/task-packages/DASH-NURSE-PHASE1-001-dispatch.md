# DASH-NURSE-PHASE1-001 派发记录

**派发时间**：2026-01-15  
**执行者**：Gemini 3.8 Flash（已指定执行者）  
**任务包**：[DASH-NURSE-PHASE1-001.md](DASH-NURSE-PHASE1-001.md) v1.0  
**冻结 SPEC**：[nurse-station-phase1.md](../../spec/nurse-station-phase1.md) v1.0  
**派发方**：用户（架构方已准备完毕）

## 实施范围

护士台首个切片（Phase 1）：只读展示路径

**实施内容**：
- NA-001：查看床位/对象列表（≥20 张床位，5 种状态分布）
- NA-002：选中对象进入工作区（高亮、URL 参数、详情展示）
- NA-003：查看对象当前观察（心率/血氧/体温/血压、时效性、异常标识）

**八项验收**：
1. DASH-NURSE-001：床位列表正确展示
2. DASH-NURSE-002：选中床位进入工作区
3. DASH-NURSE-003：查看对象当前观察
4. DASH-NURSE-004：对象未绑定设备的处理
5. DASH-NURSE-005：数据过期的处理
6. DASH-NURSE-006：供数故障处理
7. DASH-NURSE-007：演示/真实数据隔离
8. DASH-NURSE-008：空床处理

## 关键约束

- **视口**：1920×1080（护士工作站标准）
- **布局**：左侧床位列表 320px + 右侧工作区
- **首版简化**：不含交班/护理记录（NA-009/010）、无写操作、无工作人员登录
- **演示数据**：≥20 张床位（12 有观察、3 告警、2 无数据、1 离线、2 空床）

## 预期交付

### 必交产物
- report.md（实施报告）
- receipt.md（简要摘要）
- inputs.json（输入哈希）
- evidence/（测试日志、lint 日志、build 日志、8 张截图）
- evidence/demo-beds.json（演示床位台账）
- evidence/demo-patients.json（演示对象信息）
- evidence/demo-observations.json（演示观察数据）

### 测试要求
- 单元测试（Vitest）
- 公共接口测试（curl / fetch）
- 浏览器验证（8 项截图）

### 状态
- 声明 implemented，等待独立审计

## 后续流程

1. **等待 Gemini 交回** → 架构方核对必交产物
2. **核对质量** → 确认八项验收覆盖
3. **派发审计包** → DASH-NURSE-PHASE1-AUDIT-001（用户选定审计模型）
4. **独立审计** → 预计 1-2 小时
5. **生成裁决** → 升级状态 independently-accepted

## 并发执行

- **DEVICE 审计**：GLM-5.3(High档)，预计 1-2 小时
- **NURSE 实施**：Gemini 3.8 Flash，预计 1-2 天
- 执行时间线**不重叠**（DEVICE 审计可能先完成）

---

**状态**：等待 Gemini 交回护士台实施报告
