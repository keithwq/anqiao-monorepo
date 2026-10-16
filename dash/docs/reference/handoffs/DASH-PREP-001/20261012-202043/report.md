# DASH-PREP-001：本地后台、公共接口与身份来源只读映射报告

- **报告标识**：`DASH-PREP-001-REPORT-20261012-202043`
- **执行任务包**：`docs/engineering/task-packages/DASH-PREP-001.md` (v1.0)
- **执行者**：Antigravity 中的 Gemini 3.8 Flash (High)
- **执行时间**：2026-10-12T20:20:43+08:00 至 2026-10-12T20:28:40+08:00
- **工作区及参考目录**：
  - 本地工作区：`D:/Project/中科安樵/dash`
  - 参考项目 1：`D:/Project/中科安樵/saas`
  - 参考项目 2：`D:/Project/中科安樵/anqiao-console`
- **机器可读产物**：
  - 映射表：`docs/reference/handoffs/DASH-PREP-001/20261012-202043/mapping.json`
  - 证据表：`docs/reference/handoffs/DASH-PREP-001/20261012-202043/evidence.json`
  - 执行收据：`docs/reference/handoffs/DASH-PREP-001/20261012-202043/receipt.md`

---

## 一、基线核对与环境前提

### 1. 冻结输入哈希核验
依据 `docs/engineering/task-packages/DASH-PREP-001.inputs.json`，对上级指示、SPEC、ADR 及交接协议共 11 项基线文件进行 SHA-256 完整性核对：
- `AGENTS.md`：`97388B0CFBAB9DF2D2190C4305A6416199410A1C0B44AD44B5A44D7D808D8837`（一致）
- `docs/spec/commercial-cockpit.md`：`822353E2200A8B0E6B0FBCCA94D86936F59565BFCAFBE23B22A175C4DC07FFA7`（一致）
- `docs/spec/institution-boards.md`：`B0B3DF0D166A6CDC2D23037FDE78E7F23F05FEB53181883A13C0652048875209`（一致）
- `docs/spec/perspective-switch.md`：`1BAF7EAD153943BB5F0968E81E55441CCD86064CDB03B3D2937F103A5324585B`（一致）
- `docs/adr/0001-shared-mysql-and-two-boards.md`：`2B6BA28F000CD5F63C33C61FCAFDED083FA5242083C0E98D27A5850E725C4798`（一致）
- `docs/adr/0002-perspectives-and-nursing-workspace.md`：`689A806EE4CBD6A46BC370EFBB19918C706FAD1A7F1E7596E3D944A8C166CCC8`（一致）
- `docs/engineering/open-decisions.md`：`9D6C84C3AB5D7E1251953BC0BB5996E72EE26B8C671205950CB7D581593BE0BF`（一致）
- `docs/engineering/agent-handoff.md`：`A2B3CE34F7A901C15922E8FD20A01F1D27DB11D6822440052B71FBC8ECF01A2B`（一致）
- `docs/reference/local-evidence.md`：`D93ADD52498D808756838907200D9729785F38C5D504F54FF16ECDB8C8551040`（一致）
- `docs/engineering/task-packages/DASH-PREP-001.md`：`90358FF649A131087EB8B88E4AC03E79A3A360E4D35E1260ECE77FC2F77DFF36`（一致）
- `D:/Project/AGENTS.md`：`D968235E06FC6EBC8C9917BD6072385BE5ACAAAED1987937C902F1631EF5B186`（一致）

**核验结论**：11 项基线文件哈希全部匹配，核查前提确凿，未发生规范漂移。

### 2. 执行假设与只读边界
- 本轮工作严格限定在**本地只读静态源码分析**，不连接生产网络、不访问外部数据库、不启动运行服务、不安装依赖。
- 不读取任何凭据文件（`.env*`）、真实设备数据或个人敏感信息；报告中涉及的表结构、字段名与路由均已做脱敏处理。
- 业务界面固定为“传统护士工作台”与“大厅驾驶舱”两类；真实与演示数据空间分别隔离；大厅运营/设备维度切换需专用密码。
- 本报告反映的是本地源码现实与架构决策之间的客观差距，不作为业务签收依据。

---

## 二、六类业务链路源码事实映射

通过对 `saas` 与 `anqiao-console` 两大参考代码库的系统排查，针对机构核心业务链条梳理出“已有声明 → 路由/公共入口 → 授权 → 应用层 → 存储”链路：

