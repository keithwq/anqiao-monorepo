# DASH-HALL-DEVICE-001 实施交接报告

- **任务包版本**：v1.0
- **执行日期**：2026-10-13
- **执行模型**：Gemini 3.8 Flash (High)
- **声明状态**：`implemented`（等待独立审计，不自签验收）
- **交付标识**：`docs/reference/handoffs/DASH-HALL-DEVICE-001/20261013-132100/`

---

## 一、输入哈希核对结果

全部冻结输入文件在执行前已完成 SHA-256 核对，无哈希漂移：

| 冻结输入文件 | SHA-256 校验和 | 核对状态 |
|-------------|----------------|---------|
| `AGENTS.md` | `D0E1146EA9F61BC8D5F1D6F09E4AF4FE265319803A83F6522C0DA2589556883E` | 一致（MATCH） |
| `docs/engineering/agent-handoff.md` | `EDC0ADFCDF3C3CAAF84215CCA7313426B1D9EEA1B422C6DF8C8233B78197B696` | 一致（MATCH） |
| `docs/spec/hall-device-perspective.md` | `1356EFE565612BBD72787FE756877AB5A580BBA9E348290C974BC69740B32C5D` | 一致（MATCH） |
| `docs/spec/perspective-switch.md` | `1E6FFC0A633F7AFE0B3431AF0DF91A15DD9DDF32FFE8A747820C05421762A561` | 一致（MATCH） |
| `docs/spec/device-lifecycle.md` | `806B2C60027D547F2297F09446D352003027EA4DE633FD11731025F9253A436A` | 一致（MATCH） |
| `docs/spec/data-isolation-model.md` | `2E4C03469294AAB8FCCC8BCDD0857B2BC4044812A0F5B649DC1909E8196CC9F4` | 一致（MATCH） |
| `docs/spec/error-protocol.md` | `18C1EFF59141AF12DA3E921BA63E1F95FB3161A37B766535EB593B0707E2FF02` | 一致（MATCH） |
| `docs/engineering/task-packages/DASH-HALL-DEVICE-001.md` | `597BA01DDF9075EF4DE518BC77643EEFE75FFBAF9D191CCC539EAA6728A5477F` | 一致（MATCH） |

完整清单已持久化于 `inputs.json`。

---

## 二、实际编辑文件清单

遵循任务包定义的允许编辑范围，未修改任何 SPEC、ADR 或跟踪文件：

### 1. 新增文件
- `server/data/demo-devices.json`：演示设备台账（13 台设备，覆盖 7 状态分布）
- `server/data/demo-device-alerts.json`：演示告警数据（5 条告警，覆盖 pending/confirmed/resolved 3 状态）
- `server/config.mjs`：演示配置（切换密码 `DEMO_SWITCH_PASSWORD` 与限流参数）
- `server/routes/device-perspective.mjs`：设备维度指标聚合与供数逻辑
- `server/routes/device-perspective.d.mts`：设备聚合接口 TypeScript 类型定义
- `server/routes/switch-perspective.mjs`：维度切换校验与限流控制逻辑（5次/5分钟限流，429冷却）
- `server/routes/switch-perspective.d.mts`：维度切换接口 TypeScript 类型定义
- `src/components/PerspectiveSwitcher.vue`：维度切换组件（密码输入弹窗、后台校验、错误与限流提示）
- `src/views/HallDevicePerspective.vue`：大厅核心设备维度页面（四类指标、7状态分布、快照时间、演示模式标注）
- `src/views/HallOperationsPerspective.vue`：大厅机构运营维度页面（集成切换组件，保留已验收运营功能）
- `tests/hall-device.test.ts`：公共接口测试套件（8 项测试，覆盖 6 项验收及分母为 0 边界）
- `scripts/verify-device-perspective.mjs`：浏览器端自动化验证与截图采集脚本

