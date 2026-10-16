# DASH-PREP-001：本地后台、公共接口与身份来源只读映射报告 (修订版 v1.1)

- **报告标识**：`DASH-PREP-001-REPORT-20261012-212200`
- **执行任务包**：`docs/engineering/task-packages/DASH-PREP-REVISE-001.md` (v1.0)
- **取代交付运行**：`docs/reference/handoffs/DASH-PREP-001/20261012-202043/` (supersedesRunId: `20261012-202043`)
- **修订依据**：独立审计 `DASH-PREP-AUDIT-001` (run-id: `20261012-205820`) 之 F-01 ~ F-10 发现项
- **执行模型**：Gemini 3.8 Flash (High) (执行宿主: Antigravity IDE)
- **执行时间范围**：2026-10-12T21:15:49+08:00 至 2026-10-12T21:32:00+08:00
- **工作区及参考目录**：
  - 本地工作区：`D:/Project/中科安樵/dash`
  - 参考项目 1：`D:/Project/中科安樵/saas` (只读参考)
  - 参考项目 2：`D:/Project/中科安樵/anqiao-console` (只读参考)
- **结构化产物索引**：
  - 修订响应表：`docs/reference/handoffs/DASH-PREP-001/20261012-212200/revision-response.json`
  - 链路映射表：`docs/reference/handoffs/DASH-PREP-001/20261012-212200/mapping.json`
  - 证据索引表：`docs/reference/handoffs/DASH-PREP-001/20261012-212200/evidence.json`
  - 执行收据：`docs/reference/handoffs/DASH-PREP-001/20261012-212200/receipt.md`

---

## 一、基线核对与环境前提

### 1. 冻结输入哈希核验
依据 `docs/engineering/task-packages/DASH-PREP-REVISE-001.inputs.json`，对上级指示、SPEC、ADR、未决事项、审计报告及本修订任务包共 15 项基线文件进行 SHA-256 完整性核对：
1. `docs/engineering/task-packages/DASH-PREP-001.md`：`90358FF649A131087EB8B88E4AC03E79A3A360E4D35E1260ECE77FC2F77DFF36`（一致）
2. `docs/engineering/task-packages/DASH-PREP-001.inputs.json`：`AAB661492B7C0E8EAA2D6AA106B2B8F9681EE0A79EC9A1513FB98E9CF1DC4BCE`（一致）
3. `docs/engineering/task-packages/DASH-PREP-AUDIT-001.md`：`D21BB84DFF48D25068FD44F3EC60C2C7BD719AA04820ACE48BD1B1D0B6850488`（一致）
4. `docs/engineering/task-packages/DASH-PREP-AUDIT-001.inputs.json`：`5520264BEB6202E3DC6E46A9CEA2BBA0C006613BCD66F5C209934414314E6E97`（一致）
5. `docs/engineering/open-decisions.md`：`9D6C84C3AB5D7E1251953BC0BB5996E72EE26B8C671205950CB7D581593BE0BF`（一致）
6. `docs/engineering/reviews/DASH-PREP-001-audit-disposition.md`：`07F2F40F13E28C124E887C55689FE44FFA6F7CFCC10BFC0300EDA708DB7E2B99`（一致）
7. `docs/reference/handoffs/DASH-PREP-001/20261012-202043/report.md`：`7816DF2360BD3E1B2310FB4613AB3E2A0E342F1134EBEF4224009A6348E71966`（一致）
8. `docs/reference/handoffs/DASH-PREP-001/20261012-202043/mapping.json`：`0314B0963220567BB6F18629296F4E2BE48DCDE49EA1044AF5DC1CC375FA45D0`（一致）
9. `docs/reference/handoffs/DASH-PREP-001/20261012-202043/evidence.json`：`7A3BBCD2D82A3BE4266FE653FC76763C0FF29CC537BC6DFD176415FEA85953BF`（一致）
10. `docs/reference/handoffs/DASH-PREP-001/20261012-202043/receipt.md`：`D2209671ECC88690E7701145155B3E793DD2E6857AB6B0E83C32EF34BB455211`（一致）
11. `docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/audit-report.md`：`6DE22D9A0E966900EA977F80007F1F377A705F62080509350D1FFC7FF14C481F`（一致）
12. `docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/reconciliation.json`：`722F2ED66802F83D482774739083065E0274BD1D4B02FF17A6CE14434B6A217C`（一致）
13. `docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/findings.json`：`0FE22EB29654DEED2AAD935C02400C683A175EC07C1E987548932D763390B8C3`（一致）
14. `docs/reference/audits/DASH-PREP-AUDIT-001/20261012-205820/audit-evidence.json`：`3946306D77E177BDEFB9605D01ACC2C2AC44DA0CF7B20E35CC1FFBEB64EA6821`（一致）
15. `docs/engineering/task-packages/DASH-PREP-REVISE-001.md`：`EC1B213C2BB101749E855A8A47A2B8F923E2E1A065D68EB860DF653CA2E8CA38`（一致）

**核验结论**：15 项输入文件哈希全部匹配，核查基线确凿。

