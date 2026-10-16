# DASH-BACKEND-RECON-001 共同 MySQL 只读核查报告

- 任务包：DASH-BACKEND-RECON-001 v1.0
- 核查时间：2026-10-13（+08:00）
- 核查范围：`api_health_track` 的只读元数据、字段结构与非明细业务字典
- 连接事实：MySQL 5.7.44-log，服务主机标识 `aqkj`，端口 3306，`read_only=0`；本次会话使用只读账号，实际只执行 SHOW/SELECT/information_schema 查询。
- 可见数据库：`information_schema`、`api_health_track`；只读账号可见业务库共 45 张表。
- 凭据处理：未写入本报告、脚本、证据、SPEC 或提交记录。

## 结论摘要

1. `api_health_track` 是以设备、健康监测、告警和当前床位绑定为核心的数据源候选；不能仅凭库名或连接成功断言它就是 saas 与 dash 共同业务事实库。
2. 当前可见库未发现独立机构表、照护任务/履约表、入住/退住历史表、预约保留表、设备生命周期七状态字段、有效绑定起止时间字段或真实/演示空间字段。
3. `beds` 提供当前床位、机构 ID、对象 ID/名称、设备 ID、楼层/房间和在床状态；这不是历史绑定与入住履约契约。
4. `alarm_logs` 有部分告警处理状态与处理人/处理时间字段；不能直接等同 DASH-NURSE-001 所需的护理任务状态机。
5. `users` 提供 `role`、`nursing_home_id`、`project_id` 等基础字段，但未发现岗位/院区/对象范围授权表或会话/token 表。
6. 由于只读账号只能看到 `api_health_track`，无法确认服务器是否存在权限不可见的 saas 业务库；OPEN-02/03 不能据此关闭。

## 表域与映射候选

| SPEC 语义 | 当前候选 | 结果 | 关键缺口 |
|---|---|---|---|
| 机构/租户 | `fall_projects`、`users.nursing_home_id/name`、`beds.nursing_home_id` | 部分定位 | 无独立机构表；项目、护理院和租户关系未冻结；空间字段未找到 |
| 床位/入住 | `beds` | 部分定位 | 有当前 `user_id/device_id/status`，未找到入住/退住历史、预约保留、版本字段 |
| 照护任务/履约 | 未找到任务/护理/交班类表 | 未定位 | NA-004~010 不能按本库冻结；需 saas 公共业务契约或其他业务库 |
| 事件/告警 | `abnormal_records`、`alarm_logs`、`fall_alarm_records`、`health_warning_data` | 部分定位 | 告警状态存在，但处置事实、统一事件模型和跨源口径未确认 |
| 设备生命周期 | `devices`、`fall_devices`、`health_monitor_device_map`、各类状态数据表 | 部分定位 | 未发现 gifted/pending_install/installed_unverified/verified/sampling/suspended/decommissioned 对应字段 |
| 观察/采样 | `health_monitor_data`、`health_data`、`daily_sleep_stats`、`hardware_data` 等 | 已定位数据候选 | sampling 状态、质量阈值、统一采样窗口和来源校验字段未确认 |
| 设备-对象-床位绑定 | `beds.device_id/user_id`、`health_monitor_device_map` | 当前绑定部分定位 | 未发现 `validFrom/validUntil` 或历史绑定表，DASH-BIND-001 不能冻结 |
| 用户/角色/权限 | `users`、`clients`、`user_alarm_config` | 基础身份部分定位 | 仅见 ADMIN/INDIVIDUAL；岗位、院区、对象授权和会话/token 未定位 |

## 已核对的字段语义（脱敏）

- `beds`：`id`、`bed_name`、`nursing_home_id`、`user_id`、`user_name`、`device_id`、`floor_id`、`room_name`、`floor_name`、`status`、`created_at`。
- `users`：`username`、`hashed_password`、`account`、`account_type`、`role`、`nursing_home_id/name`、`project_id`、`created_at`。角色枚举观测为 `ADMIN`、`INDIVIDUAL`。
- `devices`：`device_id`、`account`、`created_at`。
- `health_monitor_device_map`：`hardware_sn`、`device_id`、`device_model`、`remark`、`created_at`。
- `health_monitor_data`：设备标识、产品/topic、心率、呼吸、HRV、睡眠分期、呼吸暂停、信号幅度、RSSI、运动状态、设备时间、接收时间及原始 payload 字段；原始 payload 未复制。
- `health_data` / `daily_sleep_stats`：睡眠、心率、呼吸、体温、在床与统计日期等汇总字段。
- `alarm_logs`：`status`、`handled_by_user_id`、`trigger_time`、`handle_time`；观测到 `handled/connected`，表注释还描述其他状态，但不能仅凭注释冻结完整状态机。
- `user_alarm_config`：心率、呼吸、体温、离床时长、跌倒等告警开关/阈值字段存在；样本值不复制到公共证据。

## 数据安全与限制

原始枚举查询触及了住户名称、地址、设备标识及内部 ID；这些值未复制到本报告或最终证据目录。临时原始输出仅作为本次会话的受控临时材料，不能作为公共交付证据。两张名为 `check` 与 `check users` 的视图在元数据枚举中报告引用无效表/列或 definer 权限问题，未进一步执行。

本报告是 OPEN-02/03 的事实输入，不是生产验收，不关闭真实接入、身份宿主、数据隔离或护士台业务契约。下一步必须确认：`api_health_track` 与 saas 业务服务的归属关系、是否存在其他不可见业务库、公共 API/身份宿主，以及照护任务/入住履约的权威来源。
