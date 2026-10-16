# 演示机构仿真与共同库演示空间

版本：DASH-DEMO-SIM-2026-10-15-v1.3。状态：**frozen**（本文件为切片 A「本地仿真与演示真实化」与切片 B「共同 MySQL 演示空间写入」的共同口径源；两任务包派发即冻结，验收编号以各任务包为准）。

v1.3（2026-10-16）扩展裁定：**血氧一并移出演示数据**——用户明确「血糖、血氧等 IoT 设备采集的数据是『无数据』，表示我们可以接，但我们没设备，所以没数据」；血氧与血压同属我方不提供的采集设备指标（真实 schema 本无血氧列，佐证 AI 健康守护仪不采集血氧）。变化：§2.2 P001 删 SpO2 值域；§3.3 参数表删血氧行、事件类型删「血氧偏低」；§3.5 `bloodOxygen` 字段保留恒 null；§4.2 `sim_vitals` 删 blood_oxygen 列。血糖暂不新增显示槽位（无冻结显示契约；「可接入未提供」原则登记，如需展示另立裁定）。受影响已验收子句并入 v1.2 所列对位收口清单（SIM-003 SpO2 值域、SIM-005 血氧事件、NT1 血氧图、NA-003 血氧阈值/显示、HIST 血氧列、NURSE-TREND 血氧小图、CLOUD-002 sim_vitals 血氧列）。

v1.2（2026-10-16）按用户业务裁定补正：**血压移出演示数据**——我方不提供血压设备，演示含血压数值会误导客户；客户自备血压设备属未来真实接入范畴（前端解析/异常规则/图表能力保留，届时接入）。变化：§2.2 P001 不变量删除血压子句；§3.3 参数表删除收缩压/舒张压两行、引擎不再生成血压；§3.5 响应字段 `bloodPressure` 保留但演示恒 `null`（契约向后兼容）；§4.2 `sim_vitals` 不再含 systolic/diastolic 血压列。已交付切片中受影响验收子句（SIM-003 血压不变量、SIM-004 bloodPressure 一致性、CLOUD-002 sim_vitals 血压列、BP-TREND 演示数据基础）不回退状态，由 DASH-DEMO-BPREM-001 承接新口径并随合并审计对位收口。

v1.1（2026-10-15 同日）按用户预建演示库的实测事实补正 §四：演示 schema 名 `api_health_track_sim`→**`api_health_track_demo`**（用户已预建，43 表空结构克隆）；表集 6→**7 张真实形表**（增 `health_data`，实测含体温列）；「运行时镜像真实表」改为「**结构核验**（结构已由用户克隆预置）」；写入器不再执行建库语句；补齐外键写入顺序、`beds.status` 在床/离床分层、3 名演示工作人员。§一~§三（引擎、演示机构模型、本地接入）与验收编号映射不变。

依据：[产品基线](commercial-cockpit.md)（DASH-DATA-001 演示与真实分别隔离、DASH-SOURCE-001 共同 MySQL、DASH-UI-001 不迁旧样本）、[ADR-0001](../adr/0001-shared-mysql-and-two-boards.md)、[数据隔离模型](data-isolation-model.md)（L1/L6/L7）、[护士台 Phase 1](nurse-station-phase1.md)/[Phase 2](nurse-station-phase2.md)、[错误协议](error-protocol.md)、[后台核查报告](../reference/handoffs/DASH-BACKEND-RECON-001/20261013-120000/recon-report.md)（45 表事实）、[真实接入契约草稿](backend-integration-contract.md)（draft，仅引用不冻结）。用户 2026-10-15 裁定记录见 [未决事项](../engineering/open-decisions.md)。

## 一、目标与非目标

**目标**：在没有真实部署的前提下，用确定性仿真引擎生成一套仿照真实养老机构住户一日 24 小时（含 72h 回看窗口）的演示数据：住户各有生理画像，体征随昼夜节律变化，偶发异常事件产生告警，数据带种子化随机性且可复现；并将同一套数据物化写入共同 MySQL（aqkj @1.94.51.126:3306）的**演示隔离空间**。