### 1. 机构 / 租户 (org / tenant)
- **`saas` 链路**：
  - **声明**：`saas/docs/spec/commercial-modules.md`（COMM-OPS-001）、`saas/server/platform/schema.js`（`EVID-SAAS-CANONICAL-SCHEMA`）。
  - **公共入口**：**`null`**。`saas` 服务端仅在登录会话中绑定 `tenant_id`，但**未对外暴露租户或机构级别的管理 CRUD 路由**。
  - **授权**：`server/modules/account/internal/account-http-dispatcher.js`（`EVID-SAAS-ACCOUNT-DISPATCHER`）中基于 Cookie 会话拦截与校验 `session.tenant_id`。
  - **应用层**：`server/platform/schema.js` 的 `initCanonicalSchema` 提供基础表定义，无独立 tenant 领域服务暴露。
  - **存储**：SQLite 表 `tenants`（字段：`tenant_id, name, status, created_at`）、`facilities`、`floors`（`EVID-SAAS-STORAGE`, `EVID-SAAS-CANONICAL-SCHEMA`）。
  - **判定**：`source-located`（底层存储模型定位，但无 HTTP 公共入口）。
- **`anqiao-console` 链路**：
  - **声明**：`anqiao-console/docs/INTEGRATION-SPEC.md`。
  - **公共入口**：`GET /v1/tenants`（仅限管理员）、`POST /v1/admin/tenants`（创建租户或开通伙伴沙箱）、`POST /v1/auth/switch-tenant`（租户切换）（`EVID-CONSOLE-ENTRY-ROUTER`，L2131-2262, L561-606）。
  - **授权**：基于 Bearer Token 解析 payload，平台管理端点要求 `role === 'su'` 或具备 `canAllocateUsers` 权限。
  - **应用层**：`server/index.js`（调用 `seed.js` 中的 `registerTenant` 与 `registerPartnerSandbox`）。
  - **存储**：**纯内存态**（`TENANT_CONFIGS` 字典），服务重启后丢失配置；持久化仅有 `saas_users` 和 `perm_groups` 落库（`EVID-CONSOLE-DB-MODES`）。
  - **判定**：`source-located`。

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
  - **存储**：SQLite 表 `beds`, `elder_profiles`, `admissions`, `bed_assignments`, `admission_reservations`, `care_levels`, `meal_plans`, `admission_contracts`，通过事务约束及 5 项部分唯一索引杜绝跨期占床冲突（`EVID-SAAS-ADMISSION-SCHEMA`）。
  - **判定**：`source-located`（链路完整）。
- **`anqiao-console` 链路**：
  - **声明**：`anqiao-console/docs/API-CONTRACT.md`。
  - **公共入口**：`GET /v1/floors`、`GET /v1/wards`、`GET /v1/beds`、`GET /v1/patients`、`GET /v1/patients/:id`（`EVID-CONSOLE-ENTRY-ROUTER`，L2352-2369, L2087-2100）。
  - **授权**：Bearer Token 鉴权；公屏请求命中白名单时自动伪造注入 `screenViewerAuth` 绕过校验（`EVID-CONSOLE-KIOSK-AUTH`）。
  - **应用层**：`server/seed.js`（`listFloors`, `listWards`, `listBeds`, `getPatientDetail`）。
  - **存储**：内存中的种子生成数组；`tenant_vitals` 表仅按老人存体征快照 JSON blob（`EVID-CONSOLE-DB-SCHEMAS`），无真实业务增删改查支持。
  - **判定**：`source-located`。

### 3. 护理任务 / 履约 (care task / fulfillment)
- **`saas` 链路**：
  - **声明**：`saas/docs/spec/commercial-product.md` 提及护理计划。
  - **源码现状**：`saas/server/modules/care/` 仅包含一个 `.gitkeep` 占位文件（`EVID-SAAS-CARE-EMPTY`）；`saas/server/modules/work-order/` 也仅为 `.gitkeep`。
  - **公共入口 / 授权 / 应用层 / 存储**：全部为 **`null`**。
  - **判定**：`document-only`（仅文档草案提及，代码库内完全未实现）。
