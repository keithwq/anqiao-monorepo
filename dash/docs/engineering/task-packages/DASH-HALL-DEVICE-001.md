# DASH-HALL-DEVICE-001 实施任务包

版本：v1.0。日期：2026-01-15。责任方：Gemini 3.8 Flash（用户已指定执行者）。任务类型：实施。

## 任务目标

实现大厅核心设备维度页面、维度切换组件与本地演示数据供数接口，基于冻结 SPEC 通过六项验收。

## 冻结输入

- SPEC：[hall-device-perspective.md](../../spec/hall-device-perspective.md) v1.0
- 依赖 SPEC：
  - [perspective-switch.md](../../spec/perspective-switch.md) v1.2
  - [device-lifecycle.md](../../spec/device-lifecycle.md) v1.0
  - [data-isolation-model.md](../../spec/data-isolation-model.md) v1.0
  - [error-protocol.md](../../spec/error-protocol.md) v1.0
- 已验收前置：DASH-HALL-FEED-001~004（independently-accepted）
- 工作树基准：当前 main 分支（包含已验收的运营维度实现）

输入清单文件：`DASH-HALL-DEVICE-001.inputs.json`（本包同级目录，执行前生成）

## 验收范围

按 SPEC 第 8 节六项验收编号：

1. **DASH-HALL-DEVICE-001**：设备维度聚合指标正确展示
2. **DASH-HALL-DEVICE-002**：运营→设备维度切换
3. **DASH-HALL-DEVICE-003**：设备→运营维度切换
4. **DASH-HALL-DEVICE-004**：切换失败/取消保持原维度
5. **DASH-HALL-DEVICE-005**：供数故障处理
6. **DASH-HALL-DEVICE-006**：演示/真实数据隔离

## 允许编辑范围

**新增文件**（推荐结构，实际路径可调整）：
- `src/views/HallDevicePerspective.vue`（设备维度页面）
- `src/components/PerspectiveSwitcher.vue`（维度切换组件）
- `server/routes/device-perspective.mjs`（设备聚合数据接口）
- `server/data/demo-devices.json`（演示设备台账）
- `server/data/demo-device-alerts.json`（演示告警）
- `tests/hall-device.test.ts`（公共接口测试）

**可修改文件**：
- `src/router/index.ts`（新增设备维度路由）
- `src/views/HallOperationsPerspective.vue`（添加切换入口，如需）
- `server/start.mjs`（注册新路由）
- `vite.config.ts` / `vitest.config.ts`（如需调整配置）

**不得修改**：
- 已验收的运营维度页面核心逻辑（可添加切换入口组件引用）
- SPEC、ADR、追踪文件
- 其他人实现的无关模块

## 执行要求

### 1. 前置检查
- 读取适用 AGENTS.md
- 核对输入清单 SHA-256（运行 `node scripts/hash-inputs.mjs DASH-HALL-DEVICE-001`）
- 声明假设、允许编辑范围与依赖

### 2. 测试先行
先编写**失败的公共接口测试**：
```typescript
// tests/hall-device.test.ts
describe('DASH-HALL-DEVICE 设备维度供数', () => {
  it('DASH-HALL-DEVICE-001: GET /api/device-perspective 返回设备聚合', async () => {
    const res = await fetch('http://localhost:3100/api/device-perspective?demo=true')
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(data).toHaveProperty('coverage')
    expect(data.coverage).toHaveProperty('registered')
    // ... 更多断言
  })
  
  it('DASH-HALL-DEVICE-005: 供数故障返回 503', async () => {
    // 模拟后台故障
  })
  
  // ... 其他测试
})
```

运行 `npm test`，确认失败（红）。

### 3. 最小实现
- 创建设备维度页面组件
- 实现后台演示数据供数接口（按 SPEC 指标定义计算聚合）
- 实现维度切换组件（密码输入、后台校验、URL 参数更新）
- 提供演示设备台账（≥12 台，覆盖 7 状态分布）
- 提供演示告警（≥5 条，覆盖 3 状态）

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