**非目标（本 SPEC 不做）**：

- 不改大厅运营四数与趋势（40/24/12/4、60% 为已验收钉死值；用户 2026-10-15 裁定保持）。
- 不改大厅设备维度台账与聚合（13 台、90.0%、324 次等已钉死；台账与住户绑定口径的展示不一致登记为 OPEN-17，待 DEVICE-TREND 审计收口后另立切片）。
- 不动 `space=real` 任何路径；不接 saas 进程；不写真实空间任何表。
- 不新增照护任务、交班、实时推送（分别挂 OPEN-01 与 Phase 1 排除项）。
- 不迁移旧项目样本数据；仅复用「fnv1a + mulberry32 确定性种子」算法思路（DASH-PREP-AUDIT-001 已审计确认该方法，样本零迁入）。

## 二、演示机构模型

### 2.1 规模与床位（与已冻结大厅口径逐项相等）

| 项 | 值 | 依据 |
| --- | --- | --- |
| 总床位 | 40 | hall-overview standard 快照钉死值 |
| 在住 / 空床 / 预留 | 24 / 12 / 4 | 同上；护士台床位列表必须与大厅四数逐项相等 |
| 楼层/区域 | 全部 2F 东区 | Phase 1「固定单一上下文 东区/2F」不回退 |
| 床位号 | 201–240 | 既有 201–221 原样保留（含 210 空床、无 P010 的历史缝隙原样保留）；新增 222–226（在住 P021–P025）、227–236（空床 ×10）、237–240（预留 ×4） |

### 2.2 住户名册（24 名）

**特征夹具（7 名，数据保持静态文件原样，禁止引擎改写）**——它们是各 UI 状态的演示角色，其钉死断言见已验收测试（DASH-NURSE-001~008、DASH-NURSE-HIST-001~006、DASH-NURSE-BP-TREND-001~004）：

| 住户 | 角色 | 钉死要点 |
| --- | --- | --- |
| P002 | 未绑定 | bound=false，全 null，`该对象暂未绑定健康守护仪` |
| P003 | 停用（过期） | minutesAgo ≥ 30，isExpired=true |
| P004 | 心率异常 | 当前恒 105；历史 144 点全部 HR>100 |
| P005 | 血氧异常 | 当前恒 93；历史 144 点全部 SpO2<95 |
| P018 | 体温轻度偏高 | hasAlert、`体温轻度偏高 (37.1°C)` |
| P019 | 停用 | bound 且 72h 无采样 |
| P020 | 离线 | bound 且 72h 无采样 |

**引擎住户（17 名，由仿真引擎按请求时刻实时求值）**：

| 住户 | 档案类型 | 约束 |
| --- | --- | --- |
| P001 | 健康稳定 | 任意时刻不触发任何异常标记（NA-03 阈值），144 点全部 dataQuality=normal；HR∈[62,92]、体温∈[36.2,37.2]；血压（v1.2）/血氧（v1.3）起不再生成（恒 null，见 §3.3） |
| P006–P009、P011–P017（11 名） | 常规画像 | 昼夜节律完整；事件日历可产生偶发异常点与告警；无缺失点（全部 dataQuality=normal，值可能异常） |
| P021–P025（5 名，新增） | 常规画像＋慢病标签 | 同上，另允许每 72h ≤2 个 `missing` 点（四指标全 null，`dataQuality='missing'`） |

### 2.3 新增住户画像（P021–P025，登记为静态断言）

姓名脱敏沿用 `/^[一-龥]XX$/`，姓氏取未占用常见姓（何/曹/严/金/谢）；年龄 71–90；性别 3 女 2 男；护理等级一级×2、二级×2、三级×1；入住日期分布于 2023–2026；设备号 `DEV-DEMO-021~025`、SIM `SIM-DEMO-021~025`。具体值在任务包 A 冻结为 registry 静态断言（实施时写入 `server/sim/profiles.mjs`，测试逐字段断言）。

