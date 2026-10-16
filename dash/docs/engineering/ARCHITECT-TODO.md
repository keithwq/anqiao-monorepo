# 架构方待办清单

> ⚠️ **已归档（2026-10-14，架构方）**：本文件是历史过程快照，内容已过时，不作为当前状态依据。当前状态以 [SPEC-HANDOFF.md](../../SPEC-HANDOFF.md)、[task-packages.md](task-packages.md) 与 [progress.json](../traceability/progress.json) 为准。

日期：2026-01-15  
当前状态：DASH-HALL-DEVICE-001 已派发给 Gemini 3.8 Flash

## 立即进行（与 DEVICE-001 并行）

### 1. ✅ 准备护士台首个切片 SPEC（已完成）
**范围**：NA-001~003（床位/对象列表、选中对象、查看观察）  
**状态**：已冻结

**输出文件**：
- ✅ `docs/spec/nurse-station-phase1.md` v1.0（frozen）
- ✅ `docs/engineering/task-packages/DASH-NURSE-PHASE1-001.md` v1.0（实施包就绪）

**下一步**：等待 DEVICE-001 完成后派发，或用户决定并行派发

---

### 2. 编写真实接入契约文档
**目标**：明确 dash ↔ saas 后台的接口预期，等待 saas 团队确认

**待明确内容**：
- dash 需要的业务实体清单（床位、入住、照护任务、告警、设备绑定）
- 每个实体的必需字段与可选字段
- 授权模型（工作人员身份、岗位范围、操作权限）
- 真实/演示空间隔离标识（`isDemo` 字段或独立库？）

**输出文件**：`docs/spec/backend-integration-contract.md`（draft）

---

### 3. 补充运营维度指标字典
**范围**：完善 OPEN-07，定义首版必交的运营指标公式

**待冻结指标**（基于 hall-operations-overview.md 补充）：
- 入住率（已有切片定义，补充详细公式）
- 照护任务完成率（分子：已完成任务数；分母：当日总任务数）
- 事件处置率（分子：已处置事件数；分母：当日总事件数）
- 小样本保护规则（人数 < 5 不展示，已裁定）

**输出文件**：`docs/spec/operations-metrics-dictionary.md`（frozen 后可用于真实接入验收）

---

## 等待 Gemini 交回后

### 4. 核对 DEVICE-001 交付质量
**检查清单**：
- [ ] 必交文件全部存在（report.md + evidence/ + inputs.json + receipt.md）
- [ ] 6 项验收在报告中逐项覆盖
- [ ] 测试全部通过（0 failed）
- [ ] Lint 与 Build 无错误
- [ ] 6 张截图已实际目视并说明
- [ ] 不修改 SPEC/ADR/追踪文件
- [ ] 声明 implemented（不自签验收）

**如有缺口**：
- 轻微记录缺口（如 session ID 缺失）→ 记录限制，不阻塞
- 验收未覆盖或测试失败 → 要求修订
- SPEC/ADR 被修改 → 要求回退并补正

---

### 5. 派发 DEVICE-001 独立审计包
**执行者**：用户选定审计模型（deepseek-v4.1-flash / glm-5.3-flash / deepseek-v4-pro / grok4.7 / mimo 等）

**审计包文件**：`docs/engineering/task-packages/DASH-HALL-DEVICE-AUDIT-001.md`（参考 FEED-AUDIT-001 结构）

**审计范围**：
- 独立复现 6 项验收（启动本地服务、HTTP 验证、浏览器验证）
- 反例与边界检查（错误密码、供数故障、演示/真实混合）
- 回归检查（运营维度不受影响、lint/test/build 通过）
- 证据落盘（audit-report.md + audit-record.json + 原始日志/截图）

---

### 6. 独立审计通过后
**架构方动作**：
- 核对审计记录（独立会话、逐项 closed、证据完整）
- 生成架构裁决文件（`docs/engineering/reviews/DASH-HALL-DEVICE-001-acceptance.md`）
- 升级追踪状态：DASH-HALL-DEVICE-001~006 → **independently-accepted**
- 更新进度工具（`npm run progress`）

**下一派发**：
- 护士台首个切片（NA-001~003），SPEC 已冻结后派发

---

## 中长期准备（不紧急）

### 7. saas 接口对接清单
等待 saas 团队提供公共接口文档或 API 清单，确认：
- 照护任务权威来源（哪个服务/库维护？）
- 入住/退住历史记录（是否有专门表？）
- 设备绑定有效期（绑定表是否有 `validFrom` / `validTo`？）
- 真实/演示空间标识（`isDemo` 字段还是独立 MySQL 库？）

### 8. 凯健项目安装时间表
跟踪凯健（苏州）设备安装进度：
- 预计安装时间？
- 首批设备数量？
- 安装验收标准？
- 真实数据何时可用于联调？

### 9. 小样本阈值最终确认
用户已裁定 5 人，但需在真实接入前再次确认：
- 5 人阈值是否适用于所有聚合指标？
- 设备数量本身不触发阈值（已明确）
- 跨机构聚合是否有不同阈值？

---

## 架构方优先级（建议）

1. **高优先**：准备护士台 SPEC（与 DEVICE-001 并行，不等待）
2. **中优先**：补充运营指标字典（OPEN-07 部分关闭）
3. **低优先**：真实接入契约文档（等待 saas 接口资料，不阻塞演示路径）

---

**当前等待项**：Gemini 3.8 Flash 交回 DEVICE-001 实施报告  
**预计时间**：1-2 天（参考 FEED-001 历史耗时）
