# DASH-HALL-OPS-SMP-001 回执（receipt）

- **run-id**：20261014-091104
- **状态**：**implemented（待独立审计，实现者不自签）**
- **执行模型**：GLM（用户 2026-10-14 指定）
- **测试结果**：60/60 通过，0 失败；Lint / Build / progress 退出码 0；浏览器断言 21/21 通过

## 摘要

按任务包 DASH-HALL-OPS-SMP-2026-10-14-v1.0 完成运营页 OPS-01（入住率）与 OPS-04（床位构成）的小样本显示层保护：0 < occupied < 5 时 Controller 输出 `occupancyRate = null` 并携带 `isProtected: true`、`protectionReason: "small-sample"`，页面显示 `—`＋「人数不足 5 人，暂不公开展示」，构成明细（occupied/reserved）脱敏、构成条改中性占位；边界 occupied=0（0.0%）与 occupied=5（12.5%）不回退，totalBeds=0 空态不回退；expired 状态下保护同样生效（不脱敏回显百分比）；server 新增演示场景 `small-sample`（40/3/35/2）与页脚验证按钮。冻结输入 12/12 哈希一致；未修改 SPEC/ADR/追踪与任何既有行为路径。

## 证据索引（evidence/ 目录）

| 文件 | 内容 |
| --- | --- |
| `test-initial-failure.log` | 测试先行红状态：7 failed / 53 passed（60），退出码 1（命令＋时间戳＋结论行） |
| `test-output.txt` | 实现后全绿：60 passed / 60，退出码 0 |
| `lint-output.txt` | `npm run lint` 退出码 0（vue-tsc 0 错误 + ESLint 0 错误告警） |
| `build-output.txt` | `npm run build` 退出码 0 |
| `progress-output.txt` | `node scripts/progress.mjs --no-open` 退出码 0 |
| `verify-small-sample-browser.mjs` | 浏览器程序化验证脚本（可复跑） |
| `browser-verification.json` | 21/21 断言结果＋页面网络请求记录 |
| `screenshot-standard-1920x1080.png` | 标准场景截图（60.0% 不回退，四卡片 40/24/12/4） |
| `screenshot-small-sample-1920x1080.png` | small-sample 场景截图（入住率 `—`＋提示、构成脱敏占位） |

同级文件：`report.md`（完整实施报告）、`inputs.json`（执行时输入哈希复核，12/12 一致）。

## 实际启动命令（浏览器验证）

```
npm run dev:api -- --demo-scenarios          # 本机 3100 被遗留进程占用，验证用 DASH_LOCAL_API_PORT=3101
npm run dev -- --port 5174 --strictPort      # 同设 DASH_LOCAL_API_PORT=3101，避开既有 5173 服务
node docs/reference/handoffs/DASH-HALL-OPS-SMP-001/20261014-091104/evidence/verify-small-sample-browser.mjs
```

## 四项验收

| 编号 | 结果 | 关键证据 |
| --- | --- | --- |
| DASH-HALL-OPS-SMP-001 | 通过 | SMP-001 两例（含完整 §4.4 state 契约）＋浏览器 SMP-RATE-MASKED/HINT/STATUS、SMP-NO-DERIVED-PCT-TEXT |
| DASH-HALL-OPS-SMP-002 | 通过 | SMP-002 边界两例（0→0.0%、5→12.5%、无保护字段）＋空态锚点＋浏览器豁免项断言 |
| DASH-HALL-OPS-SMP-003 | 通过 | SMP-003 契约用例＋浏览器脱敏/占位/无 title·aria 泄露断言（9 项） |
| DASH-HALL-OPS-SMP-004 | 通过 | SMP-004 过期两例＋TC-OCC-01~05 锚点全绿＋四门禁日志退出码 0 |

## 交回声明

实现者声明 **implemented**，等待独立审计（模型由用户按次选择）；本回执不构成独立审计或签收。遗留事项（3100 端口旧进程、dash/ 未入库）已在 report.md §7 记录，交回架构方知悉；无 SPEC 缺口需要补交。