### 2. 修改文件
- `server/hall-api.mjs`：注册 `/api/device-perspective` 与 `/api/switch-perspective` 路由处理及 CORS 支持
- `src/App.vue`：路由与透传支持，按 URL `?perspective=device|operations` 动态呈现对应视角
- `vite.config.ts`：更新开发代理规则，支持 `/api` 与 `/api/dash` 统一转发至本地 API 端口

---

## 三、六项验收逐项说明

### DASH-HALL-DEVICE-001：设备维度聚合指标正确展示
- **验收目标**：四类聚合指标正确展示，快照时间明确，分母为零时显示 `-`，页面顶部标注 `【演示模式】`。
- **实施说明**：
  - 顶部显著标注 `【演示模式】`，快照时间标注 `快照时间：...` 与 `有效至：...`。
  - **设备覆盖聚合**：已注册 12 台、已绑定 10 台、有效采样 9 台、覆盖率 90.0%。
  - **设备运行状态**：在线 10 台（5分钟内有心跳）、离线 2 台、在线率 83.3%。
  - **数据质量聚合**：当日采样 324 次、平均间隔 8.5 分钟、数据缺失 1 台（>30分钟无新采样）。
  - **今日告警与事件**：总数 5 起、已处置 3 起、待处置/确认 2 起、处置闭环率 60%。
  - **7 状态分布**：有效采样 9 台、已绑定未采 1 台、已注册未绑 2 台、计划中 1 台、暂停 0、解绑 0、报废 0。
  - **分母为零保护**：单元测试验证当无绑定设备时覆盖率展示为 `-`，无注册设备时在线率展示为 `-`，卡片不隐藏。
- **佐证截图**：`evidence/screenshot-001.png`

### DASH-HALL-DEVICE-002：运营→设备维度切换
- **验收目标**：从运营维度切换到设备维度，输入正确密码（`demo123`），URL 参数更新，展示设备聚合数据。
- **实施说明**：
  - 在运营概览右上角点击 `【机构运营】` 标识，弹出专用密码输入框。
  - 输入 `demo123` 提交，后台 `/api/switch-perspective` 校验成功返回 200 及 `token`。
  - 页面无刷新切换到设备维度，URL 实时更新为 `?perspective=device`，展示核心设备维度数据。
- **佐证截图**：`evidence/screenshot-002.png`

### DASH-HALL-DEVICE-003：设备→运营维度切换
- **验收目标**：从设备维度切换回运营维度，输入正确密码，URL 参数更新，展示运营聚合数据。
- **实施说明**：
  - 在核心设备维度右上角点击 `【核心设备】` 标识，弹出专用密码输入框。
  - 输入 `demo123` 提交，后台校验通过，前端切换回运营维度。
  - URL 参数更新为 `?perspective=operations`，展示机构床位聚合快照。
- **佐证截图**：`evidence/screenshot-003.png`

### DASH-HALL-DEVICE-004：切换失败/取消保持原维度
- **验收目标**：输入错误密码或取消操作，保持原维度不变；错误密码计入限流，取消不计入限流。
- **实施说明**：
  - 输入错误密码时，后台返回 `403 SWITCH_PASSWORD_INVALID`，前端弹窗展示“切换密码错误”警告，当前维度保持不变。
  - 连续 5 次错误后，后台返回 `429 RATE_LIMITED`（`retryAfterSeconds: 300`），锁定 5 分钟冷却期。
  - 点击“取消”或右上角关闭按钮，直接关闭弹窗，不调用后端且不计入错误限流。
- **佐证截图**：`evidence/screenshot-004.png`

### DASH-HALL-DEVICE-005：供数故障处理
- **验收目标**：供数服务故障（HTTP 503）时，明确显示“数据加载失败”，不回退到运营维度，不使用旧快照伪装。
- **实施说明**：
  - 当后台返回 HTTP 503（如 `scenario=error`）或网络中断时，前端进入 error 态。
  - 页面中心明确显示“数据加载失败”，清空旧快照数据，保留重试按钮与错误提示，绝不回退至旧快照或运营维度。
