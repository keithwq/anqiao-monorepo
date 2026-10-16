# 真实数据接入契约（草稿）

版本：DASH-BACKEND-2026-01-15-v0.1。状态：**draft**（等待 saas 公共接口资料确认）。依据：[ADR-0001](../adr/0001-shared-mysql-and-two-boards.md)、[数据隔离模型](data-isolation-model.md)、[后台核查报告](../reference/handoffs/DASH-BACKEND-RECON-001/20261013-120000/recon-report.md)。

---

## 一、契约目标

明确 dash（数据驾驶舱）与 saas 后台的接口预期，定义业务实体清单、必需字段、授权模型和真实/演示空间隔离标识。本契约是 dash 真实接入的技术协议，**不替代 saas 后台的详细接口文档**。

---

## 二、架构约束

根据 [ADR-0001](../adr/0001-shared-mysql-and-two-boards.md) 已确认决策：

1. **dash 不直接连接数据库或设备**
   - 前端通过后台接口消费授权视图与执行命令
   - 不自建业务事实数据库
   - 缓存/物化投影可作为可重建数据，但不能成为独立业务权威

2. **共同 MySQL 数据底座**
   - saas、dash 和硬件相关业务的数据均来自后台 MySQL
   - 具体服务部署、字段、权限、操作待确认

3. **真实/演示数据严格隔离**
   - 按 [数据隔离模型](data-isolation-model.md) 七层隔离要求
   - 不能通过 URL 参数、缓存穿透或身份冒用混合数据

---

## 三、待确认的接口宿主

dash 需要从 **saas 公共后台接口** 获取以下业务视图（具体接口路径、认证方式、版本策略待 saas 团队确认）：

### 接口宿主选项

| 选项 | 描述 | 优势 | 劣势 |
|------|------|------|------|
| **A. saas 独立 API 服务** | saas 提供专用 HTTP API（如 `/api/v1/dash/...`） | 权限统一、版本管理清晰 | 需要 saas 团队额外开发 |
| **B. 共用现有业务接口** | dash 复用 saas 现有接口（如 `/api/institutions/...`） | 开发成本低 | 权限范围可能过宽 |
| **C. GraphQL 统一网关** | 通过 GraphQL 网关查询业务视图 | 灵活、按需查询 | 增加技术复杂度 |

> **架构推荐**：选项 A（saas 独立 API 服务），理由：
> - dash 权限范围有限（只读聚合 + 部分护理操作）
> - 避免 dash 过度依赖 saas 内部接口变更
> - 便于独立版本管理和灰度发布

**待用户/saas 团队确认**：选择哪种接口宿主方案？

---

## 四、核心业务实体清单

根据已冻结 SPEC（大厅运营、大厅设备、护士台 Phase 1），dash 需要以下业务实体的**只读聚合视图**：

### 4.1 机构/租户（Institution）

**用途**：多租户隔离、机构名称展示

**必需字段**：
- `institutionId`（string）：机构唯一标识
- `institutionName`（string）：机构显示名称
- `institutionLabel`（string）：简称或标签（如"凯健苏州"）

**可选字段**：
- `address`（string）：机构地址
- `contactPhone`（string）：联系电话
- `timezone`（string）：时区（默认 Asia/Shanghai）

**待确认**：
- 机构标识是 `nursing_home_id` 还是 `project_id`？
- `api_health_track` 库中 `fall_projects` 表是否为机构表？

---

### 4.2 床位与入住（Bed & Admission）

**用途**：护士台床位列表、大厅入住率聚合

**必需字段（床位台账）**：
- `bedId`（string）：床位唯一标识
- `bedNumber`（string）：床位号（如"201"）
- `institutionId`（string）：所属机构
- `floorId`（string）：楼层标识
- `floorName`（string）：楼层名称（如"2F"）
- `roomName`（string）：房间名称（如"201室"）
- `status`（enum）：床位状态
  - `occupied`：在住
  - `vacant`：空床
  - `reserved`：预约保留
  - `maintenance`：维护中

**必需字段（当前入住）**：
- `patientId`（string|null）：当前入住对象 ID（空床为 null）
- `patientName`（string|null）：脱敏姓名（如"李XX"）
- `admissionDate`（ISO 8601 date|null）：入住日期
- `deviceId`（string|null）：绑定设备 ID（未绑定为 null）

