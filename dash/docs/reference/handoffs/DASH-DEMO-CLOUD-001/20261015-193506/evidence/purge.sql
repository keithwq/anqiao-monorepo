-- DASH-DEMO-CLOUD-004 --purge（dry-run 形式）
-- 仅清演示行（SIM 标识/900001 锚定）并 DROP 两张 sim_ 表；不 DROP 预建真实形表结构；不建库不删库。
DELETE FROM `api_health_track_demo`.`beds` WHERE `nursing_home_id` = 900001;
DELETE FROM `api_health_track_demo`.`users` WHERE (`account` LIKE 'SIM-P%' OR `account` LIKE 'SIM-STAFF-%');
DELETE FROM `api_health_track_demo`.`devices` WHERE `device_id` LIKE 'SIM-DEMO-%';
DELETE FROM `api_health_track_demo`.`health_monitor_device_map` WHERE `device_id` LIKE 'SIM-DEMO-%';
DELETE FROM `api_health_track_demo`.`health_monitor_data` WHERE `device_id` LIKE 'SIM-DEMO-%';
DELETE FROM `api_health_track_demo`.`health_data` WHERE `device_id` LIKE 'SIM-DEMO-%';
DELETE FROM `api_health_track_demo`.`alarm_logs` WHERE `device_id` LIKE 'SIM-DEMO-%';
DROP TABLE IF EXISTS `api_health_track_demo`.`sim_vitals`;
DROP TABLE IF EXISTS `api_health_track_demo`.`sim_institution`;