### 2. 执行假设、只读边界与服务装配基准说明
- **服务入口与 HTTP 装配留档**：`saas` 服务端入口定义于 `saas/server/index.js`（`EVID-SAAS-ENTRY`），默认监听端口 3000，使用 `DATABASE_PATH` 环境变量（缺省 `.local/care-cloud.sqlite`）；通过 `saas/server/app.js`（`EVID-SAAS-APP`）装配存储与各业务模块；其 HTTP 基础设施实现于 `saas/server/platform/http.js`（`EVID-SAAS-HTTP`），基于静态 prefix 派发机制，不包含全局拦截器或动态中间件管道。
- **只读分析边界**：本轮工作严格限定在**本地只读静态源码分析**，不连接生产网络、不访问外部数据库、不启动运行服务、不安装依赖。
- **脱敏与证据规范**：不读取任何凭据文件（`.env*`）、真实设备数据或个人敏感信息；表结构与路由均限定于架构和 DDL 声明层面。
- **历史时间记录差异确认 (F-09)**：确认原交付中 `report.md` 自述结束时间（20:28:40）与 `receipt.md` 自述结束时间（20:28:00）存在 40 秒差异，由于缺乏原始执行日志，历史实际结束时间记录为未知；本次修订过程在 `report.md` 与 `receipt.md` 中严格同步实际开始与结束观察时间。
- **运行态未验证声明**：所有映射项统一标注 `runtime-unverified`。本地未找到的接口或代码不能推导为生产环境必然不存在；单表 JSON 存储形态亦不能单独推导为应用层必然缺乏事务或审计能力。

---

## 二、六类业务链路源码事实映射

通过对 `saas` 与 `anqiao-console` 两大参考代码库的系统排查，针对机构核心业务链条梳理出“已有声明 → 路由/公共入口 → 授权 → 应用层 → 存储”链路：

### 1. 机构 / 租户 (org / tenant)
- **`saas` 链路**：
  - **声明**：`saas/docs/spec/commercial-modules.md`（COMM-OPS-001）、`saas/server/platform/schema.js`（`EVID-SAAS-CANONICAL-SCHEMA`）。
  - **公共入口**：**`null`**。`saas` 仅在登录会话中绑定 `tenant_id`，**未对外暴露租户或机构级别的管理 CRUD 路由**。
  - **授权**：`server/modules/account/internal/account-http-dispatcher.js`（`EVID-SAAS-ACCOUNT-DISPATCHER`）中基于 Cookie 会话拦截与校验 `session.tenant_id`。
  - **应用层**：`server/app.js`（`EVID-SAAS-APP`）调用 `initCanonicalSchema` 提供基础表定义，无独立 tenant 领域服务暴露。
  - **存储**：SQLite 表 `tenants`（字段：`tenant_id, name, status, created_at`）、`facilities`、`floors`（`EVID-SAAS-STORAGE`, `EVID-SAAS-CANONICAL-SCHEMA`）。
  - **判定**：`source-located`（底层存储模型定位，但无 HTTP 公共入口；`runtime-unverified`）。
- **`anqiao-console` 链路 (F-02, F-06 纠正)**：
  - **声明**：`anqiao-console/docs/INTEGRATION-SPEC.md`。
  - **公共入口**：
    - `GET /v1/tenants`（仅限管理员，`index.js:2131-2139`）
    - `POST /v1/admin/tenants`（创建租户或开通沙箱，`index.js:2140-2262`）
    - **`POST /v1/auth/switch`**（租户切换接口，挂载于 `index.js:1772-1774`，处理函数为 `handleTenantSwitch` 定位于 `index.js:561-606`；**纠正此前误报的 `/v1/auth/switch-tenant`**，`EVID-CONSOLE-TENANT-SWITCH`）
  - **授权与上下文效果**：
    - 管理端点要求 `role === 'su'` 或具备 `canAllocateUsers` 权限。
    - 租户切换 `handleTenantSwitch` 检查 `TENANT_IDS` 白名单，且强制限定账号仅能切换所属组织（`if (!allowedTenants.includes(targetTenantId)) return 403`，防跨机构越权），签发更新 `tenant_id` 的新 JWT token，并重算合成下发 `permissions`。
  - **应用层**：`server/index.js`（调用 `seed.js` 中的 `registerTenant` 与 `registerPartnerSandbox`）。
  - **存储 (F-06 纠正)**：
    - 租户配置字典 `TENANT_CONFIGS`（`seed.js:1233`）为**纯内存态**，未落库持久化（服务重启后配置丢失）。
    - 数据库层面则持久化了 `saas_users`、`perm_groups`、`accounts`、`tenant_alerts`、`ltc_state`、`tenant_vitals`、`public_leads` 表（以及 MySQL 特有的 `device_registry` 表）（`EVID-CONSOLE-DB-SCHEMAS-SQLITE`, `EVID-CONSOLE-DB-SCHEMAS-MYSQL`）。**纠正此前“仅有两个表落库”的过度概括**。
  - **判定**：`source-located` (`runtime-unverified`)。

