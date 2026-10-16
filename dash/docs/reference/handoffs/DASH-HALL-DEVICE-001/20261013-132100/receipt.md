# DASH-HALL-DEVICE-001 实施交接回执

## 执行摘要

- **任务编号**：`DASH-HALL-DEVICE-001`
- **任务目标**：实现大厅核心设备维度页面、维度切换组件与本地演示数据供数接口
- **执行模型**：Gemini 3.8 Flash (High)
- **状态声明**：`implemented`（已完成实施与自测，等待独立审计，不自签验收）
- **交付时间**：2026-10-13

## 核心交付内容

1. **大厅核心设备维度页面** (`src/views/HallDevicePerspective.vue`)：
   - 四类指标：设备覆盖聚合、设备运行状态、数据质量聚合、今日告警与处置
   - 设备生命周期 7 状态分布展示（覆盖 sampling / bound / registered / planned 等状态）
   - 页面顶部显著标注 `【演示模式】`，快照时间与有效期完整展示
   - 故障处理：供数故障（503）时明确展示“数据加载失败”，绝不伪装旧快照
2. **维度切换组件** (`src/components/PerspectiveSwitcher.vue`)：
   - 运营 ↔ 设备 双向密码切换流程，支持机构专用密码（`demo123`）校验
   - 5 次错误密码 / 5 分钟安全限流（HTTP 429），冷却期 300 秒
   - 密码错误或取消操作保持当前维度不变，取消不计入限流
3. **演示数据供数与切换接口** (`server/routes/device-perspective.mjs`, `server/routes/switch-perspective.mjs`)：
   - 演示设备台账（13 台）与演示告警数据（5 条）
   - 数据隔离：严格隔离真实空间与演示空间，真实请求返回 503 未接入
4. **测试先行与全绿转绿** (`tests/hall-device.test.ts`)：
   - 8 项测试覆盖 6 项验收标准及边界情况，32/32 测试全部通过

## 证据索引

| 证据项 | 路径 | 说明 |
|-------|------|------|
| 实施报告 | `report.md` | 完整实施说明、输入哈希核对与六项验收逐项说明 |
| 输入清单 | `inputs.json` | 冻结 SPEC 与输入文件的 SHA-256 校验清单 |
| 测试日志 | `evidence/test-output.txt` | `npm test` 原始输出（32/32 通过，0 失败） |
| 代码检查日志 | `evidence/lint-output.txt` | `npm run lint` 原始输出（0 错误，0 警告） |
| 构建日志 | `evidence/build-output.txt` | `npm run build` 生产构建输出（build clean） |
| 验收截图 001 | `evidence/screenshot-001.png` | DASH-HALL-DEVICE-001 设备维度聚合指标正确展示 |
| 验收截图 002 | `evidence/screenshot-002.png` | DASH-HALL-DEVICE-002 运营→设备密码切换成功 |
| 验收截图 003 | `evidence/screenshot-003.png` | DASH-HALL-DEVICE-003 设备→运营密码切换成功 |
| 验收截图 004 | `evidence/screenshot-004.png` | DASH-HALL-DEVICE-004 密码错误保持原维度 |
| 验收截图 005 | `evidence/screenshot-005.png` | DASH-HALL-DEVICE-005 供数故障 503 明确展示“数据加载失败” |
| 验收截图 006 | `evidence/screenshot-006.png` | DASH-HALL-DEVICE-006 真实数据来源未接入与数据隔离 |
| 演示设备台账 | `evidence/demo-devices.json` | 演示设备数据副本（13台，覆盖7状态） |
| 演示告警副本 | `evidence/demo-device-alerts.json` | 演示告警数据副本（5条，覆盖3状态） |

## 启动与运行命令

```bash
# 启动本地供数 API（端口 3100）
npm run dev:api

# 启动前端开发服务器（端口 5173）
npm run dev
```

- 运营维度：`http://localhost:5173/?perspective=operations`
- 设备维度：`http://localhost:5173/?perspective=device`
- 切换密码：`demo123`
