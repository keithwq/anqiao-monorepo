# 统一错误响应协议

版本：DASH-ERROR-PROTO-2026-10-13-v1.0。状态：**frozen**。本文件约束后台拒绝、前端处理和审计事件的最小可测试结构；立即适用于所有新交接包，存量切片（hall-ops / hall-feed）按原包约定不追改。

本文件不定义业务状态机或权限规则——只定义错误的"形状"与处置义务。业务规则见 [双看板规格](institution-boards.md)、[切换规格](perspective-switch.md)、[隔离模型](data-isolation-model.md)。

---

## 一、HTTP 响应码分配

| 场景 | HTTP 码 | 说明 |
|------|---------|------|
| 请求参数非法（缺字段、格式错、未知参数） | 400 | 不含任何业务数据 |
| 未持有有效会话或 token 已过期 | 401 | 要求重新认证 |
| 会话有效但无此资源权限（跨租户、越权操作、大厅调写接口） | 403 | 不暴露资源是否存在 |
| 路径不存在 | 404 | 不含任何业务数据 |
| HTTP 方法不允许 | 405 | 响应携带 `Allow: <允许方法>` |
| 业务状态冲突（乐观锁版本冲突、重复操作已结束） | 409 | 携带 `conflictKind` |
| 限流 | 429 | 携带 `retryAfterSeconds` |
| 真实来源未接入（预期的运营态，不是异常） | 503 | 携带 `code: REAL_SOURCE_NOT_CONNECTED` |
| 后台内部错误 | 500 | 不暴露堆栈或内部结构 |

跨租户、越权和已撤销权限均返回 403，不因为"资源不存在"而降级为 404——防止枚举攻击。

---

## 二、响应体结构

所有非 2xx 响应使用统一 JSON 结构，UTF-8，`Cache-Control: no-store`：

```json
{
  "kind": "error",
  "code": "SNAKE_CASE_CODE",
  "message": "人类可读说明（本地化，不含敏感内部信息）",
  "requestId": "<可追踪的请求标识，非业务 ID>",
  "retryAfterSeconds": null
}
```

`retryAfterSeconds` 仅在 429 时填数值；其余为 null 或省略。  
`message` 字段不包含：堆栈、SQL、内部路径、账号、密码、token 原文或业务数据。  
`requestId` 用于与后台日志关联；格式由实施包固定（推荐 UUID v4 前缀），不是业务快照 ID。

### 2.1 扩展字段（限定场景）

409 冲突追加：

```json
{
  "kind": "error",
  "code": "VERSION_CONFLICT",
  "conflictKind": "optimistic_lock | already_completed | state_mismatch",
  "currentVersion": "<当前对象版本，若可公开>",
  "requestId": "..."
}
```

503 真实未接入（已在 hall-feed SPEC 中使用，本文提升为全局规范）：

```json
{
  "kind": "not-connected",
  "code": "REAL_SOURCE_NOT_CONNECTED",
  "requestId": "..."
}
```

---

## 三、错误码注册表

| code | HTTP | 适用场景 |
|------|------|---------|
| `INVALID_REQUEST` | 400 | 参数缺失、格式错、未知参数 |
| `METHOD_NOT_ALLOWED` | 405 | 非允许 HTTP 方法 |
| `UNAUTHENTICATED` | 401 | 无有效会话或 token 过期 |
| `FORBIDDEN` | 403 | 越权、跨租户、大厅调写操作、已撤销权限 |
| `NOT_FOUND` | 404 | 路径不存在 |
| `VERSION_CONFLICT` | 409 | 乐观锁冲突 |
| `ALREADY_COMPLETED` | 409 | 操作已在他处完成 |
| `STATE_MISMATCH` | 409 | 业务状态不符合前置条件 |
| `RATE_LIMITED` | 429 | 限流（含密码错误超限） |
| `REAL_SOURCE_NOT_CONNECTED` | 503 | 真实数据来源未接入 |
| `SERVICE_UNAVAILABLE` | 503 | 供数故障/数据加载失败（本地演示供数失败场景；Phase 1 起护士台端点在用，2026-10-14 依审计 F-03 补登） |
| `PATIENT_NOT_FOUND` | 404 | 指定对象不存在（护士台端点；Phase 1 起在用，2026-10-14 架构方核验时一并补登） |
| `DEMO_UPSTREAM_ERROR` | 500 | 仅限测试场景模拟 |
| `INTERNAL_ERROR` | 500 | 后台内部错误（不暴露原因） |
| `SWITCH_PASSWORD_REQUIRED` | 403 | 维度切换未完成密码校验 |
| `SWITCH_PASSWORD_INVALID` | 403 | 密码错误（限流前） |
| `SWITCH_CONTEXT_EXPIRED` | 401 | 切换访问上下文已过期，需重新校验 |