### 2. 床位 / 入住 (bed / occupancy)
- **`saas` 链路**：
  - **声明**：`saas/docs/spec/commercial-product.md`、ADR-0012、ADR-0041。
  - **公共入口**：通过 `/api/v1/admission` 统一前缀挂载（`EVID-SAAS-APP`, `EVID-SAAS-ADMISSION-ROUTES`）：
    - `GET /api/v1/admission/room-state?facilityId=...`（房态汇总）
    - `GET /api/v1/admission/beds?facilityId=...`（床位列表）
    - `GET /api/v1/admission/reservations`（预约列表）
    - `POST /api/v1/admission/reservations`（创建预约）
    - `POST /api/v1/admission/checkins`（正式办理入住）
    - `GET /api/v1/admission/admissions/{id}`（入住详情）
  - **授权**：`server/modules/admission-checkin/internal/admission-http-dispatcher.js` 统一校验 Cookie 会话，并执行 `authorize('admission:read' | 'admission:reserve' | 'admission:checkin', { facilityId, objectId })`。
  - **应用层**：`server/modules/admission-checkin/internal/checkin-service.js`、`room-state-service.js`（`EVID-SAAS-ROOM-STATE`）、`bed-reservation-service.js`。
  - **存储**：SQLite 表 `beds`, `elder_profiles`, `admissions`, `bed_assignments`, `admission_reservations`, `care_levels`, `meal_plans`, `admission_contracts`，通过事务约束及 5 项部分唯一索引（`schema.js:100-112`）杜绝跨期占床冲突（`EVID-SAAS-ADMISSION-SCHEMA`）。
  - **判定**：`source-located` (`runtime-unverified`)。
- **`anqiao-console` 链路 (F-05, F-08 纠正)**：
  - **声明**：`anqiao-console/docs/API-CONTRACT.md`。
  - **公共入口**：`GET /v1/floors`、`GET /v1/wards`、`GET /v1/beds`、`GET /v1/patients`、`GET /v1/patients/:id`（`EVID-CONSOLE-ENTRY-ROUTER`，L2352-2369, L2087-2100）。
  - **授权 (F-08 纠正)**：
    - Bearer Token 鉴权。
    - **公屏只读门控**：严格限定由 `isScreenPublicGet(method, path)`（`index.js:1555-1571`）白名单放行（仅限指定 GET，且显式拒绝 hardware/ltc/admin/auth/partner/sales/tenants）。
    - **`X-Screen-Tenant` 标头作用**：仅由 `isSuqianScreenRequest`（`index.js:1513-1523`）用于选择注入 `screen_viewer` 的租户口味（`bureau_suqian` 还是 `anqiao`）；且若已有会话的租户与该标头错配，`index.js:1762-1764` 将主动置 `authPayload = null` 作废会话。**纠正此前误称“标头可直接绕过鉴权伪造注入”的表述**（`EVID-CONSOLE-KIOSK-AUTH`）。
  - **应用层**：`server/seed.js`（`listFloors`, `listWards`, `listBeds`, `getPatientDetail`）。
  - **存储 (F-05 纠正)**：内存中的种子生成数组；`tenant_vitals` 表按老人存体征快照 JSON blob，在 SQLite DDL（`db.js:103-108`）中为 `payload TEXT`，在 MySQL DDL（`db.js:197-203`）中为 `payload MEDIUMTEXT`。
  - **判定**：`source-located` (`runtime-unverified`)。

### 3. 护理任务 / 履约 (care task / fulfillment)
- **`saas` 链路**：
  - **声明**：`saas/docs/spec/commercial-product.md` 提及护理计划。
  - **源码现状**：`saas/server/modules/care/` 仅包含 `.gitkeep` 占位文件（`EVID-SAAS-CARE-EMPTY`）；`saas/server/modules/work-order/` 也仅为 `.gitkeep`。
  - **公共入口 / 授权 / 应用层 / 存储**：全部为 **`null`**。
  - **判定**：`document-only` (`runtime-unverified`)。
