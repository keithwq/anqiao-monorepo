# DASH-SAAS-MAP-001：saas 入住只读投影映射

版本：DASH-SAAS-MAP-2026-10-14-v1.0。日期：2026-10-14。任务类型：只读契约映射（不是业务实现，不是真实联调，不是生产签收）。执行者：用户派发时选择的执行会话（不固定品牌/型号；报告/回执注明实际执行模型，中途不换、不可用即报告阻塞）。

本包是当前唯一可派发的 saas 接口任务包。它把 saas 商业版已装配的入住只读 HTTP，映射到 dash 已冻结的 OPS-01 / OPS-04。映射结论只作为后续真实适配器 SPEC 的输入，不关闭 OPEN-02/03/04，不授权改 dash 或 saas 运行代码。

## 任务目标

在本地内存库上独立调用 saas 已有只读接口，证明或否定下列映射，并写出带反例的映射记录：

| dash 冻结字段 | saas 只读来源 | 本包必须核对的点 |
| --- | --- | --- |
| `beds.totalBeds` | `GET /api/v1/admission/room-state` 的 `totalBeds` | 分母是否已排除 `availability = 'disabled'` |
| `beds.occupied` | 同响应 `occupied` | 是否等于未结束 `bed_assignments`（`end_at IS NULL`）的床位数 |
| `beds.reserved` | 同响应 `reserved` | 是否仅统计无当前入住且 `availability = 'reserved'` |
| `beds.vacant` | 同响应 `vacant` | 是否为分母内其余非 reserved 床位 |
| `occupancyRate` | dash 自己计算 `occupied / totalBeds` | saas 的 `occupancyRate` 只作对照，dash 不直接采用其展示格式 |
| 守恒 | 上述四数 | `occupied + vacant + reserved === totalBeds` |

已知口径（执行者复核，不得改写成另一套业务规则）：

- saas `handleGetRoomStateSummary` 用单条 SQL 聚合：`disabled` 床位不进 `COUNT(b.bed_id)`，因此不进分母。这与 dash 指标字典「维护/停用床移出 totalBeds」同向，不是缺陷。
- 零床位时 saas `occupancyRate` 为 `null`，dash 展示为 `"—"`。执行者只记录，不在本包实现格式化。
- 小样本保护（`0 < occupied < 5`）是 dash 大厅展示规则，saas 房态接口不实现它。映射记录必须写明：真实接入后保护仍在 dash 投影层，不要求 saas 改聚合。

## 明确不做

- 不连接 `1.94.51.126`、不读生产 MySQL、不使用生产凭据、不启动对外服务。
- 不把 saas 响应接到 `server/hall-api.mjs`，不改 dash 前端，不把 `space=real` 从 `REAL_SOURCE_NOT_CONNECTED` 改成真实数字。
- 不实现或探测 vitals、device-integration、care、alert。域覆盖清单将这些域标为未覆盖；目录里的 `.gitkeep` 不是接口。
- 不关闭 OPEN-01/02/03/04，不修改 SPEC、ADR、progress.json 或签收状态。
- 不把本包通过写成真实联调。模拟 sqlite 与本地 HTTP 不能替代共同 MySQL 对账。

## 冻结输入

派发时内容哈希见同级 [DASH-SAAS-MAP-001.inputs.json](DASH-SAAS-MAP-001.inputs.json)。saas 工作树相对 `bb22b6b` 有未提交改动，因此以文件 SHA-256 为准，不以提交号代替内容。

必读：

- dash：[hall-operations-overview.md](../../spec/hall-operations-overview.md) v1.0、[operations-metrics-dictionary.md](../../spec/operations-metrics-dictionary.md) v1.0 §一与 OPS-04、[institution-boards.md](../../spec/institution-boards.md) 大厅投影约束、[error-protocol.md](../../spec/error-protocol.md)、[data-isolation-model.md](../../spec/data-isolation-model.md)、[backend-integration-contract.md](../../spec/backend-integration-contract.md)（draft，只作对照，不升版）
- saas：`server/app.js` 的 `/api/v1/admission` 与 `/api/v1/admissions` 装配、`admission-http-routes.js` 的 `GET /room-state`、`GET /beds`、`GET /admissions`、`room-state-service.js` 的摘要 SQL、`docs/reference/domain-coverage.md`、`docs/adr/0054-v3-http-session-and-change-contract.md`

## 允许编辑范围

**只允许新建** `docs/reference/handoffs/DASH-SAAS-MAP-001/<run-id>/` 及其子文件。