## 三、仿真引擎（`server/sim/`，新增）

### 3.1 确定性与种子

- 种子默认 `AQ-DEMO-2026`，可经 `DASH_DEMO_SEED` 环境变量覆盖；引擎全部输出是 `(seed, patientId, 时刻)` 的纯函数，同参必同值。
- 噪声流：`fnv1a(seed|patientId|slot)` → `mulberry32`；日级参数（当日睡眠窗相位、事件日历）以 `(seed, patientId, Asia/Shanghai 自然日)` 派生。
- 不同日期、不同住户天然不同（用户要求的随机性）；同日可复现（演示/审计可重放）；换种子即换一套演示日。

### 3.2 采样网格与一致性

- 采样周期固定 30 分钟（与已冻结 6h/24h/72h=12/48/144 点口径一致）；每住户有确定性相位偏移 ∈[0,30) 分钟。
- **当前观察 = 最新一个网格采样点**（值与时间逐字段一致）；最新点年龄 <30 分钟 → `isExpired=false` 恒成立（引擎住户不停用）。
- 历史端点按范围过滤网格点，时间倒序，全部 ≤ generatedAt，无未来时间戳。

### 3.3 昼夜节律与值域（normative 参数表）

时区 Asia/Shanghai（+08:00 固定偏移，沿用 T1 口径）。每住户档案含基线、振幅、睡眠窗（约 21:30±60min 至 05:30±60min，部分午后小睡 13:00–14:30）。

| 指标 | 白天基线 | 夜间 | 晨间回升 | 噪声 | 引擎住户钳制 | 事件区间 |
| --- | --- | --- | --- | --- | --- | --- |
| 心率 bpm | 62–88（画像） | −6~−12 | +5~+12（06:00–08:30） | ±1~3 | 50–130 | 高 105–135 / 低 42–55 |
| 体温 °C | 36.3–36.8（午后 +0.1~0.3） | −0.1~0.2 | — | ±0.1 | 35.8–37.4 | 37.6–38.6 |

**血压（v1.2）与血氧（v1.3）起不再生成**（用户裁定：均属我方不提供的 IoT 采集设备指标——血压计/血氧仪，演示含其数值会误导；客户自备属未来真实接入，前端阈值规则与图表解析能力保留，演示恒空态）：引擎与夹具的 `bloodPressure`/`bloodOxygen` 恒 `null`。P001 按其档案硬钳制（§2.2），任何时刻不越异常阈值。体温一位小数；心率整数。异常视觉判定沿用前端 NA-03 既有阈值（HR<60 或 >100、体温<36.0 或 >37.5；血压/血氧阈值规则保留于前端能力，演示恒 null 不触发），引擎不另设判定。

### 3.4 事件日历与告警

- 事件仅作用于引擎常规画像住户（16 名，P001 永不）。类型 ∈ {心率偏高、心率偏低、体温偏高}（v1.3 起删「血氧偏低」），时长 60–180 分钟、网格对齐。
- 每住户每日至多 1 个事件，全院每日事件实例数 ∈[1,6]；**任意时刻并发活动事件 ≤2**（保证无告警在住床位恒 ≥10，DASH-NURSE-001 下限不回退）。
- 告警点亮条件：事件进行中且已产生 ≥2 个连续异常采样点；事件结束后清除。床位 `hasAlert/alertCount` 与观察 `hasAlert/alertMessage` 由同一状态推导。
- alertMessage 文案沿用既有格式：`心率偏高 (NNN bpm)`、`心率偏低 (NNN bpm)`、`体温偏高 (NN.N°C)`（v1.3 起删 `血氧偏低 (NN%)`）。
- 事件计划器必须以可导入纯函数导出（供测试与审计枚举某日期窗口的事件表）。