- **`anqiao-console` 链路 (F-04, F-05 纠正)**：
  - **声明**：`anqiao-console/docs/PLATFORM-SPEC.md`、`docs/RESEARCH-SUQIAN-LTC.md`。
  - **公共入口**：具备医保长护险（LTC）领域的上门服务与工单流接口（`EVID-CONSOLE-LTC-ROUTES`）：
    - `GET /v1/ltc/work-orders`（工单列表，`index.js:1161`）
    - `POST /v1/ltc/work-orders/:id/action`（执行工单审核/流转，`index.js:1164-1167`）
    - `GET /v1/ltc/service-plans`、`GET /v1/ltc/service-visits`
    - **机构传统护士工作台日常护理动作**：**`null`**（无日常巡视、体征录入、生命体征复测等院内护理履约接口）。
  - **授权 (F-04 纠正)**：
    - `actionWorkOrder`（`server/ltc.js:4168-4214`，完整 SHA-256：`CEAC843222C3BCB17325F87D3023356D278D56EBE5C01F9C98572767C6367B87`，`EVID-CONSOLE-LTC-ACTION`）内部执行的实际权限断言为 **`assertPerm(ctx, 'supervision:operate')`**（`ltc.js:4169`）。
    - 代码中的 `'work_order.action'`（`ltc.js:4211`）为审计事件字符串（`audit(ctx, 'work_order.action', workOrderId, action)`），**绝非权限能力串**。**纠正此前混淆能力串与审计事件的表述**。
  - **应用层**：`server/ltc.js`（`actionWorkOrder`）；此外 `server/shared-terminal-fsm.js`（`EVID-CONSOLE-SHARED-TERMINAL-FSM`）定义了 `createDualSignedAction`（临床双人签名动作），但该方法**未挂载到任何对外 HTTP 路由**。
  - **存储 (F-05 纠正)**：整个长护险状态以单个 JSON 字符串持久化到 `ltc_state` 表（`id=1`）；在 SQLite DDL（`db.js:98-101`）中为 `payload TEXT`，在 MySQL DDL（`db.js:191-195`）中为 `payload MEDIUMTEXT`。
  - **判定**：`source-located`（仅有 LTC 医保外呼工单，院内日常护理履约接口缺失；`runtime-unverified`）。

### 4. 事件 / 处置 (event / alert / handling)
- **`saas` 链路**：
  - **声明**：住居事件（外出、归院）在 ADR-0013 中定义；物联安全报警在产品规格中提及。
  - **源码现状**：
    - 物联告警模块 `saas/server/modules/alert/` 仅有 `.gitkeep`（`EVID-SAAS-ALERT-EMPTY`），无报警处理代码。
    - 住居事件在 `server/modules/admission-checkin/internal/residence-event-service.js` 内部有代码，存储于 `residence_events` 表（`EVID-SAAS-ADMISSION-SCHEMA`），但**未对外暴露独立的 HTTP 处置路由**（`publicEntry: null`）。
    - 审计事件存储于 `audit_events` 表（`EVID-SAAS-CANONICAL-SCHEMA`）。
  - **判定**：`source-located` (`runtime-unverified`)。
- **`anqiao-console` 链路 (F-05, F-07 纠正)**：
  - **声明**：`anqiao-console/docs/API-CONTRACT.md`。
  - **公共入口**：
    - `GET /v1/alerts?status=&level=&page=&page_size=`（告警列表查询）
    - `POST /v1/alerts/:id/claim`（告警接单）
    - `POST /v1/alerts/:id/handle`（告警处置，提交 `note` 备注）
    - `GET /v1/hardware/alarms`（硬件/SIM告警查询）
    - WebSocket `/v1/ws`（实时报警广播）
  - **授权**：`authorize(authPayload, 'alert:read' | 'alert:claim' | 'alert:handle')`；公屏只读免密，但写操作（claim/handle）被严格拦截（`EVID-CONSOLE-ENTRY-ROUTER`, `EVID-CONSOLE-ALERTS-FLOW`）。
  - **应用层**：`server/index.js`（`handleAlertClaim`, `handleAlertHandle`，严格维护 `triggered -> handling -> handled` 状态机）。
  - **存储与回退 (F-05, F-07 纠正)**：
    - 告警数据按租户存入 `tenant_alerts` 表；在 SQLite DDL（`db.js:88-91`）中为 `payload TEXT`，在 MySQL DDL（`db.js:179-183`）中为 `payload MEDIUMTEXT`。
    - **回退日志行为 (F-07 纠正)**：`server/db.js:528-565`（`loadAllTenantAlerts`，`EVID-CONSOLE-DB-FALLBACK-LOG`）在数据库查询失败时，MySQL 分支（L544）执行 `console.error('[db] mysql loadAllTenantAlerts failed, falling back to seed:', err.message)`，SQLite 分支（L562）执行 `console.error('[db] loadAllTenantAlerts failed, falling back to seed:', err.message)`，均输出错误日志后返回 `{}`，调用方据此回退至 seed 内存数据。**纠正此前“静默回退”的失准用词，准确界定为“日志化回退至 seed 内存态”**。
  - **判定**：`source-located` (`runtime-unverified`)。

### 5. 设备观察 / 绑定 (device observation / binding)
- **`saas` 链路**：
  - **声明**：`saas/docs/contract/device-medical-exchange.md`（仅为协议草案）。
  - **源码现状**：`saas/server/modules/device-integration/` 仅包含 `.gitkeep`（`EVID-SAAS-DEVICE-EMPTY`）；`saas/server/modules/vitals/` 也仅为 `.gitkeep`。
  - **公共入口 / 授权 / 应用层 / 存储**：全部为 **`null`**。
  - **判定**：`document-only` (`runtime-unverified`)。