手工验证六项：
1. 打开设备维度页面，检查四类聚合指标、快照时间、【演示模式】标注
2. 从运营维度切换到设备维度（输入密码：`demo123`）
3. 从设备维度切换回运营维度
4. 输入错误密码，确认保持原维度
5. 模拟后台故障（修改接口返回 503），确认错误展示
6. 检查演示数据不混入真实汇总（添加 `isDemo=false` 数据，确认隔离）

截图保存到证据目录。

### 6. 证据收集
- Git 提交（或工作树快照）
- 测试计数（通过/失败/跳过）
- Lint 与 Build 日志
- 6 张浏览器截图（对应六项验收）
- 输入文件 manifest（SHA-256）

## 必交产物

在 `docs/reference/handoffs/DASH-HALL-DEVICE-001/<run-id>/` 创建：

1. **report.md**
   - 任务包版本
   - 执行模型（Gemini 3.8 Flash）
   - 输入哈希核对结果
   - 实际编辑文件清单
   - 六项验收逐项说明
   - 测试结果（计数 + 原始日志）
   - Lint 与 Build 结果
   - 浏览器验证步骤与截图引用
   - 已知限制与开放缺口

2. **evidence/** 子目录
   - `test-output.txt`（npm test 原始输出）
   - `lint-output.txt`（npm run lint 原始输出）
   - `build-output.txt`（npm run build 原始输出）
   - `screenshot-001.png` ~ `screenshot-006.png`（六项验收截图）
   - `demo-devices.json`（演示设备台账副本）
   - `demo-device-alerts.json`（演示告警副本）

3. **inputs.json**
   - 被冻结输入文件清单与 SHA-256
   - Git commit hash（或工作树快照标识）

4. **receipt.md**
   - 简要执行摘要
   - 证据索引
   - 声明状态：implemented（不自签验收）

## 完成条件

- 所有必交文件真实存在且非空
- 六项验收在报告中逐项覆盖
- 测试全部通过（0 failed）
- Lint 与 Build 无错误
- 6 张截图已实际目视并在报告中说明
- 声明 implemented，等待独立审计

## 交回方式

在执行会话回复：

```
DASH-HALL-DEVICE-001 已完成实施。

报告路径：docs/reference/handoffs/DASH-HALL-DEVICE-001/<run-id>/report.md
证据目录：docs/reference/handoffs/DASH-HALL-DEVICE-001/<run-id>/evidence/
输入清单：docs/reference/handoffs/DASH-HALL-DEVICE-001/<run-id>/inputs.json

测试结果：<通过数>/<总数> 通过，0 失败
Lint：通过
Build：成功
浏览器验证：6 项全部通过

状态：implemented（等待独立审计）
已知限制：<如有>
开放缺口：<如有>
```

不修改 SPEC、ADR 或追踪状态。规范缺口交回架构方。

## 注意事项

1. **密码不硬编码**：演示密码从配置读取（如 `server/config.mjs` 的 `DEMO_SWITCH_PASSWORD`）
2. **指标计算在后台**：前端不遍历设备明细聚合，只展示后台返回结果
3. **快照时间后台生成**：前端不伪造或篡改
4. **状态分布覆盖**：演示设备须覆盖 7 状态（SPEC 第 10 节要求）
5. **URL 参数**：切换后 URL 须反映当前维度（如 `?perspective=device`）
6. **保留运营维度**：不破坏已验收的运营维度实现

## 参考资料

- [已验收运营维度实现](../../../src/views/HallOperationsPerspective.vue)（参考布局与错误处理）
- [设备生命周期状态定义](../../spec/device-lifecycle.md)
- [维度切换规格](../../spec/perspective-switch.md)
- [错误协议](../../spec/error-protocol.md)

---

**派发给 Antigravity Gemini 3.8 Flash 的指令**（待架构方核对后发送）：

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-DEVICE-001.md。
先读适用 AGENTS.md，核对冻结输入哈希，声明假设和编辑范围。
按测试先行流程实现设备维度页面与切换组件。
交回报告路径、证据索引、六项验收结果和实际启动命令。
不修改 SPEC/ADR/追踪，缺口交回架构方。
```
