# DASH-PREP-001：本地后台与公共接口映射

版本：v1.0。日期：2026-10-12。类型：实现前准备包。状态：ready-to-send；尚未确认接收或执行。执行者：Antigravity 中的 Gemini 3.8 Flash。

## 目标与固定边界

为 OPEN-02/03 提供可回查的本地源码事实，辅助 OPEN-01/04/05/07/08 后续定案。核查 saas 与旧 console 的服务、存储、授权、供数和业务命令归属，解释共同后台 MySQL 的设计要求与现有本地代码之间的差距。

假设：本轮只允许核查本地文件，实际生产后台、MySQL schema、设备安装与采样均未验证。两个界面固定为传统护士工作台与大厅；大厅每次运营/设备维度切换输入机构专用密码；真实/演示空间分别隔离。具体指标和动作仍为建议。本包冻结的是核查范围和产物要求，没有冻结业务草案。

输入基线：DASH-BASELINE-2026-10-12-v0.4、DASH-BOARDS-2026-10-12-v0.3、DASH-SWITCH-2026-10-12-v0.2、ADR-0001/0002、交接协议及未决事项 v0.4。精确文件哈希见同目录 `DASH-PREP-001.inputs.json`。相关需求为 DASH-SOURCE-001、DASH-DATA-001、DASH-BOARD-001、DASH-GOV-001；业务验收草案不因本包就绪升级状态。

## 文件所有权

读取工作区：`D:/Project/中科安樵/dash`。外部只读参考：`D:/Project/中科安樵/saas`、`D:/Project/中科安樵/anqiao-console`。首先读取适用上级及各参考目录的 AGENTS.md；存在冲突时交回架构方。

唯一可写范围：新建 `D:/Project/中科安樵/dash/docs/reference/handoffs/DASH-PREP-001/<run-id>/`，在该目录输出报告、映射与脱敏证据。run-id 使用本次执行时间标识；目录已存在时改用新的唯一标识，保留原报告。

你不是唯一工作者：保留所有既有修改，遇到同步编辑时记录并重新核对涉及证据。SPEC、ADR、AGENTS.md、进度 JSON、进度生成工具和所有业务代码由各自负责人维护，本包不给修改权。旧项目只读。

本轮不读取凭据文件、环境密钥、数据库文件、真实设备台账或个人记录；不访问生产/数据库/设备/硬件云，不启动服务、不安装依赖、不提交或部署。不将旧样本迁入 dash。输出表名、字段和源码关系时不带样本值、设备标识或个人内容。

## 执行步骤与完成条件

1. 核对输入清单中的每个文件 SHA-256，记录执行模型、时间、仓库根、工作树状态和假设。任一输入变动时停止依赖它的核查并回报差异；不得按旧版本继续得出结论。
2. 以 [本地证据](../../reference/local-evidence.md) 为索引重新定位源码，不能直接复用旧哈希作为当前证据。定位 saas 的服务入口、存储适配及领域公共调用边界；定位 console 的路由挂载、DB 模式选择、身份中间件与业务命令入口。每条结论都给路径、行号和读取时哈希。
3. 为机构/租户、床位/入住、护理任务/履约、事件/处置、设备观察/绑定分别整理“已有声明 → 路由/公共入口 → 授权 → 应用层 → 存储”的链路。每族给出已定位链路，或标明缺失及已搜索范围；目录/函数名不是可用能力证明。实际 HTTP 路径必须追踪挂载前缀，找不到则写 null。
4. 单列 MySQL/SQLite 选择条件、schema/迁移定义、数据源分流和模拟回退路径。只记录源码行为与配置变量名，不读取变量值。对护士台动作、大厅身份/投影、专用密码和撤权机制分别标明“源码已定位/仅文档声明/未找到/运行未验证”。不能把旧角色直接认定为新大厅的授权宿主。
5. 生成报告与机器可读映射；列出待用户或实际后台负责人提供的无密钥材料，以及建议的最小后续实现切片所需契约输入。建议不会自动获准实施。结束前复查工作树和冻结输入，记录外部并行变化，交回所有产物绝对路径。

## 实际可用命令与检查边界

以下为 PowerShell 下的只读命令，从 dash 目录执行。源码内容可能包含历史样本；优先定位文件，再只读必要结构，报告按上述规则脱敏。

```powershell
git rev-parse --show-toplevel
git status --short -- . ../saas ../anqiao-console
Get-Content -LiteralPath 'docs/engineering/task-packages/DASH-PREP-001.inputs.json'
rg --files ../saas/docs ../saas/server ../anqiao-console/docs ../anqiao-console/server -g '!node_modules' -g '!.env*' -g '!*.db' -g '!*.sqlite*'
rg -l 'mysql|sqlite|DB_MODE|router|authenticate|authorize|sim-telemetry' ../saas/server ../anqiao-console/server -g '!node_modules' -g '!.env*' -g '!*.db' -g '!*.sqlite*'
```

目录不存在时记录 missing，再从其项目根的文件清单定位；不把路径缺失记为业务失败。用 `Get-FileHash -Algorithm SHA256 -LiteralPath <已定位文件>` 记录哈希；用 `rg -n` 对单个已定位文件核对行号，避免输出凭据或样本值。本轮不运行业务门禁；dash 仅有文档 progress 脚本，它不证明后台或业务通过。

## 必交产物

在唯一可写目录提供：

| 文件 | 内容与完成条件 |
| --- | --- |
| report.md | 基线核对、六类业务链路、身份/存储/来源差距、证据限制、OPEN 对应缺口、建议下一切片及所需输入 |
| mapping.json | 每条映射含 domain、repository、publicEntry（未知为 null）、authPath、applicationPath、storagePath、sourceMode、evidenceIds、verification；未找到的信息明确为空值，不伪造路径 |
| evidence.json | evidenceId、相对该参考仓库的 path、起止行号、SHA-256、脱敏结构说明、观察时间；记录已搜索范围、命令与退出码，排除密钥和真实样本 |
| receipt.md | 包版本、实际模型、输入匹配结果、开始/结束时间、开始/结束工作树摘要、允许范围内文件清单、外部同步变动、准备错误与停止项 |

verification 使用 `source-located`、`document-only`、`not-found` 或 `preparation-error`，运行状态统一记 `runtime-unverified`。JSON 可解析且每个 evidenceIds 引用都存在；report 中每个具体代码结论都有证据引用。以上检查是报告完整性核对，不是独立架构审计或业务验收。

## 停止与交回

- 模型不符、冻结输入变动、文件权限/规则冲突、需写范围外文件时：停止相应任务并说明事实。
- 需要凭据、运行环境、真实 schema 或业务裁定时：记录缺口；继续其他独立的本地核查，不自行补规则。
- 发现明显越权、混源或实现缺陷时：提供源码证据和影响范围，不在本包修复、不自签收。
- 完成所有可核查内容后交回产物和缺口，不自行启动后续实现或审计包。

架构方负责接收和冻结后续 SPEC；实现测试仍按冻结 SPEC → 失败公共接口测试 → 最小实现 → 转绿 → 重构。真实 MySQL 对账与独立审计另有任务与授权，不能以本报告替代。