- **`anqiao-console` 链路 (F-05 纠正)**：
  - **声明**：`anqiao-console/docs/API-CONTRACT.md`。
  - **公共入口**：
    - 台账与绑定：`GET /v1/devices`、`POST /v1/devices`、`GET /v1/device-assignments`、`POST /v1/device-assignments`、`POST /v1/devices/:id/lifecycle`
    - 遥测观察数据：`GET /v1/hardware/latest`、`GET /v1/hardware/daily`、`GET /v1/hardware/today`、`GET /v1/hardware/sleep`、`GET /v1/hardware/report-dates`
  - **授权**：`authorize(authPayload, 'device:read')`；对公屏访问限定必须在 `DEVICE_ASSETS` 在册白名单范围内（`screenMayReadHardware`）。
  - **应用层**：
    - 代理分流器：`server/index.js` 中的 `handleHardwareProxy`（`EVID-CONSOLE-HW-PROXY`）。
    - 外部转发：`server/hw.js` 中的 `hardwarePost`（`EVID-CONSOLE-HW-CLIENT`）转发给 `api.health-track.anqiaokj.com`。
    - 确定性仿真：`server/sim-telemetry.js`（`EVID-CONSOLE-SIM-TELEMETRY`），针对 `SIM-` 前缀设备短路至本地确定性 PRNG 生成器。
  - **存储 (F-05 纠正)**：
    - `device_registry` 表**仅在 MySQL DDL 中创建**（`db.js:205-210`，`id=1, assets MEDIUMTEXT, lifecycle_logs MEDIUMTEXT`，`EVID-CONSOLE-DB-SCHEMAS-MYSQL`）；SQLite DDL 中无此表。
    - `saveDeviceRegistry` 与 `loadDeviceRegistry`（`db.js:403-428`，`EVID-CONSOLE-DB-DEVICE-REGISTRY`）仅在 MySQL 模式下执行。
  - **判定**：`source-located` (`runtime-unverified`)。

### 6. 指标 / 统计 / 运营看板汇总数据源 (metrics / summary) 与用户管理/会话撤权 (session / revocation)
- **`saas` 指标与会话链路**：
  - **指标**：仅暴露局部房态汇总 `GET /api/v1/admission/room-state`（`EVID-SAAS-ADMISSION-ROUTES`）；综合运营看板接口为 **`null`**。
  - **会话与撤权**：支持 `POST /api/v1/account/logout` 与 `POST /api/v1/account/accounts/{id}/disable`（`EVID-SAAS-ACCOUNT-DISPATCHER`）；在 `sessions` 表中通过递增 `auth_version` 并记录 `revoked_at` 实现基于数据库状态的即刻强撤权（`EVID-SAAS-ACCOUNT-SCHEMA`）。
  - **判定**：`source-located` (`runtime-unverified`)。
- **`anqiao-console` 指标与用户/会话链路 (F-03 纠正)**：
  - **指标入口**：`GET /v1/overview`、`GET /v1/stats/demographics`、`GET /v1/stats/rankings`、`GET /v1/geo/cities`、`GET /v1/geo/devices`、`GET /v1/shift`（`EVID-CONSOLE-ENTRY-ROUTER`）。内存中由种子计算。
  - **用户管理与停用端点 (F-03 纠正)**：
    - 同租户用户列表：`GET /v1/org/users`（`index.js:1810-1825`，守卫 `user:manage`，只读本租户列表，无增删功能）。
    - 管理面用户查询：`GET /v1/admin/users`（`index.js:1968-1981`，仅限 `su` / `canAllocateUsers`）。
    - 管理面用户创建：`POST /v1/admin/users`（`index.js:1982-2013`，仅限 `su`，写入内存 `ACCOUNTS` 并调用 `saveSaaSUser` 落库 `saas_users`）。
    - 管理面用户修改：`PATCH /v1/admin/users/:username`（`index.js:2019-2043`，仅限 `su`，更新内存并落库 `saas_users`）。
    - 管理面用户停用：`DELETE /v1/admin/users/:username`（`index.js:2044-2050`，仅限 `su`，保护核心账号，调用 `deleteSaaSUser(target)` 在数据库中执行 `UPDATE saas_users SET is_active = 0`，并从内存 `ACCOUNTS` 中剔除）。**纠正此前误报为 `POST /v1/org/users/{username}` 与误归宿主为租户管理员的偏差**（`EVID-CONSOLE-USER-ADMIN`, `EVID-CONSOLE-DB-USER-DELETE`）。
  - **JWT 校验与撤权边界 (F-03 纠正)**：
    - `anqiao-console` 采用无状态 HMAC-SHA256 JWT（`TOKEN_TTL_SECONDS = 8 * 3600`，`index.js:359, 384-409`，`verifyToken`）。
    - `verifyToken` 仅校验签名与过期时间 `exp`；若用户在内存或数据库中已被停用/删除，`verifyToken` 因不查库且无令牌黑名单拦截，**依然会判定该 Token 有效并返回 payload**。
    - 因此，**停用数据库账号并不能使既有已签发的 JWT 令牌即时失效**，令牌在 8 小时有效期内仍可通行。这是一个重要的安全与状态边界。
  - **判定**：`source-located` (`runtime-unverified`)。

---

## 三、架构决策与现有本地代码的核心差距

