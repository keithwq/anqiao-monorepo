# DASH-NURSE-PHASE1-001 实施任务包

版本：v1.0。日期：2026-01-15。责任方：Gemini 3.8 Flash（用户已指定执行者）。任务类型：实施。

## 任务目标

实现护士台首个切片（Phase 1）：对象定位与观察展示（NA-001~003），基于冻结 SPEC 通过八项验收。首版只读展示路径，无写操作。

## 冻结输入

- SPEC：[nurse-station-phase1.md](../../spec/nurse-station-phase1.md) v1.0
- 依赖 SPEC：
  - [institution-boards.md](../../spec/institution-boards.md) v1.1（护士台最小动作集定义）
  - [device-lifecycle.md](../../spec/device-lifecycle.md) v1.0
  - [data-isolation-model.md](../../spec/data-isolation-model.md) v1.0
  - [error-protocol.md](../../spec/error-protocol.md) v1.0
- 已验收前置：DASH-HALL-FEED-001~004（independently-accepted）
- 工作树基准：当前 main 分支（包含已验收的大厅运营维度实现）

输入清单文件：`DASH-NURSE-PHASE1-001.inputs.json`（本包同级目录，执行前生成）

## 验收范围

按 SPEC 第 7 节八项验收编号：

1. **DASH-NURSE-001**：床位列表正确展示
2. **DASH-NURSE-002**：选中床位进入工作区
3. **DASH-NURSE-003**：查看对象当前观察
4. **DASH-NURSE-004**：对象未绑定设备的处理
5. **DASH-NURSE-005**：数据过期的处理
6. **DASH-NURSE-006**：供数故障处理
7. **DASH-NURSE-007**：演示/真实数据隔离
8. **DASH-NURSE-008**：空床处理

## 允许编辑范围

**新增文件**（推荐结构，实际路径可调整）：
- `src/views/NurseStation.vue`（护士台主页面）
- `src/components/nurse/BedList.vue`（床位列表组件）
- `src/components/nurse/PatientWorkspace.vue`（对象工作区组件）
- `src/components/nurse/ObservationCard.vue`（观察数据卡片组件）
- `server/routes/nurse-api.mjs`（护士台供数接口）
- `server/data/demo-beds.json`（演示床位台账）
- `server/data/demo-patients.json`（演示对象信息）
- `server/data/demo-observations.json`（演示观察数据）
- `tests/nurse-station.test.ts`（公共接口测试）

**可修改文件**：
- `src/router/index.ts`（新增护士台路由）
- `server/start.mjs`（注册护士台路由）
- `vite.config.ts` / `vitest.config.ts`（如需调整配置）

**不得修改**：
- 已验收的大厅维度页面（运营/设备）
- SPEC、ADR、追踪文件
- 其他人实现的无关模块

## 执行要求

### 1. 前置检查
- 读取适用 AGENTS.md
- 核对输入清单 SHA-256（运行 `node scripts/hash-inputs.mjs DASH-NURSE-PHASE1-001`）
- 声明假设、允许编辑范围与依赖

### 2. 测试先行
先编写**失败的公共接口测试**：
```typescript
// tests/nurse-station.test.ts
describe('DASH-NURSE Phase 1 护士台供数', () => {
  it('DASH-NURSE-001: GET /api/nurse/bed-list 返回床位列表', async () => {
    const res = await fetch('http://localhost:3100/api/nurse/bed-list?space=demo')
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data.beds).toBeInstanceOf(Array)
    expect(data.beds.length).toBeGreaterThanOrEqual(20)
    // 覆盖不同床位状态：在住+有观察、告警、无数据、离线、空床
  })
  
  it('DASH-NURSE-003: GET /api/nurse/patient/{id}/observations 返回观察数据', async () => {
    const res = await fetch('http://localhost:3100/api/nurse/patient/DEMO-P001/observations?space=demo')
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toHaveProperty('heartRate')
    expect(data).toHaveProperty('bloodOxygen')
    expect(data).toHaveProperty('temperature')
    expect(data).toHaveProperty('bloodPressure')
    expect(data).toHaveProperty('observationTime')
    expect(data).toHaveProperty('deviceSIM')
  })
  
  it('DASH-NURSE-006: 供数故障返回 503', async () => {
    // 模拟后台故障
  })
  
  // ... 其他测试
})
```

运行 `npm test`，确认失败（红）。

### 3. 最小实现
- 创建护士台主页面（左侧床位列表 + 右侧对象工作区）
- 实现后台演示数据供数接口：
  - `GET /api/nurse/bed-list?space=demo`（床位列表）
  - `GET /api/nurse/patient/{patientId}?space=demo`（对象详情）
  - `GET /api/nurse/patient/{patientId}/observations?space=demo`（观察数据）
- 提供演示床位台账（≥20 张床位，覆盖 5 种状态分布）
- 提供演示对象信息（脱敏姓名、性别、年龄、入住日期、护理等级）
- 提供演示观察数据（12 个有观察对象，10 正常 + 2 异常）
- 实现床位列表筛选（搜索床位号/姓名、筛选有告警/无数据）
- 实现选中床位逻辑（高亮、URL 参数更新、工作区刷新）
- 实现观察数据卡片（心率/血氧/体温/血压、采样时间、设备信息、异常标识）
- 实现状态处理（无数据/过期/故障/空床）

### 4. 转绿与重构
- 运行 `npm test`，确认全部通过
- 运行 `npm run lint`，无错误
- 运行 `npm run build`，构建成功
- 必要重构，保持测试绿色

### 5. 浏览器验证
启动本地服务：
```bash
# 终端 1
npm run dev:api

# 终端 2
npm run dev
```