**可选字段**：
- `nursingLevel`（enum）：护理等级（一级/二级/三级/特级）
- `gender`（enum）：性别（male/female）
- `age`（number）：年龄

**待确认**：
- 入住/退住历史表在哪里？（dash 需要计算入住天数）
- 预约保留状态如何区分？（`api_health_track.beds` 未见该状态）
- 床位历史绑定记录在哪里？（`validFrom`/`validUntil` 字段未找到）

---

### 4.3 设备与观察（Device & Observation）

**用途**：大厅设备维度聚合、护士台观察数据展示

**必需字段（设备台账）**：
- `deviceId`（string）：设备唯一标识
- `deviceSIM`（string）：SIM 卡号（如"SIM-001"）
- `deviceModel`（string）：设备型号
- `institutionId`（string）：所属机构
- `status`（enum）：设备状态（按 [device-lifecycle.md](device-lifecycle.md) 定义）
  - `gifted`：已赠送
  - `pending_install`：待安装
  - `installed_unverified`：已安装未验证
  - `verified`：已验证（有初次心跳）
  - `sampling`：有效采样中
  - `paused`：暂停
  - `decommissioned`：已退役
- `lastHeartbeatAt`（ISO 8601 datetime|null）：最近心跳时间
- `isDemo`（boolean）：是否为演示设备

**必需字段（当前观察）**：
- `patientId`（string）：关联对象 ID
- `deviceId`（string）：设备 ID
- `observationTime`（ISO 8601 datetime）：采样时间（精确到秒）
- `heartRate`（number|null）：心率（bpm）
- `bloodOxygen`（number|null）：血氧（%）
- `temperature`（number|null）：体温（°C）
- `bloodPressureSystolic`（number|null）：收缩压（mmHg）
- `bloodPressureDiastolic`（number|null）：舒张压（mmHg）
- `dataQuality`（enum）：数据质量（normal/low_quality/missing）

**待确认**：
- 设备七状态字段在哪个表？（`api_health_track.devices` 未见该字段）
- 观察数据从 `health_monitor_data` 还是 `health_data` 读取？
- 数据质量阈值如何定义？（RSSI、信号幅度等原始字段如何转换？）
- 演示设备标识 `isDemo` 字段在哪里？（后台核查未找到）

---

### 4.4 告警与事件（Alert & Event）

**用途**：大厅告警聚合、护士台告警标识

**必需字段**：
- `alertId`（string）：告警唯一标识
- `patientId`（string）：关联对象 ID
- `deviceId`（string）：触发设备 ID
- `alertType`（enum）：告警类型
  - `heart_rate_abnormal`：心率异常
  - `blood_oxygen_low`：血氧过低
  - `temperature_abnormal`：体温异常
  - `离床超时`：离床超时
  - `fall_detected`：跌倒检测
- `triggerTime`（ISO 8601 datetime）：触发时间
- `status`（enum）：告警状态
  - `pending`：待处理
  - `confirmed`：已确认
  - `handled`：已处置
  - `dismissed`：已忽略
- `handledByUserId`（string|null）：处理人 ID
- `handleTime`（ISO 8601 datetime|null）：处理时间

**待确认**：
- 告警状态完整状态机是什么？（`api_health_track.alarm_logs` 注释提到其他状态）
- 告警类型枚举完整清单？（不同表有 `abnormal_records`、`fall_alarm_records`、`health_warning_data`）
- 跨来源告警如何统一？（跌倒告警、健康告警是否有统一模型？）

---

### 4.5 照护任务（Care Task）

**用途**：护士台待办任务列表、任务完成率聚合

**必需字段**：
- `taskId`（string）：任务唯一标识
- `patientId`（string）：关联对象 ID
- `taskType`（enum）：任务类型
  - `medication`：用药
  - `vital_check`：体征检查
  - `feeding`：进餐协助
  - `hygiene`：清洁护理
  - `activity`：活动安排
- `scheduledTime`（ISO 8601 datetime）：计划时间
- `status`（enum）：任务状态
  - `pending`：待接单
  - `accepted`：已接单
  - `in_progress`：执行中
  - `completed`：已完成
  - `cancelled`：已取消
- `assignedToUserId`（string|null）：指派工作人员 ID
- `completedByUserId`（string|null）：完成人 ID
- `completedAt`（ISO 8601 datetime|null）：完成时间

