# DASH-HALL-ADMISSION-001 实施报告

- **run-id**：20261014-233015（开始执行时的本地时间）
- **包版本**：DASH-HALL-ADMISSION-2026-10-14-v1.0（本包即冻结契约，验收编号 DASH-HALL-ADMISSION-001~003）
- **执行模型**：grok-4.7（本会话执行，中途未更换、未遇不可用）
- **环境**：Windows，Node v24.13.1，npm 11.13.0
- **状态**：**implemented**。不是 accepted，不是 independently-accepted，不是 production-ready，不是真实联调。

本会话是实施执行，不是架构师，不是独立审计。

## 1. 哈希核对

以 PowerShell `Get-FileHash -Algorithm SHA256` 实测，与同级 `DASH-HALL-ADMISSION-001.inputs.json` 逐项比对：

- 冻结输入 9 项：**9/9 一致**
- 基线工作树 4 项：**4/4 一致**
- 合计 **13/13 一致**，无哈希漂移，未改文件去对齐。明细见本目录 [inputs.json](inputs.json)。

## 2. 假设

1. `projectSaasRoomState` 只接受 saas room-state 成功正文：顶层 `ok === true` 且 `data` 为对象。四数只从 `data.totalBeds / occupied / vacant / reserved` 读取。
2. 成功快照固定为已有 `hall-ops/1` 形状：`space='demo'`，`institutionLabel='示例养老机构'`，`snapshotId=SIM-INSTITUTION-001-<now>`，有效期 5 分钟。这与现有演示快照的机构标识一致，但床位数来自输入四数，不沿用演示 40/24/12/4。
3. `data.occupancyRate` 与 `data.floors` 可以出现在成功正文中，但不会写入快照。快照不含 `occupancyRate`。
4. 正文任意层级出现 `isDemo` 或 `space` 即失败。saas 错误信封 `{ ok: false, error: {...} }`、dash `kind: 'error' | 'not-connected'`、beds 明细数组都失败，且失败结果只有 `{ ok: false }`，没有床位快照。
5. 缺字段、负数、非安全整数、`occupied + vacant + reserved !== totalBeds` 失败。不把缺失补成 0。
6. 小样本与零床位空态仍由现有 `createHallOverviewController` 判断。本包不改 controller 函数体。
7. 投影函数不发 HTTP，不读环境变量，不连接 `1.94.51.126` 或 MySQL。

## 3. 编辑清单

允许范围内：

| 文件 | 内容 |
| --- | --- |
| `src/features/hall-overview/project-saas-room-state.ts` | 新增纯函数 |
| `src/features/hall-overview/index.ts` | 只增加 `projectSaasRoomState` 及其两个类型的再导出；既有函数体未改 |
| `tests/hall-admission-projection.test.ts` | 新增三条验收的公共接口测试 |

允许范围外改动：**0**。`server/hall-api.mjs`、既有测试、Vue、SPEC、ADR、task-packages、`progress.json`、saas 均未改。

实现后 SHA-256：

```
ECD28152BBBA29A104A5575BD19D75BF1C85A4C6F2ACCFA0B7931C3C6744FC74  src/features/hall-overview/project-saas-room-state.ts
C70CB1CFB6227243C95B6B305FF4F11D6215FC7DC9489DB53A51CFD40B211F05  src/features/hall-overview/index.ts
9BB22C71AC2BEC48F4C52C1793B01965811C8BE9E47A20846263325694E4703C  tests/hall-admission-projection.test.ts
FA545594C28595115792C007CA6211B3C155B3F8F11438BD7D1EA2C241782DE8  server/hall-api.mjs
D26D99BA78AB9BCD171A5E50B77193450C3342E81A1A42512B0D11E7968E42F6  tests/hall-overview.test.ts
D1EC2752D6CBF2B33FEC433980C7DE9461B104F8A8BBEBE47440E31E7E5FEB3B  tests/hall-api-feed.test.ts
```

`server/hall-api.mjs`、`tests/hall-overview.test.ts`、`tests/hall-api-feed.test.ts` 与派发基线哈希相同。`index.ts` 相对基线 `7F2F0506…EB851` 的差异仅为再导出。

## 4. 测试先行

1. 先写失败测试并运行 `npm test`：**7 failed / 104 passed（111），退出码 1**（`evidence/test-initial-failure.log`，2026-10-14 23:37:21.966 +08:00 至 23:37:23.523 +08:00）。失败面是新投影 7 例，原因均为 `projectSaasRoomState is not a function`。既有 104 例在实现前通过。
2. 最小实现后 `npm test`：**111 passed / 111，退出码 0**。

## 5. 三项验收

### DASH-HALL-ADMISSION-001 — 通过

测试名：`keeps the four numbers and drops floors, bed identity, and occupancyRate`（1 例通过）。

`data.totalBeds=3, occupied=1, vacant=1, reserved=1` 且正文带 `floors` 时，投影为 `hall-ops/1`：四数同值，`1+1+1===3`，`space='demo'`，`institutionLabel='示例养老机构'`。快照键集不含 `occupancyRate`、`floors`、床号、`profileId`、`displayName`。

### DASH-HALL-ADMISSION-002 — 通过

测试名：

- `projects 4/1/2/1 and the existing controller marks occupied=1 as small-sample`（通过）
- `projects 0/0/0/0 and the existing controller marks totalBeds=0 as empty`（通过）

4/1/2/1 与 0/0/0/0 分别保留。投影交给现有 `createHallOverviewController` 后：occupied=1 为 `ready`，`occupancyRate=null`，`isProtected=true`，`protectionReason='small-sample'`，不展示 saas 的 0.25；totalBeds=0 为 `empty`，`occupancyRate=null`。controller 函数体未改。

### DASH-HALL-ADMISSION-003 — 通过

测试名：

- `rejects a missing field, negatives, non-integers, and a broken conservation`（通过）
- `rejects a success-shaped body that carries isDemo or space`（通过）
- `rejects the saas error envelope and a beds detail payload`（通过）
- `does not replace the demo 40/24/12/4 snapshot or the real not-connected result`（通过）

失败结果均为 `{ ok: false }`，无床位快照。既有演示 provider 仍返回 40/24/12/4；真实 provider 仍返回 `{ kind: 'not-connected' }`。`REAL_SOURCE_NOT_CONNECTED` 信封不被投影成快照。

新测试合计 **7 passed**。全量 **111 passed**。

## 6. 四项门禁

| 命令 | 日志 | 时间（+08:00） | 退出码 |
| --- | --- | --- | --- |
| `npm test` | `evidence/test-output.txt` | 23:37:50.043–23:37:51.336 | 0 |
| `npm run lint` | `evidence/lint-output.txt` | 23:37:51.359–23:37:55.695 | 0 |
| `npm run build` | `evidence/build-output.txt` | 23:37:55.723–23:37:58.254 | 0 |
| `node scripts/progress.mjs --no-open` | `evidence/progress-output.txt` | 23:37:58.261–23:37:58.453 | 0 |

lint 的 vue-tsc 与 eslint 均为 0 命中（无告警、无错误输出）。progress 只刷新既有 `.artifacts/progress.html`，未改 `progress.json`。

## 7. 限制

- 未发 HTTP，未连接 saas 进程、`1.94.51.126` 或 MySQL。
- 未改 `server/hall-api.mjs`，`space=real` 仍不是真实数字。
- 未实现 vitals、设备、照护、告警。
- 未改 SPEC、ADR、task-packages、追踪签收状态。
- 本报告不构成独立审计，不声明 accepted。