- **`anqiao-console` 链路**：
  - **声明**：`anqiao-console/docs/PLATFORM-SPEC.md`、`docs/RESEARCH-SUQIAN-LTC.md`。
  - **公共入口**：仅具备医保长护险（LTC）领域的上门服务与工单流接口（`EVID-CONSOLE-LTC-ROUTES`）：
    - `GET /v1/ltc/work-orders`（工单列表）
    - `POST /v1/ltc/work-orders/:id/action`（执行工单派单/结案）
    - `GET /v1/ltc/service-plans`、`GET /v1/ltc/service-visits`
    - **机构传统护士工作台日常护理动作**：**`null`**（无日常巡视、体征录入、生命体征复测等院内护理履约接口）。
  - **授权**：`server/ltc.js` 中的 `authorize(ctx, 'work_order:action')` 等权限控制。
  - **应用层**：`server/ltc.js`（`actionWorkOrder`）；此外 `server/shared-terminal-fsm.js`（`EVID-CONSOLE-SHARED-TERMINAL-FSM`）定义了 `createDualSignedAction`（临床双人签名动作），但该方法**未挂载到任何对外 HTTP 路由**。
  - **存储**：整个长护险状态以单个 JSON 字符串直接持久化到 `ltc_state` 表的 `payload MEDIUMTEXT` 字段中（`id=1`）（`EVID-CONSOLE-DB-SCHEMAS`）。
  - **判定**：`source-located`（仅有 LTC 医保外呼工单，院内日常护理履约接口缺失）。

### 4. 事件 / 处置 (event / alert / handling)
- **`saas` 链路**：
  - **声明**：住居事件（外出、归院）在 ADR-0013 中定义；物联安全报警在产品规格中提及。
  - **源码现状**：
    - 物联告警模块 `saas/server/modules/alert/` 仅有 `.gitkeep`（`EVID-SAAS-ALERT-EMPTY`），无报警处理代码。
    - 住居事件在 `server/modules/admission-checkin/internal/residence-event-service.js` 内部有代码，存储于 `residence_events` 表（`EVID-SAAS-ADMISSION-SCHEMA`），但**未对外暴露独立的 HTTP 处置路由**（`publicEntry: null`）。
    - 审计事件存储于 `audit_events` 表（`EVID-SAAS-CANONICAL-SCHEMA`）。
  - **判定**：`source-located`（住居与审计事件存储就绪，物联报警模块为空）。
- **`anqiao-console` 链路**：
  - **声明**：`anqiao-console/docs/API-CONTRACT.md`。
  - **公共入口**：
    - `GET /v1/alerts?status=&level=&page=&page_size=`（告警列表查询）
    - `POST /v1/alerts/:id/claim`（告警接单）
    - `POST /v1/alerts/:id/handle`（告警处置，提交 `note` 备注）
    - `GET /v1/hardware/alarms`（硬件/SIM告警查询）
    - WebSocket `/v1/ws`（实时报警广播）
  - **授权**：`authorize(authPayload, 'alert:read' | 'alert:claim' | 'alert:handle')`；公屏只读免密，但写操作（claim/handle）被严格拦截（`EVID-CONSOLE-ENTRY-ROUTER`, `EVID-CONSOLE-ALERTS-FLOW`）。
  - **应用层**：`server/index.js`（`handleAlertClaim`, `handleAlertHandle`，严格维护 `triggered -> handling -> handled` 状态机）。
  - **存储**：按租户将告警列表整体序列化后存入 `tenant_alerts` 表的 `payload MEDIUMTEXT` 字段（`EVID-CONSOLE-DB-SCHEMAS`）。
  - **判定**：`source-located`（功能可用，但存储为单表 JSON 文档形态）。

### 5. 设备观察 / 绑定 (device observation / binding)
- **`saas` 链路**：
  - **声明**：`saas/docs/contract/device-medical-exchange.md`（仅为协议草案）。
  - **源码现状**：`saas/server/modules/device-integration/` 仅包含 `.gitkeep`（`EVID-SAAS-DEVICE-EMPTY`）；`saas/server/modules/vitals/` 也仅为 `.gitkeep`。
  - **公共入口 / 授权 / 应用层 / 存储**：全部为 **`null`**。
  - **判定**：`document-only`。