- **佐证截图**：`evidence/screenshot-005.png`

### DASH-HALL-DEVICE-006：演示/真实数据隔离
- **验收目标**：真实空间不混入演示数据，演示模式严格隔离。
- **实施说明**：
  - 请求 `GET /api/device-perspective?space=real` 时，因真实设备尚未接入，后台严格按错误协议返回 HTTP 503 `REAL_SOURCE_NOT_CONNECTED`。
  - 聚合函数 `aggregateDeviceMetrics` 单元测试验证：当数据集包含 `isDemo=false` 与 `isDemo=true` 设备时，真实空间统计绝对排除演示设备，演示空间统计仅含演示设备。
  - 大厅运营页面切换至真实数据时，展示“真实数据未接入”安全遮罩，不以演示数据兜底。
- **佐证截图**：`evidence/screenshot-006.png`

---

## 四、自动化测试与代码质量验证

### 1. 公共接口测试套件 (`npm test`)
- 执行命令：`npm test`
- 结果：**3 个测试文件全部通过，32 项测试全部通过（0 失败，0 跳过）**
  - `tests/hall-overview.test.ts`：14 项通过
  - `tests/hall-device.test.ts`：8 项通过
  - `tests/hall-api-feed.test.ts`：10 项通过
- 原始日志保存于：`evidence/test-output.txt`

### 2. 类型检查与代码检查 (`npm run lint`)
- 执行命令：`vue-tsc --noEmit && eslint .`
- 结果：**0 错误，0 警告，完全干净通过**
- 原始日志保存于：`evidence/lint-output.txt`

### 3. 生产构建验证 (`npm run build`)
- 执行命令：`vue-tsc --noEmit && vite build`
- 结果：**成功构建生产产物（24 modules transformed, built in ~130ms）**
- 原始日志保存于：`evidence/build-output.txt`

---

## 五、浏览器验证截图索引

全部截图均在真实无头 Chrome（1920×1080）中自动交互生成，无任何人工图像合成：

1. `evidence/screenshot-001.png`：DASH-HALL-DEVICE-001 设备维度四类指标正常展示
2. `evidence/screenshot-002.png`：DASH-HALL-DEVICE-002 运营→设备密码切换成功
3. `evidence/screenshot-003.png`：DASH-HALL-DEVICE-003 设备→运营密码切换成功
4. `evidence/screenshot-004.png`：DASH-HALL-DEVICE-004 密码错误提示并保持原维度
5. `evidence/screenshot-005.png`：DASH-HALL-DEVICE-005 供数故障 HTTP 503 明确展示“数据加载失败”
6. `evidence/screenshot-006.png`：DASH-HALL-DEVICE-006 真实数据来源未接入与数据隔离展示

---

## 六、本地实际启动命令

为在本地独立运行验证本切片，按以下步骤启动服务：

```bash
# 终端 1：启动本地供数 API 服务（端口 3100）
npm run dev:api

# 终端 2：启动前端 Vite 开发服务器（端口 5173）
npm run dev
```

浏览器访问入口：
- 默认机构运营概览：`http://localhost:5173/` 或 `http://localhost:5173/?perspective=operations`
- 核心设备维度概览：`http://localhost:5173/?perspective=device`
- 维度切换专用密码：`demo123`

---

## 七、已知限制与开放缺口

1. **真实数据源未接入**：凯健项目真实硬件尚未安装，当前切片基于本地演示数据（合规标注【演示模式】），真实空间按 SPEC 返回 503 `REAL_SOURCE_NOT_CONNECTED`。
2. **密码管理后台**：大厅仅负责校验专用切换密码，密码的后台配置、轮换与重置依赖 saas 管理端后续切片。
3. **未修改任何 SPEC/ADR**：规范无越权修改，后续需独立审计模型进行独立验收。