**待确认**：
- **照护任务表在哪里？**（`api_health_track` 未找到任务/护理/交班类表）
- 任务状态机是否与告警状态机统一？
- 任务是否有周期性规则？（每日/每周重复？）
- 任务生成来源是什么？（人工创建 vs 系统自动生成？）

> **重要**：照护任务是护士台 Phase 2（NA-004~008）的核心依赖，必须在 Phase 2 SPEC 冻结前确认。

---

### 4.6 工作人员与权限（Staff & Permission）

**用途**：工作人员身份展示、操作授权

**必需字段（基础身份）**：
- `userId`（string）：工作人员唯一标识
- `username`（string）：用户名
- `displayName`（string）：显示名称
- `role`（enum）：角色
  - `admin`：管理员
  - `nurse`：护士
  - `doctor`：医生
  - `caregiver`：护理员
- `institutionId`（string）：所属机构
- `floorIds`（string[]|null）：授权楼层（null 表示全院）

**可选字段（细粒度权限）**：
- `areaIds`（string[]）：授权院区
- `patientIds`（string[]|null）：授权对象（null 表示全院）
- `permissions`（string[]）：操作权限列表

**待确认**：
- 岗位/院区/对象范围授权表在哪里？（`api_health_track.users` 只有 `role` 字段）
- 会话/token 表在哪里？（dash 需要验证会话有效性）
- 权限模型是 RBAC 还是 ABAC？
- 工作人员离职/权限撤销如何生效？（按 [数据隔离模型](data-isolation-model.md) 推荐 5 分钟内生效）

---

## 五、真实/演示空间隔离

根据 [数据隔离模型](data-isolation-model.md)，dash 需要后台提供**空间标识字段**：

### 5.1 空间标识（Space Identifier）

**必需字段（每个业务实体）**：
- `isDemo`（boolean）：是否为演示数据
  - `true`：演示空间（合成数据，SIM-* 前缀）
  - `false`：真实空间（实际业务数据）

**架构要求**：
1. 后台接口必须根据会话中的 `space` 参数过滤数据
2. 演示数据与真实数据物理或逻辑隔离（不能仅靠查询条件过滤）
3. 聚合函数必须严格排除演示数据（`WHERE isDemo = false`）

**待确认**：
- `isDemo` 字段在哪个表？（后台核查报告未找到该字段）
- 演示数据是独立 MySQL schema 还是同表 `isDemo` 列？
- 演示数据生成策略是什么？（手动录入 vs 脚本生成？）

---

### 5.2 演示数据命名约定

**规则**：
- 机构：`SIM-INSTITUTION-*`
- 设备：`SIM-DEMO-*`
- 对象：脱敏姓名（李XX、王XX、张XX）
- 床位：201~221（演示床位号范围）

**禁止**：
- 演示数据中包含真实机构名称或客户信息
- 构建产物中包含真实数据（CI 检查应拦截）

---

## 六、授权模型

### 6.1 会话与 Token

**dash 需要的会话信息**：
- `sessionToken`（string）：会话令牌（JWT 或其他格式）
- `userId`（string）：当前工作人员 ID
- `institutionId`（string）：当前机构 ID
- `space`（enum）：当前空间（demo / real）
- `expiresAt`（ISO 8601 datetime）：过期时间

**架构要求**：
1. 会话 token 由 saas 后台颁发，dash 不自己生成
2. 真实会话与演示会话使用独立颁发的 token
3. 后台接口不接受跨空间 token 复用（按 [数据隔离模型](data-isolation-model.md) L2 要求）

**待确认**：
- saas 后台使用什么认证方式？（JWT / OAuth / Session Cookie？）
- Token 过期时间是多久？（推荐 2 小时）
- Token 刷新机制是什么？（Refresh Token？）
- 权限撤销后多久生效？（推荐 5 分钟内）

---

### 6.2 操作权限

**只读操作**（大厅看板）：
- 查看床位聚合
- 查看设备聚合
- 查看告警统计

**写操作**（护士台 Phase 2）：
- 接单任务
- 确认告警
- 标记处置
- 记录护理记录

**待确认**：
- 写操作权限如何校验？（后台按 userId + institutionId + role？）
- 护士台写操作日志如何记录？（审计追溯）

