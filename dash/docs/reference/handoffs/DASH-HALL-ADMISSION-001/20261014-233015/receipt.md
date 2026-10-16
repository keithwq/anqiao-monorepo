# DASH-HALL-ADMISSION-001 回执

- **run-id**：20261014-233015
- **包版本**：DASH-HALL-ADMISSION-2026-10-14-v1.0（验收编号 DASH-HALL-ADMISSION-001~003）
- **执行模型**：grok-4.7（本会话执行，中途未更换）
- **状态**：**implemented**。本回执不声明 accepted，不构成自审签收。

## 摘要

新增纯函数 `projectSaasRoomState`：只读取 saas room-state 成功正文的四数，输出已有 `hall-ops/1` 演示床位快照。入住率、百分比和小样本保护仍由现有 `createHallOverviewController` 处理。不输出 `occupancyRate`，不转发 `floors`、床号、档案标识或姓名。不改 hall-api，不接 `space=real`。

## 验收结果

| 验收编号 | 结果 | 测试 |
| --- | --- | --- |
| DASH-HALL-ADMISSION-001 | 通过 | `keeps the four numbers and drops floors, bed identity, and occupancyRate`（1） |
| DASH-HALL-ADMISSION-002 | 通过 | `projects 4/1/2/1 and the existing controller marks occupied=1 as small-sample`；`projects 0/0/0/0 and the existing controller marks totalBeds=0 as empty`（2） |
| DASH-HALL-ADMISSION-003 | 通过 | 缺字段/负数/非整数/不守恒、`isDemo`/`space`、错误信封与明细、演示 40/24/12/4 与 real not-connected 不回退（4） |

## 门禁

| 命令 | 退出码 |
| --- | --- |
| `npm test` | 0（111/111；红灯阶段 7 failed / 104 passed，退出码 1） |
| `npm run lint` | 0 |
| `npm run build` | 0 |
| `node scripts/progress.mjs --no-open` | 0 |

## 证据

`report.md`、`inputs.json`（13/13 哈希一致）、`evidence/test-initial-failure.log`、`evidence/test-output.txt`、`evidence/lint-output.txt`、`evidence/build-output.txt`、`evidence/progress-output.txt`。

允许编辑范围外改动：0。