- **`anqiao-console` 链路**：
  - **声明**：`anqiao-console/docs/API-CONTRACT.md`。
  - **公共入口**：
    - 台账与绑定：`GET /v1/devices`、`POST /v1/devices`、`GET /v1/device-assignments`、`POST /v1/device-assignments`、`POST /v1/devices/:id/lifecycle`
    - 遥测观察数据：`GET /v1/hardware/latest`、`GET /v1/hardware/daily`、`GET /v1/hardware/today`、`GET /v1/hardware/sleep`、`GET /v1/hardware/report-dates`
  - **授权**：`authorize(authPayload, 'device:read')`；对公屏访问限定必须在 `DEVICE_ASSETS` 在册白名单范围内（`screenMayReadHardware`）。
  - **应用层**：
    - 代理分流器：`server/index.js` 中的 `handleHardwareProxy`（`EVID-CONSOLE-HW-PROXY`）。
    - 外部转发：`server/hw.js` 中的 `hardwarePost`（`EVID-CONSOLE-HW-CLIENT`）转发给 `api.health-track.anqiaokj.com`。
    - 确定性仿真：`server/sim-telemetry.js`（`EVID-CONSOLE-SIM-TELEMETRY`），针对 `SIM-` 前缀设备短路至本地确定性 PRNG 生成器。
  - **存储**：MySQL 模式下落入 `device_registry` 表（`id=1, assets MEDIUMTEXT, lifecycle_logs MEDIUMTEXT`，整个资产数组存为一个 JSON blob）；SQLite 模式下未提供建表语句。
  - **判定**：`source-located`。

### 6. 指标 / 统计 / 运营看板汇总数据源 (metrics / summary)
- **`saas` 链路**：
  - **声明**：`saas/docs/spec/commercial-modules.md`（COMM-OPS-001：要求来源、分母、快照与对账）。
  - **公共入口**：仅暴露局部房态汇总 `GET /api/v1/admission/room-state`（`EVID-SAAS-ADMISSION-ROUTES`）；综合运营看板接口为 **`null`**。
  - **授权**：`authorize('admission:read', { facilityId })`。
  - **应用层**：`server/modules/admission-checkin/internal/room-state-service.js`（`EVID-SAAS-ROOM-STATE`）；`server/modules/billing/internal/summary-service.js` 仅供内部调用。
  - **存储**：SQLite 表基于第一范式实时聚合计算。
  - **判定**：`source-located`（局部房态就绪，全局驾驶舱数据源缺位）。
- **`anqiao-console` 链路**：
  - **声明**：`anqiao-console/docs/API-CONTRACT.md`。
  - **公共入口**：`GET /v1/overview`、`GET /v1/stats/demographics`、`GET /v1/stats/rankings`、`GET /v1/geo/cities`、`GET /v1/geo/devices`、`GET /v1/shift`（`EVID-CONSOLE-ENTRY-ROUTER`）。
  - **授权**：Bearer Token；或公屏免密访问（`isScreenPublicGet` 命中后注入 `screenViewerAuth`）。
  - **应用层**：`server/seed.js` 中的 `computeOverview`、`getDemographics`、`getRankings`。
  - **存储**：内存中由种子生成的 `patients`、`alerts` 统计汇总；无第一范式关系数据库供数。
  - **判定**：`source-located`。

---

## 三、架构决策与现有本地代码的四大核心差距

对照已接受架构决策（ADR-0001、ADR-0002）与双看板 SPEC，揭示出以下关键差距：

```mermaid
flowchart TD
    subgraph ADR0001["ADR-0001 / ADR-0002 架构要求"]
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
        ConsoleKiosk["无密码公屏白名单 screen_viewer 伪造\n无专用密码与维度切换机制"]
        ConsoleSim["SIM- 前缀确定性生成器\n与外部硬件云代理混杂"]
    end

    ArchDB -.->|底层断层| SaasStorage
    ArchDB -.->|模式断层| ConsoleStorage
    ArchBoard -.->|动作缺失| SaasCare
    ArchSwitch -.->|机制未找到| ConsoleKiosk
    ArchSource -.->|依赖清洗分流| ConsoleSim
```

### 1. 存储底层断层：共同 MySQL 要求 vs SQLite 纯关系 vs 单表 JSON Blob
- **架构决策**：ADR-0001 明确“saas、dash 与硬件相关业务共用后台 MySQL 数据源”。
- **本地源码事实**：
  1. `saas` 依赖 Node.js 22 原生 `node:sqlite`（`EVID-SAAS-STORAGE`），所有 DDL、事务（`withImmediateTransaction`）及 PRAGMA 检查（`PRAGMA foreign_key_check`）均深度绑定 SQLite。代码中**没有任何 MySQL 连接池、驱动（如 mysql2）或 SQL 方言适配代码**。
  2. `anqiao-console` 虽然在 `server/db.js`（`EVID-CONSOLE-DB-MODES`）中支持 `DATA_LAYER=mysql`，但其建表策略为**“单表存储 JSON Blob”**：`tenant_alerts`、`ltc_state`、`tenant_vitals`、`device_registry` 均将整个对象树序列化为 `MEDIUMTEXT` 存入一个单元格。这**并非关系型第一范式数据库**，无法支撑跨系统 SQL 关联、事务一致性与商业审计对账。
  3. 两个项目之间**不存在任何共享的 MySQL schema 定义、共享的连接库或共享数据库迁移脚本**。