手工验证八项（1920×1080 视口）：
1. 打开护士台首页（如 `/nurse`），检查床位列表（≥20 张床位，含床位号、姓名、状态标识）
2. 点击床位 201，检查左侧高亮、右侧工作区展示对象详情、URL 更新为 `?bed=201`
3. 检查对象工作区的观察数据卡片（心率、血氧、体温、血压、采样时间、设备 SIM）
4. 切换到未绑定设备的对象（如 202），检查显示"该对象暂未绑定健康守护仪"
5. 切换到数据过期的对象（如 203，最近 30 分钟无采样），检查显示"数据过期（XX:XX）"，卡片背景变灰
6. 停止 `dev:api`，刷新页面，检查显示"数据加载失败"
7. 检查演示数据与真实数据隔离（后台 `isDemo` 标识）
8. 点击空床（如 210），检查显示"床位 210 当前空床"，无对象信息

截图保存到证据目录。

### 6. 证据收集
- Git 提交（或工作树快照）
- 测试计数（通过/失败/跳过）
- Lint 与 Build 日志
- 8 张浏览器截图（对应八项验收，1920×1080）
- 输入文件 manifest（SHA-256）

## 必交产物

在 `docs/reference/handoffs/DASH-NURSE-PHASE1-001/<run-id>/` 创建：

1. **report.md**
   - 任务包版本
   - 执行模型（Gemini 3.8 Flash）
   - 输入哈希核对结果
   - 实际编辑文件清单
   - 八项验收逐项说明
   - 测试结果（计数 + 原始日志）
   - Lint 与 Build 结果
   - 浏览器验证步骤与截图引用
   - 已知限制与开放缺口

2. **evidence/** 子目录
   - `test-output.txt`（npm test 原始输出）
   - `lint-output.txt`（npm run lint 原始输出）
   - `build-output.txt`（npm run build 原始输出）
   - `screenshot-001.png` ~ `screenshot-008.png`（八项验收截图，1920×1080）
   - `demo-beds.json`（演示床位台账副本）
   - `demo-patients.json`（演示对象信息副本）
   - `demo-observations.json`（演示观察数据副本）

3. **inputs.json**
   - 被冻结输入文件清单与 SHA-256
   - Git commit hash（或工作树快照标识）

4. **receipt.md**
   - 简要执行摘要
   - 证据索引
   - 声明状态：implemented（不自签验收）

## 完成条件

- 所有必交文件真实存在且非空
- 八项验收在报告中逐项覆盖
- 测试全部通过（0 failed）
- Lint 与 Build 无错误
- 8 张截图已实际目视并在报告中说明
- 声明 implemented，等待独立审计

## 交回方式

在执行会话回复：

```
DASH-NURSE-PHASE1-001 已完成实施。

报告路径：docs/reference/handoffs/DASH-NURSE-PHASE1-001/<run-id>/report.md
证据目录：docs/reference/handoffs/DASH-NURSE-PHASE1-001/<run-id>/evidence/
输入清单：docs/reference/handoffs/DASH-NURSE-PHASE1-001/<run-id>/inputs.json

测试结果：<通过数>/<总数> 通过，0 失败
Lint：通过
Build：成功
浏览器验证：8 项全部通过（1920×1080 视口）

状态：implemented（等待独立审计）
已知限制：<如有>
开放缺口：<如有>
```

不修改 SPEC、ADR 或追踪状态。规范缺口交回架构方。

## 注意事项

1. **首版简化**：不实施工作人员登录，院区/楼层固定为"东区 / 2F"，工作人员名称固定为"演示护士"
2. **只读展示**：NA-004~008（待办、接单、确认、处置、回查）首版不实施，按钮占位显示"功能开发中"（灰色禁用）
3. **视口固定**：1920×1080（16:9），与大厅 1920×1080 / 1280×720 不同
4. **左右布局**：左侧床位列表 320px，右侧工作区剩余宽度
5. **状态标识**：[有观察] 绿点、[告警] 红点、[无数据] 黄点、[离线] 灰点
6. **异常标识**：心率/血氧/体温/血压超出正常范围显示黄色（仅视觉提示）
7. **时效性**：最近 5 分钟"实时"、5-30 分钟"X分钟前"、超过 30 分钟"数据过期"
8. **空床处理**：选中空床时显示"床位 XXX 当前空床"，不展示对象信息
9. **演示数据要求**：
   - 床位：≥20 张（12 在住+有观察、3 告警、2 无数据、1 离线、2 空床）
   - 对象：脱敏姓名（李XX、王XX）、65-90 岁、随机护理等级
   - 观察：10 正常 + 2 异常（心率 105、血氧 93%）
10. **URL 参数**：选中床位后 URL 更新为 `?bed={bedNumber}`
11. **保留大厅页面**：不破坏已验收的运营/设备维度实现

## 参考资料

- [已验收大厅实现](../../../src/views/HallOperationsPerspective.vue)（参考 HTTP 供数模式）
- [护士台最小动作集](../../spec/institution-boards.md)（NA-001~008 定义）
- [设备生命周期](../../spec/device-lifecycle.md)（deviceStatus 枚举）
- [错误协议](../../spec/error-protocol.md)（标准错误码）

---

**派发指令**（待架构方核对后发送）：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-NURSE-PHASE1-001.md。
先读适用 AGENTS.md，核对冻结输入哈希，声明假设和编辑范围。
按测试先行流程实现护士台对象定位与观察展示（NA-001~003，只读路径）。
交回报告路径、证据索引、八项验收结果和实际启动命令。
不修改 SPEC/ADR/追踪，缺口交回架构方。
```
