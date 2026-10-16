# 演示云库运行时事实（2026-10-15 架构方实测）

用途：DASH-DEMO-CLOUD-001（共同 MySQL 演示空间写入）冻结输入的事实基座。探测方法：架构会话在系统临时目录（非仓库）以 Node `ssh2`＋`mysql2` 经 SSH 隧道内直连探测；**零凭据落盘**（凭据仅环境变量注入，脚本与证据不含凭据值），仓库无任何残留。本文件只含结构元数据与授权事实，不含任何数据行值。

## 一、拓扑与授权（实测）

| 项 | 事实 |
| --- | --- |
| 服务器 | aqkj @1.94.51.126:3306，MySQL 5.7.44-log，`read_only=0` |
| 访问路径 | SSH 隧道：本地 3307 → 远端 127.0.0.1:3306（隧道窗口人工开启保持） |
| 演示库 | `api_health_track_demo`，**用户 2026-10-15 预建** |
| 写入账号 | `demo_writer`：`GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, INDEX, ALTER ON api_health_track_demo.*`（＋ `*.*` 仅 USAGE） |
| 真实库可达性 | **不可达**：`api_health_track` 对该账号 0 可见表；`SHOW CREATE TABLE api_health_track.beds` → `ER_TABLEACCESS_DENIED_ERROR`（隔离由账号作用域保证） |
| 演示库状态 | 43 张表全部为**空结构克隆**（information_schema 近似行数全 0；`alembic_version` 0 行；beds/users/clients/devices/map/fall_elders/fall_homes/fall_projects 精确 COUNT=0） |
| 与核查报告对账 | 43 表清单与 [DASH-BACKEND-RECON-001](handoffs/DASH-BACKEND-RECON-001/20261013-120000/recon-report.md) 的 45 对象一致（45=43 表＋`check`/`check users` 两视图） |

## 二、43 表清单（全部空结构）

abnormal_records, alarm_logs, alembic_version, app_versions, beds, call_records, clients, daily_sleep_stats, device_shares, devices, emergency_contacts, fall_alarm_records, fall_device_properties, fall_device_raw_data, fall_devices, fall_elders, fall_home_contacts, fall_homes, fall_products, fall_projects, hardware_data, health_bed_info, health_data, health_device_status_data, health_monitor_data, health_monitor_device_map, health_sleep_report_data, health_warning_data, inventory_records, l6_command_log, l6_coord_point_data, l6_coord_report_data, l6_device_status_data, l6_gps_data, l6_power_data, l6_recording_data, l6_service_data, l7p_device_status_data, l7p_monitor_data, l7p_trace_data, l7p_warning_data, user_alarm_config, users

## 三、关键语义（写入器必须遵守）

1. **外键与写入顺序**：`beds.user_id`→`users.id`、`beds.device_id`→`devices.device_id`、`health_monitor_data.device_id`/`health_data.device_id`→`devices.device_id`、`user_alarm_config.user_id`→`users.id`。写入顺序：devices→users→beds→map→monitor_data/health_data→alarm_logs；删除反序。
2. **`beds.status` 语义为在床/离床**（设备域在床检测），不是入住状态；`beds.user_name` NOT NULL——空床/预留床不落该表。40/24/12/4 入住口径由 dash 本地承载。
3. **`users.role`**：varchar(20) DEFAULT 'INDIVIDUAL'（观测枚举 ADMIN/INDIVIDUAL）；住户用 INDIVIDUAL、演示工作人员用 ADMIN。`account` UNIQUE；`nursing_home_id` int → 演示锚定 900001。
4. **`alarm_logs`**：`status` 观测枚举 triggered/calling/connected/missed/finished/handled（华为云通话升级链路）；演示已处置事件用 handled（handle_time>trigger_time），活动事件用 triggered（handle_time NULL）；`person_id`＝users.id，`handled_by_user_id`＝演示工作人员。
5. **`health_monitor_data`**：雷达量（heart_rate/respiratory_rate/hrv/sleep_stage_raw/apnea_duration/signal_amplitude/people_flag_raw/rssi/moving_status），**无体温/血氧/血压列**；数值列 DEFAULT 0 非 NULL；`device_time_str` varchar、`received_at` datetime。
6. **`health_data`**：含 `temperature`/`heart_rate`/`breath_rate`/`is_in_bed`/`record_date` 及睡眠汇总列——体温落此表；血氧/血压真实 schema 无处可落 → `sim_vitals` 演示表承载。
7. 全部表 InnoDB/utf8mb4；MySQL 5.7.44（禁 8.0 专属语法）。

## 四、七张写入目标表权威 DDL（演示库内 SHOW CREATE TABLE 实测）

