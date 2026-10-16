# DASH-BACKEND-RECON-001：共同 MySQL 只读核查与契约映射

版本：v1.0。日期：2026-10-13。责任方：执行者为独立执行会话（用户可指定模型/工具）；架构方负责基于结果冻结 OPEN-02/03 契约。状态：ready-to-send（连接授权就绪后派发）。任务类型：真实接入前置核查（只读证据收集），不是业务实现，不是生产签收。

## 目标与边界

只读连接共同后台 MySQL（华为云 1.94.51.126:3306，业务库以 `SHOW DATABASES` 识别），枚举库表字段与口径，对照冻结 SPEC 收集 OPEN-02/03 关闭所需的映射事实，输出脱敏核查报告。真实联调、写操作、生产部署、设备/硬件连接均不在本包范围；本包结论只作为契约冻结输入，不冒充运行验收。

## 输入与必读

- 适用 AGENTS.md、产品基线（DASH-SOURCE-001）、[institution-boards.md](../spec/institution-boards.md)、[device-lifecycle.md](../spec/device-lifecycle.md)、[data-isolation-model.md](../spec/data-isolation-model.md)、[error-protocol.md](../spec/error-protocol.md)、[open-decisions.md](../engineering/open-decisions.md)（OPEN-02/03）。
- 连接信息：host/port 固定为 1.94.51.126:3306；user/password 由派发方以本次会话环境变量注入执行命令（`MYHOST/MYUSER/MYPWD`），**凭据不写入任何文件、报告、日志或提交**；执行后不清除环境变量的会话隔离由派发方负责。

## 只读纪律（强制）

1. 只执行 `SHOW` / `DESCRIBE` / `SELECT`（含 information_schema 查询）；**禁止** `INSERT/UPDATE/DELETE/REPLACE`、DDL、`GRANT`、`SET GLOBAL`、存储过程调用等任何写路径；连接字符集/超时可调，不改服务器配置。
2. 只收集元数据与数量级统计：表/列/类型/键/注释（information_schema 或 SHOW CREATE TABLE 的列定义）；业务数据内容（行明细、个人、台账）**一律不导出、不落盘**；计数仅限小表或带索引条件的聚合（如 `SELECT COUNT(*)` 仅对确认小的维度表，或列数量级用 `MAX(id)` 估），不做大表全表扫描。
3. 敏感信息处理：库名/表名/列名可记录；真实机构名、人名、设备序列号等可识别内容脱敏为类型与哈希前缀；输出证据不得含任何凭据、密钥或可识别个人数据。
4. 核查期间与核查后不修改生产任何对象；断连即结束。

## 核查步骤

1. 记录连接会话事实：MySQL 版本、hostname、read_only 状态、端口、执行时间；`SHOW DATABASES` 列出候选业务库（识别 saas 业务库）。
2. 对目标业务库：`information_schema.tables/columns` 枚举所有表与列（表注释、列注释、类型、nullable、默认值、键索引、字符集）；输出结构化清单。
3. 对照冻结 SPEC 语义收集映射候选，逐项标注「已定位 / 名称近似待确认 / 未找到」：
   - 机构与租户：机构标识、名称、多租户字段、空间（真实/演示）标识字段
   - 床位/入住：床位、房间/楼层、机构关系、入住/退住、预约保留、入住状态枚举
   - 照护任务/履约：任务表、类型、状态机字段（待分配/进行中/完成）、指派人员、时间戳
   - 事件/告警：事件表、类型、状态（待确认/已处置）、关联对象/床位、处置记录
   - 设备：设备表、deviceStatus 枚举与现有取值、机构-床位-对象绑定（validFrom/validUntil 字段是否存在）、状态迁移字段
   - 观察/采样：观测表、设备/时间/指标列、质量字段、采样周期相关列
   - 用户/角色/权限：用户表、岗位/角色、机构/院区/对象授权范围字段、会话/token 存储
4. 数量级：对上述维度表记录行数量级（COUNT 小表或 MAX(id)），不触碰业务明细。
5. 收束：输出脱敏 recon 报告与映射候选 JSON + 原始只读脚本与脱敏输出日志；列出未定位/口径不确定项（probe 缺口），不臆测字段含义。

## 必交产物（唯一可写目录 `docs/reference/handoffs/DASH-BACKEND-RECON-001/<run-id>/`）

| 文件 | 内容 |
| --- | --- |
| recon-report.md | 连接事实、库表枚举摘要、七类语义映射候选（含已定位/近似/未找到）、口径说明、限制、产物路径 |
| mapping-candidates.json | 结构化的表→语义映射候选（表、列、类型、注释、依据、置信度、缺口标注）；不含凭据与个人数据 |
| evidence/ | 实际只读脚本（.sql 或 python 脚本与调用命令）、脱敏输出日志、退出码、执行时间 |
| receipt.md | 执行会话标识、模型/工具、核对输入版本、写入范围、未验证项 |

## 完成条件与交回

七类语义映射候选齐全且证据落盘即完成；未定位项如实列为缺口。交回：目录绝对路径、库表数量与映射候选摘要、缺口清单。不修改生产、不关闭任何 OPEN 项（由架构方据本包结果冻结 OPEN-02/03 契约后另裁决）；不派发真实适配器实施。