### 3.5 服务端接入（`server/routes/nurse-api.mjs`）

- 以住户 registry 判定来源：夹具 → 静态 JSON（行为与现状逐字段一致）；引擎 → 按 `now` 实时求值。既有路由、参数校验、错误协议、`space=real` 503、`scenario=error` 503、404 语义零变化。
- 引擎住户响应字段集合与既有观察契约一致（bound/deviceId/deviceSIM/heartRate/bloodOxygen/temperature/bloodPressure/dataQuality/deviceStatus/observationTime/isExpired/isDemo/hasAlert?/alertMessage?/minutesAgo）；其中 `bloodPressure`（v1.2）/`bloodOxygen`（v1.3）起演示恒 `null`（字段保留，契约向后兼容）。
- 床位列表：静态身份字段来自 `demo-beds.json`（扩至 40 床），引擎住户的 hasObservation/hasAlert/alertCount/deviceStatus 在请求时计算；夹具床位沿用文件静态旗标。
- 数据文件缩编：`demo-observations.json`、`demo-observation-history.json` 仅保留夹具条目（引擎条目移除）；`demo-patients.json` 新增 5 条；`demo-beds.json` 扩至 40 条。`_meta` 注记同步更新为「夹具专用，引擎住户由 server/sim 实时求值」。

## 四、共同 MySQL 演示空间（切片 B）

### 4.1 运行时事实与隔离边界（2026-10-15 实测，L1 物理分区）

- 演示数据仅写入独立 schema **`api_health_track_demo`**（同服务器 aqkj @1.94.51.126:3306，MySQL 5.7.44-log，`read_only=0`）；真实库 `api_health_track` 任何表零写入。演示库由用户预建：**43 张表为真实 schema 的空结构克隆（零数据行、alembic_version 空）**，与 [DASH-BACKEND-RECON-001](../reference/handoffs/DASH-BACKEND-RECON-001/20261013-120000/recon-report.md) 的 45 对象（43 表＋2 视图）对账一致。
- 访问拓扑：执行机经 SSH 隧道（本地 3307 → 远端 127.0.0.1:3306，隧道窗口由人工开启保持）连接；账号 `demo_writer` 仅授权 `api_health_track_demo`.*（SELECT/INSERT/UPDATE/DELETE/CREATE/DROP/INDEX/ALTER），**实测无权读真实库**（ER_TABLEACCESS_DENIED）——真实库对演示写入路径不可达，隔离由账号作用域＋独立 schema 双重保证。运行时事实与关键 DDL 附录见 [demo-cloud-runtime-2026-10-15.md](../reference/demo-cloud-runtime-2026-10-15.md)。
- 凭据（SSH/MySQL）只经环境变量注入（`DASH_DB_HOST/DASH_DB_PORT/DASH_DB_USER/DASH_DB_PASSWORD`），零写入仓库、报告、证据与日志（日志脱敏）；缺失即阻塞，不虚构。
- 行内标识：SIM- 前缀（`SIM-NH-001`、`SIM-DEMO-*`、`SIM-P0xx`、`SIM-STAFF-0x`）＋数值锚定用保留段（`nursing_home_id=900001`）。写入仅落独立 schema，与真实数据物理不可能同表混行；保留段为演示行内自洽与可 grep 而设。

### 4.2 表集、锚定与分层（依实测 DDL）

