# DASH-HALL-ADMISSION-001 实施任务包

版本：DASH-HALL-ADMISSION-2026-10-14-v1.0。日期：2026-10-14。任务类型：实施。执行者：用户本轮派发的执行会话（报告注明实际模型，中途不换、不可用即报告阻塞）。

本包是入住四数投影的最小可运行切片。验收编号 DASH-HALL-ADMISSION-001~003 以本文为准。口径来自已接收的 [DASH-SAAS-MAP-001](../reference/handoffs/DASH-SAAS-MAP-001/20261014-231451/report.md)，不是新的真实接入。

## 任务目标

新增纯函数 `projectSaasRoomState(payload)`：只接受 saas `GET /api/v1/admission/room-state` 成功正文里的四数，输出 dash 已有 `hall-ops/1` 床位快照。入住率、一位小数、「—」、小样本保护继续由现有大厅 controller 计算，本函数不输出百分比。

## 明确不做

- 不发 HTTP，不读 Cookie，不连接 saas 进程、`1.94.51.126` 或 MySQL。
- 不把 `space=real` 改成真实数字。`/api/dash/hall-overview?space=real` 仍是 503 `REAL_SOURCE_NOT_CONNECTED`。
- 不改 `server/hall-api.mjs` 的既有路由、场景和演示快照。
- 不把 `floors`、床号、`profileId`、`displayName`、财务或设备字段写入快照。
- 不实现 vitals、设备、照护、告警。不关闭 OPEN，不改 SPEC / ADR / progress.json。

## 冻结输入

同级 [DASH-HALL-ADMISSION-001.inputs.json](DASH-HALL-ADMISSION-001.inputs.json)。执行前复算 SHA-256，不一致即停。

## 验收

### DASH-HALL-ADMISSION-001

四数投影为 hall-ops/1。给定 saas room-state 成功正文 `data.totalBeds=3, occupied=1, vacant=1, reserved=1`，可附带 `floors`。调用 `projectSaasRoomState`。结果是 `hall-ops/1` 快照：四数同值，`occupied+vacant+reserved===totalBeds`，`space='demo'`，`institutionLabel='示例养老机构'`。返回值不含 `occupancyRate`、`floors`、床号、档案标识、姓名。

### DASH-HALL-ADMISSION-002

投影后沿用现有保护。给定禁用床已被 saas 排除后的对照（total=4, occupied=1, vacant=2, reserved=1）以及零床位（0,0,0,0, occupancyRate=null）。投影分别保留 4/1/2/1 与 0/0/0/0。把投影喂给现有 `createHallOverviewController`：4 床且 occupied=1 进入小样本保护（入住率 null，不展示百分比）；0 床进入 empty。不得改 controller 既有判断。

### DASH-HALL-ADMISSION-003

非法输入失败且旧路径不回退。以下输入投影失败，不返回床位快照：缺字段、负数、非整数、四数不守恒、正文含 `isDemo` 或 `space`、saas 错误信封。既有大厅演示 40/24/12/4 与 `space=real` 503 不回退。`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 均通过。

## 允许编辑

- 新增 `src/features/hall-overview/project-saas-room-state.ts`
- 在 `src/features/hall-overview/index.ts` 只增加该函数的导出，不改既有函数体
- 新增 `tests/hall-admission-projection.test.ts`

禁止修改其他文件，包括 `server/hall-api.mjs`、Vue 页面、SPEC、追踪与 saas。

## 执行要求

1. 读 dash `AGENTS.md`，核对 inputs.json，声明模型和编辑范围。
2. 先写三条验收的失败测试并保存失败输出。
3. 最小实现转绿。投影函数不得发起网络或读取环境变量。
4. 跑四项门禁，保存原始日志。
5. 只声明 implemented。不自审，不写 accepted。

## 必交

`docs/reference/handoffs/DASH-HALL-ADMISSION-001/<run-id>/`：

- `report.md`
- `evidence/test-initial-failure.log`
- `evidence/test-output.txt`
- `evidence/lint-output.txt`
- `evidence/build-output.txt`
- `evidence/progress-output.txt`
- `inputs.json`
- `receipt.md`（声明 implemented，不声明 accepted）

日志含命令、时间戳、退出码。0 命中写「0 命中」。

## 完成条件

三条验收在报告中逐项有测试名和通过计数；四项门禁退出码 0；允许编辑范围外 0 改动。失败项如实标未通过，不派真实联调。

## 派发语句

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-HALL-ADMISSION-001.md。
先读 AGENTS.md，以 SHA-256 核对同级 inputs.json。
只新增 saas 房态四数到 hall-ops/1 的纯投影与失败测试。
不改 hall-api 路由，不接 space=real，不连 saas 进程或生产库。
交回报告绝对路径、三项验收、四项门禁退出码。声明 implemented，不声明 accepted。
报告注明实际执行模型；不可用即阻塞，中途不换。
```