---

## 七、接口设计原则（推荐）

### 7.1 RESTful API 结构

```
GET  /api/v1/dash/institutions/{institutionId}/beds?space=demo
GET  /api/v1/dash/institutions/{institutionId}/devices?space=demo
GET  /api/v1/dash/institutions/{institutionId}/alerts?space=demo&status=pending
GET  /api/v1/dash/institutions/{institutionId}/patients/{patientId}/observations?space=demo
POST /api/v1/dash/institutions/{institutionId}/tasks/{taskId}/accept
POST /api/v1/dash/institutions/{institutionId}/alerts/{alertId}/handle
```

**要点**：
- `institutionId` 在路径中，后台从会话 token 验证
- `space` 参数在查询字符串中，后台从会话 token 覆盖（不信任前端传值）
- 写操作返回操作结果与更新后的资源

---

### 7.2 错误码约定

按 [error-protocol.md](error-protocol.md) 定义：

| 错误码 | HTTP 状态 | 说明 |
|--------|----------|------|
| `UNAUTHENTICATED` | 401 | Token 无效或过期 |
| `FORBIDDEN` | 403 | 无权限访问该资源 |
| `NOT_FOUND` | 404 | 资源不存在 |
| `INVALID_REQUEST` | 400 | 请求参数无效 |
| `REAL_SOURCE_NOT_CONNECTED` | 503 | 真实数据源未接入 |
| `SERVICE_UNAVAILABLE` | 503 | 服务暂时不可用 |

---

### 7.3 响应格式示例

**成功响应**：
```json
{
  "kind": "snapshot",
  "schemaVersion": "dash-beds/1",
  "space": "demo",
  "institutionId": "SIM-INSTITUTION-001",
  "institutionLabel": "示例养老机构",
  "snapshotId": "beds-20260115-143000",
  "generatedAt": "2026-01-15T14:30:00+08:00",
  "validUntil": "2026-01-15T14:35:00+08:00",
  "beds": [
    {
      "bedId": "BED-201",
      "bedNumber": "201",
      "floorName": "2F",
      "roomName": "201室",
      "status": "occupied",
      "patientId": "DEMO-P001",
      "patientName": "李XX",
      "deviceId": "SIM-DEMO-001",
      "hasObservation": true,
      "hasAlert": false
    }
  ]
}
```

**错误响应**：
```json
{
  "kind": "error",
  "error": "REAL_SOURCE_NOT_CONNECTED",
  "message": "真实数据源未接入",
  "detail": "MySQL connection not configured for production environment"
}
```

---

## 八、下一步行动

### 8.1 待 saas 团队确认

1. **接口宿主方案**：选择 A/B/C 哪种？
2. **机构标识**：`nursing_home_id` vs `project_id`？
3. **空间标识字段**：`isDemo` 在哪个表？如何隔离？
4. **照护任务来源**：任务表在哪里？权威来源是什么？
5. **设备七状态**：状态字段在哪里？如何转换？
6. **认证方式**：JWT / OAuth / Session Cookie？
7. **权限模型**：RBAC / ABAC？岗位/院区授权表在哪里？

### 8.2 待架构方补充

1. **接口详细设计**：基于 saas 确认后补充具体接口路径、参数、响应格式
2. **适配器层设计**：dash 本地后台如何封装 saas 接口？
3. **缓存策略**：聚合数据缓存时长、失效策略
4. **错误处理**：各层级错误如何向上传播？

### 8.3 待冻结后关闭的 OPEN 项

- **OPEN-02**：真实 MySQL 后台数据映射
- **OPEN-03**：真实数据提供服务及协议
- **OPEN-04**：演示与真实运行空间隔离实施方案

---

## 九、附录：参考文档

- [ADR-0001 共同 MySQL 底座与两类看板](../adr/0001-shared-mysql-and-two-boards.md)
- [数据隔离模型](data-isolation-model.md)
- [设备生命周期](device-lifecycle.md)
- [错误协议](error-protocol.md)
- [后台核查报告](../reference/handoffs/DASH-BACKEND-RECON-001/20261013-120000/recon-report.md)

---

**契约状态**：draft（等待 saas 公共接口资料确认）  
**编写时间**：2026-01-15  
**编写人**：架构方（当前架构 agent）  
**待确认人**：saas 团队 + 用户