禁止修改：

- `D:\Project\中科安樵\dash` 除上述新目录外的任何文件（含 SPEC、任务包、追踪）
- `D:\Project\中科安樵\saas` 的任何已有文件；不得提交、不得改 schema、不得改路由
- 其他兄弟仓库

本地 saas 进程只允许 `127.0.0.1` 临时端口、内存库或执行者自建且随进程退出删除的临时 sqlite。结束时关闭进程。

## 执行要求

1. 读 dash 与 saas 适用 AGENTS.md。用 SHA-256 核对 inputs.json。声明实际执行模型、假设、只读范围。saas 冻结文件哈希不一致则停止并报告阻塞，不改文件对齐。
2. 用 saas 自己的测试启动方式拉起本地应用（`createApplication` 内存库，或仓库内已有的等价测试夹具）。不新造业务规则。若现有测试没有「禁用床 + 在住 + 预约保留 + 空床」夹具，只在证据目录记录探针脚本，不把探针写回 saas。
3. 至少做四组只读探针，保存原始 HTTP 状态、响应体与退出码：
   - A 正常：occupied / vacant / reserved 均大于 0，且无 disabled。断言四数守恒，入住率等于 occupied/totalBeds。
   - B 禁用床：1 张 `disabled` 不进入 totalBeds、occupied、vacant、reserved。
   - C 零床位：totalBeds = 0，occupancyRate = null，四数仍守恒。
   - D 未授权 / 无会话：不带 `anqiao_session` 调用 `GET /api/v1/admission/room-state`，得到拒绝且响应体无床位计数。同时记录错误信封与 dash `error-protocol.md` 的差异，不在本包统一错误码。
4. 对照 `GET /api/v1/admission/beds?facilityId=`：逐床 availability 计数必须与 room-state 四数一致。`GET /api/v1/admissions?facilityId=` 只用于核对「在住记录数是否等于 occupied」；若不等，记录原因（例如未分床入住），不得自行改口径。
5. 投影检查：room-state 响应若含个人姓名、床位级长者标识、体征、财务或设备序列，映射记录标为「不可直接作大厅投影」，并指出 dash 只可采用四数与机构级入住率。beds 明细接口默认不可作大厅响应。
6. 隔离缺口：在映射记录单列「saas 当前无 isDemo / space 字段，租户隔离不等于真实/演示空间隔离」。这是 OPEN-04 仍开放的证据，不是本包要修的缺陷。
7. 命令、时间戳、结论行写入日志。0 命中也要写「0 命中」结论，不留空文件。

## 必交产物

`docs/reference/handoffs/DASH-SAAS-MAP-001/<run-id>/`：

| 文件 | 内容 |
| --- | --- |
| report.md | 包版本、执行模型、哈希核对、四组探针结论、投影与隔离缺口、未验证项 |
| mapping.json | 字段级映射：dash 字段、saas 路径/字段、是否等价、证据文件、限制 |
| evidence/probes.log | 实际命令、时间戳、HTTP 状态与结论行 |
| evidence/A.json evidence/B.json evidence/C.json evidence/D.json | 四组原始响应（脱敏，无 Cookie/密钥） |
| inputs.json | 执行时复算的 SHA-256 |
| receipt.md | 写入范围、声明「映射已记录」，不得写 implemented / accepted |

## 完成条件

四组探针均有原始响应，mapping.json 覆盖 totalBeds / occupied / vacant / reserved / occupancyRate / 守恒 / 投影 / 空间隔离八行，且每行指向证据。无法启动本地 saas 时，把准备失败写入 report.md，相关行标 `probe_error`，不把未跑成的探针写成通过。

交回：报告绝对路径、八行映射结论、仍不能派发真实联调的原因。不派发适配器实现，不修改 OPEN 状态。

## 派发语句

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-SAAS-MAP-001.md。
先读 dash 与 saas 的适用 AGENTS.md，以 SHA-256 核对同级 DASH-SAAS-MAP-001.inputs.json。
只做 saas 入住只读投影映射：本地 127.0.0.1、内存库、四组探针。
只新建 dash/docs/reference/handoffs/DASH-SAAS-MAP-001/<run-id>/。
不改 dash 或 saas 已有文件，不连生产，不接真实源，不关闭 OPEN。
交回报告绝对路径、八行映射结论、probe_error。声明映射已记录，不声明 implemented。
执行模型由用户本轮指定；报告注明实际模型；不可用即阻塞，中途不换。
```