### 2. 护士台动作契约断层：医院全套医嘱 vs 机构护理动作缺失
- **架构决策**：首版护士台采用传统医院护士工作台模式，但具体动作须明确养老机构护理契约，不自动引入医院全套医嘱/用药。
- **本地源码事实**：
  1. `saas` 的 `care` 模块仅为 `.gitkeep`（`EVID-SAAS-CARE-EMPTY`），无任何护理任务下发、执行、打卡或复测接口。
  2. `anqiao-console` 仅包含医保长护险（LTC）的外出上门服务工单（`v1/ltc/work-orders`）。其 `server/shared-terminal-fsm.js`（`EVID-CONSOLE-SHARED-TERMINAL-FSM`）虽然设计了当班人员池、30 秒自动锁屏与双人临床签名，但**未挂载到 HTTP 路由**，且缺乏养老院日常巡房、翻身、体征监测等传统护士台操作接口。

### 3. 大厅身份与专用密码断层：免密公屏白名单 vs 维度切换专用密码
- **架构决策**：大厅驾驶舱提供机构运营与核心设备两个数据维度；每次切换须输入机构设置的专用切换密码；撤权与会话管理清晰。
- **本地源码事实**：
  1. **专用切换密码**：在 `saas` 与 `anqiao-console` 的全部本地源码中，**完全未找到（not-found）任何大厅维度切换密码的存储、校验或配置逻辑**。
  2. **公屏身份机制**：`anqiao-console` 当前通过在 `server/index.js`（`EVID-CONSOLE-KIOSK-AUTH`）中拦截未带 Token 的请求，若命中 `SCREEN_GET_EXACT` 白名单或包含 `X-Screen-Tenant` 标头，直接在内存伪造注入一个 `screen_viewer`（`kiosk: true`）身份。这种做法是**隐式绕过鉴权的公屏白名单**，而非经过安全建模的大屏受控终端，且无法进行主动撤权（因为是无状态的注入）。
  3. `saas` 中仅有基于 Cookie 的员工会话（`sessions` 表带 `auth_version` 强撤权）（`EVID-SAAS-ACCOUNT-SCHEMA`），但**没有为大厅大屏设立只读身份或投屏会话**。

### 4. 数据源分流与回退断层：真实/演示空间隔离 vs 内存种子混杂
- **架构决策**：首版同时交付真实与演示来源，并分别严格隔离；未安装、未采样的设备不得生成真实监测值。
- **本地源码事实**：
  1. `anqiao-console` 中真实与演示设备混杂在同一个 `DEVICE_ASSETS` 内存列表里。虽然通过 `SIM-` 前缀在 `server/index.js`（`EVID-CONSOLE-HW-PROXY`）处分流给 `sim-telemetry.js`（`EVID-CONSOLE-SIM-TELEMETRY`），但若数据库连接不可用，服务会**静默回退到 seed 内存模拟数据**（`loadAllTenantAlerts` fallback 到 seed），导致生产排查困难。
  2. `saas` 中无任何设备数据接入与模拟分流代码。

---

## 四、本地证据限制与脱敏说明

1. **证据来源边界**：
   - 本报告所有证据均直接读取自本地文件系统 `D:/Project/中科安樵` 下的静态源码及文档，每一项结论均绑定文件绝对路径、起止行号与读取时 SHA-256（详见 `evidence.json`）。
2. **脱敏保护执行**：
   - 绝不触碰 `.env`、密钥文件、SQLite 二进制文件、生产数据库连接串或真实设备台账。
   - 所有在证据与报告中出现的表名、字段名、类名均限定于架构和 DDL 声明层面，不夹带任何机构实际运行样本、老人个人隐私数据或硬件厂商访问秘钥。