对照已接受架构决策（ADR-0001、ADR-0002）与双看板 SPEC，揭示出以下关键差距：

```mermaid
flowchart TD
    subgraph ArchDecision["架构要求 (ADR-0001 / ADR-0002 / SPEC)"]
        ArchDB["共同后台 MySQL 数据源\n(规范化结构 / 生产就绪)"]
        ArchBoard["两类看板：护士台 (操作+展示) vs 大厅 (展示)"]
        ArchSwitch["大厅运营/设备两维度切换\n(机构专用密码受控保护)"]
        ArchSource["真实设备与演示空间隔离\n(严禁混杂伪造)"]
    end

    subgraph SaasReal["saas 本地源码现状"]
        SaasStorage["纯 Node.js 22 内置 node:sqlite\n无任何 MySQL 驱动与适配代码"]
        SaasCare["care/alert/device 仅有 .gitkeep\n无日常护理动作与设备接入"]
        SaasAuth["基于 Cookie/DB Session 强撤权\n无公屏/大屏身份建模"]
    end

    subgraph ConsoleReal["anqiao-console 本地源码现状"]
        ConsoleStorage["DATA_LAYER=mysql 仅单表 JSON Blob\n(MEDIUMTEXT 文档型存储，非共享模式)"]
        ConsoleKiosk["仅白名单免密与无状态 JWT (8h TTL)\n无专用密码与维度切换机制"]
        ConsoleSim["SIM- 前缀确定性生成器\n数据库故障时日志化回退至 seed 内存态"]
    end

    ArchDB -.->|底层断层| SaasStorage
    ArchDB -.->|模式断层| ConsoleStorage
    ArchBoard -.->|动作缺失| SaasCare
    ArchSwitch -.->|机制未找到| ConsoleKiosk
    ArchSource -.->|分流与回退风险| ConsoleSim
```

### 1. 存储底层断层：共同 MySQL 要求 vs SQLite 纯关系 vs 单表 JSON Blob (F-05, F-06 纠正)
- **架构决策**：ADR-0001 明确“saas、dash 与硬件相关业务共用后台 MySQL 数据源”。
- **本地源码事实**：
  1. `saas` 依赖 Node.js 22 原生 `node:sqlite`（`EVID-SAAS-STORAGE`），所有 DDL、事务及外键检查均深度绑定 SQLite。代码中没有任何 MySQL 连接池、驱动（如 mysql2）或 SQL 方言适配代码。
  2. `anqiao-console` 虽然在 `server/db.js`（`EVID-CONSOLE-DB-MODES`）中支持 `DATA_LAYER=mysql`，但其核心业务表（`tenant_alerts`、`ltc_state`、`tenant_vitals`、`device_registry`）均将整个业务对象树序列化为 `MEDIUMTEXT`（在 SQLite 模式下为 `TEXT`）存入一个单元格。
  3. **范围性断言说明**：JSON 存储形态本身不能直接推导为应用层必然完全缺失事务或审计能力（例如其代码中有单行锁和审计日志），但其非范式化存储客观上无法直接支撑多系统间的标准 SQL 跨表关联分析与规范化商业对账。
  4. 两个项目之间不存在共享的 MySQL schema 定义、共享的连接库或共享数据库迁移脚本。

### 2. 护士台动作契约断层：医院全套医嘱 vs 机构护理动作缺失 (F-04 纠正)
- **架构决策**：首版护士台采用传统医院护士工作台模式，但具体动作须明确养老机构护理契约，不自动引入医院全套医嘱/用药。
- **本地源码事实**：
  1. `saas` 的 `care` 模块仅为 `.gitkeep`（`EVID-SAAS-CARE-EMPTY`），无日常巡视、体征录入或护理履约接口。
  2. `anqiao-console` 仅包含医保长护险（LTC）的外出上门服务工单（`v1/ltc/work-orders`），其操作权限断言为 `assertPerm(ctx, 'supervision:operate')`（`EVID-CONSOLE-LTC-ACTION`）。其 `server/shared-terminal-fsm.js`（`EVID-CONSOLE-SHARED-TERMINAL-FSM`）虽然设计了双人临床签名，但未挂载到 HTTP 路由，且缺乏养老院日常巡房、翻身、体征监测等传统护士台操作接口。

### 3. 大厅身份与专用密码断层：免密公屏白名单 vs 维度切换专用密码 (F-03, F-08 纠正)
- **架构决策**：大厅驾驶舱提供机构运营与核心设备两个数据维度；每次切换须输入机构设置的专用切换密码；撤权与会话管理清晰。
- **本地源码事实**：
  1. **专用切换密码**：在 `saas` 与 `anqiao-console` 的全部本地源码中，**完全未找到（not-found）任何大厅维度切换密码的存储、校验或配置逻辑**。*注意：本地未找到不能单独证明生产环境必然不存在，但本地代码库确实缺乏此实现基础。*
  2. **公屏身份机制 (F-08 纠正)**：`anqiao-console` 仅通过 `isScreenPublicGet` 白名单作为免密只读门控；`X-Screen-Tenant` 标头仅用于选择身份租户口味，且错配会导致会话作废。该机制为静态白名单免密投影，非受控的专用密码安全会话。
  3. **会话撤权边界 (F-03 纠正)**：`anqiao-console` 的 JWT 为无状态令牌（8h TTL），停用账号（`saas_users.is_active=0`）不会立即使已签发令牌失效；`saas` 虽然具备基于 `auth_version` 的强撤权，但未建立大厅大屏的专用只读身份。

