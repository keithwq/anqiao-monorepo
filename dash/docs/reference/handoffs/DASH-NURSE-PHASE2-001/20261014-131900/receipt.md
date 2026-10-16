# DASH-NURSE-PHASE2-001 回执

- **run-id**：20261014-131900
- **包版本**：DASH-NURSE-PHASE2-001-2026-10-14-v1.1（验收 DASH-NURSE-HIST-001~006，冻结契约 nurse-station-phase2.md v1.0）
- **执行模型**：GLM-5.3（本会话运行时模型，全程未更换）
- **状态**：**implemented（等待独立审计）**——本回执不构成自审签收，不修改 SPEC/ADR/追踪状态

## 摘要

按冻结任务包实施护士台历史观察回查（NA-008 观察历史部分）：新增 `GET /api/nurse/patient/{patientId}/observation-history` 端点（6h/24h/72h 固定范围过滤、默认 24h、错误协议 400/503、space=real 503 真实未接入、快照契约 generatedAt+300s）、确定性演示历史数据（15 个有观察对象 ×144 点，P004/P005 异常延续可辨，无随机漂移）、工作区「历史观察」页签激活（HistoryPanel.vue，空态/故障/过期按状态表处理，待办任务保持灰色占位）。Phase 1 语义零回退（9 个基线文件哈希复核一致 + 既有 60 测试全绿 + 浏览器回归锚点）。

## 证据索引

| 证据 | 路径 |
| --- | --- |
| 实施报告（六项验收逐项说明、假设、编辑清单、哈希核对） | `report.md` |
| 输入哈希复核（17/17 一致 + 实现后哈希） | `inputs.json` |
| 测试初始失败（导入失败红 / 退出码 1） | `evidence/test-initial-failure.log` |
| 端点未实现时中间红（13 failed / 61 passed，退出码 1） | `evidence/test-intermediate-red.log` |
| 最终测试输出（74/74 通过，退出码 0） | `evidence/test-output.txt` |
| Lint（0 错误 0 告警，退出码 0） | `evidence/lint-output.txt` |
| Build（成功，退出码 0） | `evidence/build-output.txt` |
| Progress（退出码 0） | `evidence/progress-output.txt` |
| 浏览器程序化验证（24/24 断言 + 网络记录） | `evidence/browser-verification.json`、`evidence/verify-nurse-history-browser.mjs` |
| 截图（1920×1080）：正常 / 范围切换 / 异常 / 空态×2 / 故障 / 过期 | `evidence/screenshot-history-*.png`（6 张） |
| 演示历史数据生成器（确定性公式，审计素材） | `evidence/demo-history-generator.mjs` |

## 六项验收结果

| 验收编号 | 结果 | 依据（接口测试 + 浏览器断言） |
| --- | --- | --- |
| DASH-NURSE-HIST-001 | 通过 | tests/nurse-history.test.ts 4 例（48 点倒序/默认 24h/快照契约/渲染行）+ PH1-*/HIST001-*（含 P004 异常 48 行标注） |
| DASH-NURSE-HIST-002 | 通过 | 三档计数 12/48/144 + 非法 range 400（INVALID_REQUEST，注册表既有 code） |
| DASH-NURSE-HIST-003 | 通过 | P002 未绑定空态 + P003/P019/P020 范围内无采样空态（接口 3 档 + 浏览器 202/203） |
| DASH-NURSE-HIST-004 | 通过 | scenario=error 503 + space=real 503 + 浏览器故障态清空旧列表/重试 + 过期标注横幅列表保留 |
| DASH-NURSE-HIST-005 | 通过 | space=real 任意 range/对象 503 无业务数据；15 对象 isDemo 逐个验证；页面请求全 space=demo；切床页签随动 |
| DASH-NURSE-HIST-006 | 通过 | npm test 74/74、lint 0 错误、build 成功、progress 退出码 0；Phase 1（DASH-NURSE-001~008）测试与浏览器锚点不回退 |

## 实际启动命令（验证环境）

```text
npm run dev:api                                        # 本地供数 API 127.0.0.1:3100
$env:DASH_LOCAL_API_PORT='3100'; npm run dev -- --port 5174 --strictPort   # Vite 5174（5173 被遗留进程占用）
node evidence/verify-nurse-history-browser.mjs         # 浏览器程序化验证（工作目录：本 run 目录）
npm test / npm run lint / npm run build / node scripts/progress.mjs --no-open  # 四门禁全部退出码 0
```

## 缺口交回架构方

1. nurse-station-phase2.md「数据来源」节 `400 INVALID_PARAM` 与 error-protocol.md 注册表 `INVALID_REQUEST` 措辞冲突（本实现按注册表执行，详见报告 §7-1）。
2. 「12 个有观察对象」与 Phase 1 实际基线 15 个有观察对象的口径差异（本实现按覆盖语义取 15 个超集，详见报告 §2-2/§7-3）。
3. 本机 5173 遗留 vite 进程（PID 19100）未处置，知悉即可。