新 code 由架构方注册；执行者不自行新增 code，发现缺口交回架构方。

---

## 四、前端处理义务

前端必须按 HTTP 码 + `kind/code` 两段校验，不能只看 HTTP 码：

| 收到 | 前端动作 |
|------|---------|
| 400 | 展示参数错误提示，不重试 |
| 401 | 清除会话状态，跳转重新认证；不继续展示旧数据 |
| 403 `FORBIDDEN` | 展示权限不足，不降级展示受限数据 |
| 403 `SWITCH_PASSWORD_REQUIRED` | 显示密码输入框，不预取目标数据 |
| 403 `SWITCH_PASSWORD_INVALID` | 保持原维度，提示密码错误，不展示目标数据 |
| 401 `SWITCH_CONTEXT_EXPIRED` | 停止展示当前维度数据，要求重新校验 |
| 409 | 停止假设操作成功，回查当前状态后再告知用户 |
| 429 | 展示限流提示，`retryAfterSeconds` 后方可重试 |
| 503 `REAL_SOURCE_NOT_CONNECTED` 且 space=real | 展示真实未接入状态，不回退演示数据 |
| 503 其他 | 展示 error 状态，不回退演示数据 |
| 500 | 展示 error 状态，记录 `requestId` 供上报 |

前端不解析 `message` 做业务逻辑判断，只用 `kind/code`。

---

## 五、审计事件最小结构

后台必须为以下操作写入审计事件；大厅只读拒绝也是审计事件（DASH-HALL-001 要求）：

```json
{
  "auditId": "<UUID>",
  "occurredAt": "<ISO 8601 with timezone>",
  "sessionId": "<会话标识，不是账号密码>",
  "institutionId": "<机构标识>",
  "actorKind": "staff | hall_viewer | system",
  "actorId": "<脱敏身份标识>",
  "action": "<动作标识，见注册表>",
  "resourceKind": "<资源类型>",
  "resourceId": "<资源标识，不含敏感业务数据>",
  "result": "allowed | denied | error",
  "denyCode": "<仅 denied 时填 error code>",
  "space": "real | demo"
}
```

必须审计的动作类别（具体 action 值由执行包固定）：

| 类别 | 包含 |
|------|------|
| 认证事件 | 登录成功/失败、会话续期、会话撤销 |
| 维度切换 | 密码校验成功/失败、切换完成、上下文到期 |
| 越权拒绝 | 大厅调写操作被拒、跨租户被拒、撤权后访问被拒 |
| 护士台写操作 | 任何提交到后台的业务动作（无论成功或失败） |
| 权限变更 | 密码重置、权限授予/撤销 |

审计事件保留期和存储位置由运维契约确定（见 OPEN-09 后续切片）；本文只定义结构。审计事件不属于业务状态变更（DASH-HALL-001 明确），不触发业务状态机流转。

---

## 验收锚点

下列编号验收依赖本协议，实施时须按本文件校验响应结构：

- DASH-HALL-001：大厅调写接口收到 `403 FORBIDDEN`，审计事件包含 denied + denyCode
- DASH-NURSE-OP-001：护士台写操作响应结构符合本协议；失败时走 4xx/5xx 而非 200+业务错误字段（原编号 DASH-NURSE-001，2026-10-13 撞号补正，见 institution-boards.md 编号口径补正）
- DASH-SWITCH-003：密码错误收到 `403 SWITCH_PASSWORD_INVALID`，达到限流阈值后 `429 RATE_LIMITED`
- DASH-SWITCH-004：未完成校验直接请求目标接口收到 `403 SWITCH_PASSWORD_REQUIRED`
- DASH-SWITCH-006：上下文到期收到 `401 SWITCH_CONTEXT_EXPIRED`
- DASH-SCOPE-001：跨租户/越权收到 `403 FORBIDDEN`，不含非授权范围的业务事实