```sql
-- beds
CREATE TABLE `beds` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `bed_name` varchar(50) NOT NULL COMMENT '床位号 (如: 1号床)',
  `nursing_home_id` int(11) NOT NULL DEFAULT '1' COMMENT '所属护理院ID',
  `user_id` int(11) DEFAULT NULL COMMENT '关联用户ID',
  `user_name` varchar(50) NOT NULL COMMENT '老人姓名',
  `device_id` varchar(50) DEFAULT NULL COMMENT '健康守护仪设备号/健康监测仪设备号',
  `device_name` varchar(50) DEFAULT NULL COMMENT '跌倒设备号（SN）',
  `floor_id` int(11) NOT NULL COMMENT '楼层ID',
  `room_name` varchar(50) NOT NULL COMMENT '房间号 (如: 101)',
  `floor_name` varchar(50) NOT NULL COMMENT '楼层名称 (如: 1楼)',
  `status` varchar(20) NOT NULL COMMENT '在床/离床',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_floor_room_bed` (`floor_name`,`room_name`,`bed_name`),
  KEY `user_id` (`user_id`),
  KEY `device_id` (`device_id`),
  KEY `ix_beds_id` (`id`),
  CONSTRAINT `beds_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `beds_ibfk_2` FOREIGN KEY (`device_id`) REFERENCES `devices` (`device_id`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4;

-- users
CREATE TABLE `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(50) DEFAULT NULL,
  `hashed_password` varchar(255) DEFAULT NULL,
  `account` varchar(100) DEFAULT NULL,
  `account_type` varchar(100) DEFAULT NULL,
  `role` varchar(20) DEFAULT 'INDIVIDUAL' COMMENT '个人用户/机构管理员',
  `nursing_home_id` int(11) DEFAULT NULL COMMENT '所属护理院ID',
  `nursing_home_name` varchar(100) DEFAULT NULL COMMENT '所属护理院名称',
  `project_id` bigint(20) DEFAULT NULL COMMENT '关联的项目ID',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `account` (`account`),
  UNIQUE KEY `idx_users_account` (`account`),
  KEY `ix_users_id` (`id`),
  KEY `fk_user_project` (`project_id`)
) ENGINE=InnoDB AUTO_INCREMENT=166 DEFAULT CHARSET=utf8mb4;

-- devices
CREATE TABLE `devices` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `device_id` varchar(50) DEFAULT NULL COMMENT '设备ID',
  `account` varchar(100) DEFAULT NULL COMMENT '绑定账号',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `ix_devices_device_id` (`device_id`),
  KEY `ix_devices_id` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=319 DEFAULT CHARSET=utf8mb4;