- **真实形表 7 张**（结构已预置，写入器只核验不建表）：`beds`、`users`、`devices`、`health_monitor_device_map`、`health_monitor_data`、`health_data`、`alarm_logs`。结构核验以演示库内 `SHOW CREATE TABLE` 快照为准（与 §4.1 附录一致；列缺失/类型不符即 probe 阻塞，不静默适配）。
- **演示专属表 2 张**（写入器 `CREATE TABLE` 新建，前缀 `sim_` 可 grep）：`sim_vitals`（device_id、sample_time、temperature、data_quality——v1.2 起不含血压列、v1.3 起不含血氧列：血压/血氧均无设备来源，仅体温与质量标注随演示行留存）与 `sim_institution`（演示机构档案：SIM 标识、名称、床位规模、生成参数）。体温已可落真实形表 `health_data`（实测有 `temperature` 列）。
- 机构锚定（实测列型）：`users.nursing_home_id` 为 int → `900001`；`nursing_home_name` → `示例养老机构（演示）`。
- 人员构成：24 名住户（users 行，role='INDIVIDUAL'，account=`SIM-P0xx`）＋3 名演示工作人员（role='ADMIN'，account=`SIM-STAFF-01~03`，作 `alarm_logs.handled_by_user_id` 处置人）。
- 值域分层（依实测）：`beds.status` 语义为**在床/离床**（设备域在床检测，非入住状态）；`beds.user_id`→`users.id`、`beds.device_id`→`devices.device_id` 有外键，写入顺序 devices→users→beds→map→monitor_data/health_data→alarm_logs，删除反序。**40/24/12/4 入住四数与运营口径仍由 dash 本地承载**（大厅已验收钉死）；云库演示行只覆盖设备域事实（24 张绑定床；空床/预留不落设备域表——该 schema 的 beds 行 `user_name` 非空）。
- 告警落表：`alarm_logs`（device_id、alert_type、alert_value、person_id、trigger_time、handle_time、status）——已处置事件 `status='handled'` 且 handle_time 晚于 trigger_time；活动事件 `status='triggered'`、handle_time 为 NULL。`health_warning_data`/`abnormal_records`/`fall_alarm_records` 属其他告警域，本切片不写（后续富化候选）。

### 4.3 写入、幂等与清理

- 默认窗口：执行时刻起回溯 72 小时（`--days N`，1≤N≤7；覆盖 24h/48h/72h 全部回看档）。演示库已预建，写入器**不执行任何建库语句**。
- 同窗口重跑 = 事务内按外键反序 delete + 正序 insert 替换，不产生重复行；窗口外行不受影响（delete 条件带 SIM 标识/窗口边界，语句文本可核验）。
- 模式：`--introspect`（只读核验演示库结构快照）→ `--dry-run`（生成 SQL 文件，不连库）→ `--apply`（需隧道开启与环境凭据，事务写入）。首次真实写入前必须已有 introspect 快照与 dry-run 产物供核对。
- `--purge` 清空演示行并 DROP 两张 `sim_` 表（不 DROP 预建的真实形表结构；演示库整体由用户在演示后删除）。所有生成语句 schema 限定 `` `api_health_track_demo`. ``。
- 数据对账不变量：云库窗口内行 = 引擎同参输出逐行等值（serializer 在写入前自校验，不一致即阻塞）。

## 五、验收编号映射

| 切片 | 验收编号 | 冻结位置 |
| --- | --- | --- |
| A 本地仿真与演示真实化 | DASH-DEMO-SIM-001~006 | [DASH-DEMO-SIM-001.md](../engineering/task-packages/DASH-DEMO-SIM-001.md) |
| B 共同库演示空间写入 | DASH-DEMO-CLOUD-001~006 | [DASH-DEMO-CLOUD-001.md](../engineering/task-packages/DASH-DEMO-CLOUD-001.md) |

## 六、关联不变量

- 回归红线：既有全部测试套件（nurse-station/nurse-history/nurse-trend/nurse-bp-trend/hall-*）零回退；`npm test`/`lint`/`build`/`node scripts/progress.mjs --no-open` 退出码 0。
- 隔离红线：演示响应恒 `space='demo'`、`isDemo=true`；`space=real` 恒 503 `REAL_SOURCE_NOT_CONNECTED`；真实源失败不注入演示值。
- 命名红线：演示数据不含真实机构名、真实客户、真实设备标识（OBS-01 议题不在本切片扩大）。