3. **运行态未验证声明**：
   - 所有映射项统一标注 `runtime-unverified`。静态源码中的路由定义与函数实现并不自动等同于华为云生产服务器（`1.94.51.126`）或现场凯健（苏州）养老院的实际运行表现。

---

## 五、对应未决事项 (OPEN Decisions) 缺口分析

基于上述本地源码事实，为 `docs/engineering/open-decisions.md` 中各项未决问题提供客观事实依据：

| 未决事项 | 本地源码映射事实 | 形成的确定性缺口与事实结论 |
| :--- | :--- | :--- |
| **OPEN-01** (真实机构首发业务清单) | `saas` 仅有入住/退住/房态/账单，无日常护理；`console` 仅有 LTC 医保工单与种子老人。 | 凯健（苏州）的真实业务清单在本地代码中不存在，必须由用户/机构方输入首发清单。 |
| **OPEN-02** (后台共用与工程归属) | `saas` 绑死 `node:sqlite`；`console` 仅有单表 JSON blob MySQL；两者无共享连接或统一模式。 | **重大断层**：根本不存在现成的“共享后台 MySQL”。必须明确 dash 的接口是调 saas 还是独立起后台，以及谁来实现真正的 MySQL 关系型持久化。 |
| **OPEN-03** (公共数据源与真实设备可用性) | `console` 实现了 `sim-telemetry.js` 确定性仿真与 `hw.js` 代理，但设备台账为内存态；`saas` 无设备模块。 | 凯健首期设备清单未在本地入库。SIM- 仿真算法可复用为演示空间源，但真实设备需明确硬件云转发账号与白名单。 |
| **OPEN-04** (护士台具体业务动作范围) | `console` 仅有告警 claim/handle 及 `shared-terminal-fsm.js`（未挂载）；`saas` 的 care 为空。 | 护士台的“操作”动作目前仅有告警处理具备源码事实，其余日常护理动作契约全部空缺。 |
| **OPEN-05** (维度切换密码与鉴权方案) | 两端均无切换密码；`console` 为公屏伪造身份，`saas` 为 Cookie session。 | 专用切换密码需要全新设计与实现（包括存储、校验 API、错误重试与大厅只读会话模型）。 |
| **OPEN-07** (演示空间数据来源与生成策略) | `console/server/sim-telemetry.js` 具备确定性 (sn, date) 生成算法，符合医学参考区间规范。 | 演示空间具备高质量仿真算法基础，但需要从旧项目中抽离，与真实业务空间做硬隔离。 |
| **OPEN-08** (旧大屏资产与组件复用度) | `anqiao-dashboard` 为纯前端 Vue3/ECharts/Three.js；`console` 提供了 `/v1/overview` 等接口。 | 旧版科技感大屏视觉与组件模板可供大厅驾驶舱参考，但其数据模型夹杂 mock，不可整体迁入。 |

---

## 六、建议下一切片与所需输入契约

为推动架构方冻结后续 SPEC 与下发测试任务包，提出以下建议（建议不自动获准实施）：

### 1. 待用户或后台负责人提供的无密钥材料
1. **凯健（苏州）首发设备白名单**：首期真实安装的 AI 健康守护仪 SN 清单、所在房间/床位编号（无须密码凭据，仅需台账映射关系）。
2. **后台架构归属裁定**：
   - 裁定 dash 到底是作为一个新前端连接统一的后端，还是后台接口部署在 `saas` 下？
   - 明确共同 MySQL 的主导方（是由 saas 进行 MySQL 适配，还是由单独的 backend-service 供数）。
3. **护士台 P0 核心操作动作列表**：除告警接单/处置外，护士工作台必须包含的最小闭环操作动作（如“床位状态标记”、“日常巡查打卡”等）。

### 2. 建议的最小后续实现切片 (Slice-1)
- **切片名称**：`DASH-CORE-001：大厅驾驶舱双维度与公屏安全访问协议契约`
- **范围**：
  1. 冻结大厅驾驶舱维度切换密码规范（存储散列算法、验证接口契约、切换失败防爆破限制）。
  2. 建立真实空间与演示空间的隔离分流契约（真实空间基于机构设备白名单，演示空间基于确定性 SIM 遥测）。
  3. 定义大厅只读投影凭据与撤权失效规则（废弃旧 console 隐式白名单伪造方式）。
- **所需输入契约**：
  - 架构方冻结的专用密码契约与维度切换 API 契约（SPEC）。
  - 一个端到端失败的公共接口测试用例。