-- health_monitor_device_map
CREATE TABLE `health_monitor_device_map` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `hardware_sn` varchar(64) NOT NULL COMMENT '硬件SN',
  `device_id` varchar(50) NOT NULL COMMENT '业务设备号',
  `device_model` varchar(50) DEFAULT NULL COMMENT '产品型号',
  `remark` varchar(200) DEFAULT NULL COMMENT '备注',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `ix_health_monitor_device_map_hardware_sn` (`hardware_sn`),
  UNIQUE KEY `ix_health_monitor_device_map_device_id` (`device_id`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4;

-- health_monitor_data（节选核心列；raw_payload/received_at 同实测）
CREATE TABLE `health_monitor_data` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键ID',
  `device_id` varchar(50) DEFAULT NULL COMMENT '设备ID (对应 items.id.value)',
  `product_key` varchar(50) DEFAULT NULL COMMENT '产品Key',
  `topic` varchar(255) DEFAULT NULL COMMENT 'MQTT Topic',
  `device_name` varchar(100) DEFAULT NULL COMMENT '设备名称 (对应 items.DeviceName.value)',
  `heart_rate` int(11) DEFAULT '0' COMMENT '心率 (bpm)',
  `respiratory_rate` int(11) DEFAULT '0' COMMENT '呼吸率 (bpm)',
  `hrv` int(11) DEFAULT '0' COMMENT 'HRV (心率变异性)',
  `sleep_stage_raw` int(11) DEFAULT '0' COMMENT '睡眠分期原始值 (D): 0-初始化, 1-清醒, 2-REM, 3-浅睡, 4-深睡',
  `apnea_duration` int(11) DEFAULT '0' COMMENT '呼吸暂停时长 (秒) (E)',
  `firmware_version` varchar(50) DEFAULT NULL COMMENT '固件版本 (Version)',
  `signal_amplitude` int(11) DEFAULT '0' COMMENT '信号幅度 (Amp_value) 0-10000+',
  `people_flag_raw` int(11) DEFAULT '0' COMMENT '人体存在标识原始值 (O)',
  `rssi` int(11) DEFAULT '-100' COMMENT '信号强度 (dBm)',
  `moving_status` int(11) DEFAULT '0' COMMENT '体动状态 (moving): 0-无, 1-小, 2-大',
  `device_time_str` varchar(50) DEFAULT NULL COMMENT '设备上报的时间字符串 (time_now)',
  `received_at` datetime DEFAULT CURRENT_TIMESTAMP COMMENT '服务器接收时间',
  `raw_payload` text COMMENT '原始JSON报文',
  PRIMARY KEY (`id`),
  KEY `idx_device_time` (`device_id`,`received_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='健康监护雷达数据表';

-- health_data（节选核心列）
CREATE TABLE `health_data` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `device_id` varchar(50) DEFAULT NULL COMMENT '设备ID',
  `bed_time` time DEFAULT NULL COMMENT '入睡时间',
  `wake_time` time DEFAULT NULL COMMENT '起床时间',
  `deep_sleep_minutes` int(11) DEFAULT '0' COMMENT '深睡眠分钟数',
  `light_sleep_minutes` int(11) DEFAULT '0' COMMENT '浅睡眠分钟数',
  `rem_sleep_minutes` int(11) DEFAULT '0' COMMENT 'REM睡眠分钟数',
  `sleep_efficiency` decimal(5,2) DEFAULT '0.00' COMMENT '睡眠效率(%)',
  `sleep_interruptions` int(11) DEFAULT '0' COMMENT '睡眠中断次数',
  `avg_temperature` decimal(3,1) DEFAULT '0.0' COMMENT '平均体温',
  `avg_heart_rate` int(11) DEFAULT '0' COMMENT '平均心率',
  `max_heart_rate` int(11) DEFAULT '0' COMMENT '最高心率',
  `min_heart_rate` int(11) DEFAULT '0' COMMENT '最低心率',
  `temperature` float DEFAULT NULL COMMENT '平均体温',
  `sleep_data` text COMMENT '睡眠详细JSON数据',
  `heart_rate` float DEFAULT NULL COMMENT '实时心率',
  `breath_rate` float DEFAULT NULL COMMENT '呼吸频率',
  `is_in_bed` tinyint(1) DEFAULT NULL COMMENT '是否在床上',
  `resting_hr` int(11) DEFAULT NULL COMMENT '静息心率 (用于周报趋势图)',
  `apnea_count` int(11) DEFAULT NULL COMMENT '呼吸暂停次数 (用于月报异常天数统计)',
  `sleep_score` int(11) DEFAULT NULL COMMENT '睡眠评分 (用于寻找最佳/最差睡眠日)',
  `record_date` datetime DEFAULT NULL COMMENT '数据对应的业务日期',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP COMMENT '数据创建时间',
  PRIMARY KEY (`id`),
  KEY `idx_device_record_date` (`device_id`,`record_date`),
  KEY `ix_health_data_record_date` (`record_date`),
  CONSTRAINT `health_data_ibfk_1` FOREIGN KEY (`device_id`) REFERENCES `devices` (`device_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- alarm_logs
CREATE TABLE `alarm_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT COMMENT '主键ID',
  `device_id` varchar(50) NOT NULL COMMENT '设备ID',
  `alert_type` varchar(20) NOT NULL COMMENT '报警类型',
  `alert_value` varchar(20) DEFAULT NULL COMMENT '异常状态',
  `session_id` varchar(100) DEFAULT NULL COMMENT '华为云通话ID',
  `handled_by_user_id` int(11) DEFAULT NULL COMMENT '处理人用户ID',
  `status` varchar(20) DEFAULT NULL COMMENT '状态: triggered, calling, connected, missed, finished, handled',
  `current_priority` int(11) DEFAULT '1' COMMENT '当前拨打到的联系人优先级',
  `person_id` int(11) DEFAULT NULL COMMENT '关联老人',
  `trigger_time` datetime NOT NULL COMMENT '触发时间',
  `handle_time` datetime DEFAULT NULL COMMENT '处理时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

（`health_monitor_data`/`health_data` 为核心列节选，AUTO_INCREMENT 位置值不具业务含义；写入器以 `--introspect` 实测快照为权威，不得以本文附录替代核验。）

## 五、限制与边界

- 本实测经 SSH 隧道内直连（ssh2 forwardOut）完成，未在执行机开启常驻 3307 端口；后续写入器按「人工隧道窗口＋127.0.0.1:3307」路径连接。
- `demo_writer` 无 `FILE`/`SUPER`/`GRANT` 等权限；建表范围仅 `api_health_track_demo`。
- 凭据零落盘已核：探测脚本、本文件、临时目录产物均不含凭据值；SSH/MySQL 凭据只存在于用户消息与本会话环境变量。