### 4. 数据源分流与回退断层：真实/演示空间隔离 vs 内存种子混杂 (F-07 纠正)
- **架构决策**：首版同时交付真实与演示来源，并分别严格隔离；未安装、未采样的设备不得生成真实监测值。
- **本地源码事实**：
  1. `anqiao-console` 中真实与演示设备混杂在同一个 `DEVICE_ASSETS` 列表中。
  2. **回退行为 (F-07 纠正)**：当数据库连接不可用时，`server/db.js`（`EVID-CONSOLE-DB-FALLBACK-LOG`）在打印 `console.error` 错误日志后回退到 seed 内存模拟数据。虽然该行为具备错误日志输出而非无感静默，但在生产中由真实数据库故障退回模拟数据依然会破坏真实与演示空间的隔离保障。其实际运行可观测性仍为 `runtime-unverified`。
  3. `saas` 中无任何设备数据接入与模拟分流代码。

---

## 四、本地证据限制与脱敏说明

1. **证据来源边界**：本报告所有证据均直接读取自本地文件系统 `D:/Project/中科安樵` 下的静态源码及文档，每一项结论均绑定文件绝对路径、起止行号与完整 64 位 SHA-256（详见 `evidence.json`）。
2. **脱敏保护执行**：绝不触碰 `.env`、密钥文件、SQLite 二进制文件、生产数据库连接串或真实设备台账。所有在证据与报告中出现的表名、字段名、类名均限定于架构和 DDL 声明层面。
3. **运行态未验证声明**：所有映射项统一标注 `runtime-unverified`。静态源码中的路由定义与函数实现并不自动等同于华为云生产服务器或现场凯健养老院的实际运行表现。
4. **范围性断言原则**：
   - 本地未找到不能推定生产不存在。
   - JSON 单表存储不能推定应用层绝对无事务或审计。
   - 所有下一切片建议仅为设计建议，不等于冻结需求。

---

## 五、对应未决事项 (OPEN Decisions) 缺口分析 (F-01 纠正)

本节严格按照冻结的 `docs/engineering/open-decisions.md`（v0.4，SHA-256: `9D6C84C3AB5D7E1251953BC0BB5996E72EE26B8C671205950CB7D581593BE0BF`）对齐全部 OPEN 项。

> [!IMPORTANT]
> **关于已关闭项与未决项的定案原则**：
> - **OPEN-10**（仅大厅驾驶舱提供双维度密码切换；护士台保留传统工作台模式）与 **OPEN-11**（机构设置专用切换密码，不采用工作人员账号再认证）已于 2026-10-12 由用户决策正式**关闭 (closed)**。本报告确认其关闭状态保持原样，不予重新打开。
> - **本地源码现状不能据此关闭任何 OPEN 条目**。源码分析仅呈现客观静态事实，所有 OPEN 项的关闭必须由架构/产品方根据关闭条件正式定案，并经后续端到端测试与运行验证确认。

