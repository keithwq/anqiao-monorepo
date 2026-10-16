# DASH-SAAS-MAP-001 执行报告

包版本：DASH-SAAS-MAP-2026-10-14-v1.0。run-id：`20261014-231451`（开始执行时的本地时间）。日期：2026-10-14。

实际执行模型：grok-4.7。中途未换模型。本会话是映射执行，不是架构师，不是独立审计。

状态：映射已记录。不是 implemented，不是 accepted，不是真实联调。

## 假设与范围

- 只读对照 saas 已装配的 `GET /api/v1/admission/room-state`、`GET /api/v1/admission/beds`、`GET /api/v1/admissions` 与 dash OPS-01 / OPS-04。
- 本地进程使用 saas 自己的 `createApplication({ databasePath: ':memory:' })`，监听 `127.0.0.1` 临时端口。夹具通过已公开的模块方法建立，不新造业务规则，探针脚本只留在本证据目录。
- 合成租户 `SIM-map-001`、院区 `fac-map-001`、零床院区 `fac-map-empty`。姓名只出现在入住列表明细里，用于证明该明细不可作大厅投影。
- 不连接 `1.94.51.126`，不读生产 MySQL，不使用生产凭据，不改 dash 或 saas 已有文件，不关闭 OPEN-01/02/03/04。

## 哈希核对

13 个 frozenInputs 的 SHA-256 与 `docs/engineering/task-packages/DASH-SAAS-MAP-001.inputs.json` 全部一致。复算结果见同目录 `inputs.json`。无阻塞，未改文件去对齐。

## 环境

- Node v24.13.1，npm 11.13.0，与 saas `package.json` engines 一致。
- 成功探针：`http://127.0.0.1:58454`，`:memory:`。`app.stop()` 返回 ok=true。
- Node 在进程退出时打印 `ExperimentalWarning: SQLite is an experimental feature`，并在 Windows 上断言 `UV_HANDLE_CLOSING`（`src\win\async.c:76`），外壳退出码 `-1073740791`。该断言发生在四组响应写盘且 `stop ok=true` 之后，不改变 HTTP 证据。首跑同样如此。
- 命令：`node D:\Project\中科安樵\dash\docs\reference\handoffs\DASH-SAAS-MAP-001\20261014-231451\evidence\probe.mjs`，工作目录 `D:\Project\中科安樵\saas`。时间戳见 `evidence/probes.log`。

## 探针

床位夹具：`bed-occ` 经 `checkinElder` 在住，`bed-vac` 空床，`bed-res` 先建 pending 预约再 `reserveBed`，`bed-dis` 创建即为 `disabled`。零床院区只有楼层、没有床。

| 探针 | HTTP | 结果 |
| --- | --- | --- |
| A 正常 | room-state / beds / admissions 均为 200 | totalBeds=3，occupied=1，vacant=1，reserved=1，occupancyRate=0.3333333333333333。1+1+1=3。beds 四张：disabled/occupied/reserved/vacant 各 1。admissions active=1。 |
| B 禁用床 | 同上 200 | disabled 不进四数。对照：把该床改为 vacant 后 total=4、occupied=1、vacant=2、reserved=1；改回 disabled 后回到 3/1/1/1。 |
| C 零床位 | 200 | totalBeds=0，occupied=0，vacant=0，reserved=0，occupancyRate=null。0+0+0=0。beds 与 admissions 皆空数组。 |
| D 无会话 | 401 | `error.code=UNAUTHENTICATED`，正文无 totalBeds/occupied/vacant/reserved/occupancyRate。`cache-control: no-store`。 |

首跑 C 曾 403：零床院区不在会话 `facilityScope` 内，三个读接口都拒绝且无床位计数。该响应保留在 `evidence/first-run/C-out-of-scope-403.json`。它不是零床位语义，不能当作 C 通过；C 的通过证据是把该院区纳入授权后的第二次响应。

## 八行结论

| 行 | 结论 |
| --- | --- |
| totalBeds | 等价 |
| occupied | 等价 |
| vacant | 等价 |
| reserved | 等价 |
| occupancyRate | 不等价 |
| 守恒 | 等价 |
| 投影 | 不可作大厅投影 |
| 空间隔离 | 缺口 |

字段级限制见 `mapping.json`。每行指向 `evidence/`。

补充：

- dash 入住率必须自己用 `occupied/totalBeds` 计算。saas 比率是未格式化的浮点；零床位为 `null`，与 dash 内部 null 同向，展示「—」仍在 dash。
- `0 < occupied < 5` 的小样本保护是 dash 大厅展示规则。A 的 occupied=1，saas 仍返回比率。真实接入后保护仍在 dash 投影层，不要求 saas 改聚合。
- `GET /beds` 的非 disabled 计数与 room-state 四数一致。`GET /admissions` 的 active 数在本探针等于 occupied。公共 `checkinElder` 拒绝无床入住，本探针无法构造「未分床 active 入住」，不能把入住记录数写成永远等于 occupied。
- room-state 本体无姓名、证件、体征、财务、设备序列；但含 `floors[].floorId`。beds 含床号与长者/入住标识，admissions 含 `displayName` 与 `profileId`。大厅只可采用四数；入住率由 dash 计算。beds 与 admissions 默认不可作大厅响应。
- 响应无 `isDemo` / `space`。租户与院区授权不等于真实/演示空间隔离。OPEN-04 仍开放。

## 错误信封差异（只记录，不统一）

D 的 saas 正文是：

```json
{ "ok": false, "error": { "code": "UNAUTHENTICATED", "message": "会话无效或已过期", "retryable": false, "requestId": "<uuid>" } }
```

dash `error-protocol.md` 要求顶层 `{ kind, code, message, requestId, retryAfterSeconds }`，401 的 code 同为 `UNAUTHENTICATED`。差异：saas 用 `ok/error` 包裹，无 `kind`，多 `retryable`，无 `retryAfterSeconds`。HTTP 401 与「无床位计数」符合本包探针要求。本包不统一错误码。

## 未验证

- 未连接共同 MySQL，未与 `1.94.51.126` 或生产库对账。模拟 sqlite / 内存库不能替代真实联调。
- 未探测 vitals、device-integration、care、alert。`domain-coverage.md` 将这些域标为未覆盖；目录 `.gitkeep` 不是接口。
- 未改 `space=real`，dash 真实入口仍应保持 `REAL_SOURCE_NOT_CONNECTED`。
- 未构造未分床入住、并发转床、退住后 `end_at` 释放、以及非 vacant/occupied/reserved/disabled 的第四种床态。
- 未做独立审计。本报告不升级签收状态。
- `backend-integration-contract.md` 仍是 draft，且床位节仍写旧库假设（含 `maintenance`、`patientName`）。本包只作对照，不升版。

## 仍不能派发真实联调的原因

1. 数据源仍是进程内 `:memory:`，不是 saas 与 dash 共用的后台 MySQL。
2. 入住率格式和小样本保护还在 dash 投影层，saas 浮点不能直接上大厅。
3. room-state 整包含楼层标识；beds / admissions 含床号、档案标识和姓名，不能直接作大厅响应。
4. saas 无 `isDemo` / `space`。租户隔离没有证明真实/演示隔离，OPEN-04 未关。
5. 身份是 saas `anqiao_session`，错误信封与 dash 协议不同；大厅只读凭证方案仍在 OPEN-03。
6. vitals / device / care / alert 没有可对账的 HTTP 读取。