| ID | 未决事项原名称 | 冻结阻塞范围 | 本地源码映射事实与现状 | 本轮覆盖情况 | 关闭所需输入/动作 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OPEN-01** | 两维度必备指标与护士台动作 | 具体功能、状态机、验收 | `saas` 仅有入住/退住/房态/账单，无日常护理；`console` 仅有 LTC 医保工单（`supervision:operate`）与种子老人。 | **有依据覆盖**：已明确两端缺乏日常护理动作事实。 | 按 saas 领域提出运营/设备指标矩阵和护理工作流动作；冻结首版必交项与后端依赖。 |
| **OPEN-02** | MySQL schema 与公共接口映射 | 机构/设备/观察/事件等读写契约和实际对账 | `saas` 绑死 `node:sqlite`；`console` 为单表 JSON blob MySQL；两者无共享连接或统一模式。 | **有依据覆盖**：已完整映射 16 项领域路由与存储路径。 | 核对既有后台的无凭据接口/schema资料、字段口径与可测试条件。 |
| **OPEN-03** | 实际后台与身份宿主归属 | 服务定位、身份复用和跨仓修改 | `saas` 具备基于 SQLite 的 Cookie/Session 宿主；`console` 为无状态 JWT（8h TTL，停用不即时撤销，`EVID-CONSOLE-USER-ADMIN`）。两者无统一身份。 | **有依据覆盖**：已说明两端鉴权与用户管理实现边界。 | 对照实际运行服务建立事实/命令/投影归属，不以本地文档代替运行证据。 |
| **OPEN-04** | 演示/真实隔离实现 | 存储、连接器、构建和部署契约 | `console` 采用 `SIM-` 前缀短路至确定性仿真生成器，但设备列表中真伪混杂，且 DB 异常时日志化回退至 seed 内存数据；`saas` 无设备模块。 | **有依据覆盖**：已定位仿真算法与回退分支代码。 | 比较独立部署/存储/分区方案并冻结可检验边界。 |
| **OPEN-05** | 护士台岗位范围与大厅可公开投影 | 详情、命令、会话和字段授权 | 护士台日常操作接口在两端均缺位；大厅投影在 `console` 依赖 `isScreenPublicGet` 白名单免密放行，缺乏大屏受控身份建模。 | **有依据覆盖**：已澄清公屏门控与放行规则。 | 冻结岗位/资源/动作矩阵、大厅获准字段、撤权与展示身份；不默认匿名或另建个人端。 |
| **OPEN-06** | 两类终端与视觉目标 | 设计稿、布局与视觉验收 | 本地 `anqiao-dashboard` 提供旧版大屏前端样式，但本轮静态后台映射未覆盖前端具体视口与代表页面。 | **未覆盖**：属于前端视觉与终端视口范畴，本只读后台包不作推导。 | 确定护士台/大厅目标视口、观看条件和交互设备，冻结代表页面。 |
| **OPEN-07** | 指标语义与可靠性预算 | 公式、状态、快照、缓存、刷新与性能验收 | `saas` 有房态实时 SQL 聚合（`EVID-SAAS-ROOM-STATE`）；`console` 在内存种子数据上计算统计（`computeOverview`）。两端均无生产级指标快照与可靠性预算。 | **有依据覆盖**：已梳理房态与概览的计算源码。 | 指标字典、独立算例、分子分母、快照/过期规则和代表负载。 |
| **OPEN-08** | 技术栈与工程脚本 | 实现目录、依赖、lint/test/build | `dash` 目前仅有文档与进度工具（`npm run progress`），尚无业务工程脚本。 | **未覆盖**：需在 OPEN-01/03/06 定案后通过架构 ADR 建立。 | OPEN-01/03/06 之后给有依据的技术 ADR；真实脚本建立后才引用。 |
| **OPEN-09** | 商业交付与运行条件 | 最终签收与生产就绪 | 华为云服务器（`1.94.51.126`）与凯健现场环境不在本地只读静态核查范围内。 | **未覆盖**：涉及生产部署拓扑与运维责任，超出本地静态源码范围。 | 部署归属、运行环境、运维责任、真实接入及发布验收条件。 |
| **OPEN-12** | 初始维度与恢复策略 | 初次加载/刷新/到期/退出后视图 | 两端源码均无大厅维度状态管理或超时退出机制。 | **有依据覆盖**：已确认本地源码两端均不存在对应实现。 | 推荐大厅默认机构运营供裁定；定义恢复原授权视图与触发重新校验条件，不靠 URL 绕过。 |
| **OPEN-13** | 机构专用密码管理与访问策略 | 配置/重置、多屏、限流、上下文有效期和撤销 | 两端源码中完全未找到专用切换密码管理接口或存储模型。*注：此项由原报告 OPEN-05 中剥离并正确归位。* | **有依据覆盖**：确认本地完全未找到相关实现。 | 架构方细化后台管理授权、存储与失效规则，并给可检验参数；不要求用户在聊天提供密码。 |

---

## 六、建议下一切片与所需输入契约 (设计建议)

> [!NOTE]
> 本节内容性质为**技术建议**，不属于冻结需求，亦不自动获准实施。具体任务包派发由架构负责人与用户裁定。关于旧大屏视觉资产（`anqiao-dashboard`），其 Vue3/ECharts/Three.js 组件模板仅作为大厅驾驶舱前端界面的参考物料，不混入 OPEN 决策追踪。

### 1. 待架构方或用户输入的无凭据业务要素
1. **凯健（苏州）首期在册设备清单**：真实 AI 健康守护仪 SN 号及房间床位绑定关系（无须鉴权秘钥，仅需台账映射）。
2. **后台架构归属决策 (OPEN-03)**：裁定 dash 是作为独立前端调用统一服务，还是扩展 `saas` 补充 MySQL 数据接口。
3. **护士台核心护理动作清单 (OPEN-01)**：冻结首版护士工作台必交操作（如“异常处置确认”、“护理打卡标记”等最小闭环动作）。

### 2. 建议的最小实现切片草案 (Slice-1: DASH-CORE-001)
- **建议切片名称**：`DASH-CORE-001：大厅驾驶舱双维度与公屏安全访问协议契约`
- **建议范围**：
  1. 冻结大厅驾驶舱专用切换密码规范（存储散列算法、验证接口契约、防爆破重试限制，对应 OPEN-13）。
  2. 建立真实空间与演示空间的隔离分流契约（对应 OPEN-04）。
  3. 定义大厅只读受控凭据与超时恢复策略（对应 OPEN-05, OPEN-12）。
- **执行前所需输入**：架构方冻结的 SPEC 文档及一个必然失败的公共接口端到端测试用例。
