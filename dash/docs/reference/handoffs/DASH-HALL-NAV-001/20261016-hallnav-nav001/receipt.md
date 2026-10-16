# DASH-HALL-NAV-001 交付回执

- 任务包：`docs/engineering/task-packages/DASH-HALL-NAV-001.md`（DASH-HALL-NAV-2026-10-16-v1.0，冻结）
- run-id：`20261016-hallnav-nav001`
- 口径源：`docs/spec/hall-cruise.md` v1.3 §三、§3.1
- 声明状态：**implemented（等待独立审计）** —— 本回执为实施者自证，不构成独立验收；
  实现者不自签，未升级任何追踪状态，未修改 SPEC/ADR/追踪文件。

## 摘要

大厅两维度底部常驻导航栏与巡航开关按冻结口径落地：运营维度「全局 · 房间 · 位置 · 画像」、
设备维度「全局 · 房间 · 设备 · 画像」，右端 `role="switch"` 巡航开关（默认开、文字「巡航 开/关」、
无倒计时读数）；点任一导航项即直达该页并转关；巡航开时按冻结序列 30 秒自动轮播、`aria-current` 高亮同步。
零服务端改动、零新依赖、零新数据端点。

- `npm test`：**339/339 通过（0 失败）**，既有 310 条零回退 + 本包新增 29 条
- `npm run lint`：**0 errors**（101 条既有风格 warning，新增文件零 warning）
- `npm run build`：**成功**（`vue-tsc --noEmit` + `vite build`）
- `node scripts/progress.mjs --no-open`：**退出码 1，经定量归因为派发侧追踪数据缺失字段
  （`progress.json` `history[82]/[83]` 无 `source`），非本切片缺陷**；补字段后退出码 0 且 `progress.json`
  已恢复逐字节一致（见 [diagnostics/progress-with-sources-restored.log](diagnostics/progress-with-sources-restored.log)）
- 浏览器程序化断言：**60/60 通过**（1920×1080 与 1280×720，运营与设备两维度），截图 8 张落盘

## 哈希核对

- 派发冻结输入：5/6 一致；`AGENTS.md` 在执行中被架构方更新（追加 2026-10-16 简化裁定条目），
  属依赖变化、与本包范围无冲突，不阻断（详见 [report.md](report.md) §二）
- 基线工作树：**20/20 一致**；交付后禁改锚点复核 **14/14 零漂移**
- 任务包本体执行中二次复核未变（`A5500547…EC60AD`）

## 证据索引

目录：`docs/reference/handoffs/DASH-HALL-NAV-001/20261016-hallnav-nav001/`

| 文件 | 内容 | 大小 |
| --- | --- | --- |
| [report.md](report.md) | 本包实施交付报告（含六项验收逐项说明、接口位置、限制） | — |
| [inputs.json](inputs.json) | 执行时冻结输入与基线工作树哈希复核（逐项 expected/actual） | 9.1 KB |
| [receipt.md](receipt.md) | 本回执 | — |
| [evidence/test-initial-failure.log](evidence/test-initial-failure.log) | 测试先行失败输出（`Cannot find module '../src/features/hall-cruise/nav.ts'`，退出码 1） | 9.5 KB |
| [evidence/test-output.txt](evidence/test-output.txt) | `npm test` 全量复跑（命令 + 时间戳 + `339 passed` + 退出码 0） | 3.5 KB |
| [evidence/lint-output.txt](evidence/lint-output.txt) | `npm run lint`（`0 errors, 101 warnings` + 退出码 0） | 15.0 KB |
| [evidence/build-output.txt](evidence/build-output.txt) | `npm run build`（67 modules，退出码 0） | 510 B |
| [evidence/progress-output.txt](evidence/progress-output.txt) | `node scripts/progress.mjs --no-open`（退出码 1 及原始堆栈） | 1.0 KB |
| [diagnostics/progress-with-sources-restored.log](diagnostics/progress-with-sources-restored.log) | progress 门禁失败的定量归因（补两条 `source` 后退出码 0、原文件恢复逐字节一致） | 485 B |
| [evidence/hall-cruise-test-assertions-diff.txt](evidence/hall-cruise-test-assertions-diff.txt) | 允许的两处断言前后 diff + 哈希级「零改动证明」 | 4.5 KB |
| [evidence/browser-verification.log](evidence/browser-verification.log) | 浏览器程序化验证原始输出（60/60） | 7.0 KB |
| [evidence/browser-assertions.json](evidence/browser-assertions.json) | 浏览器断言结构化结果（逐条 id/名称/结论/实测明细） | 11.4 KB |
| [evidence/browser-assertions.md](evidence/browser-assertions.md) | 浏览器断言表格（便于阅读） | 7.4 KB |
| [evidence/footer-layer-probe.log](evidence/footer-layer-probe.log) | 导航栏/页脚/页层包围盒几何探针（用于 005 相交判定复核） | 1.6 KB |
| [evidence/screenshots/ops-1920x1080-cruise-on.png](evidence/screenshots/ops-1920x1080-cruise-on.png) | 运营维度 1920×1080 · 巡航开 | 146 KB |
| [evidence/screenshots/ops-1920x1080-cruise-off.png](evidence/screenshots/ops-1920x1080-cruise-off.png) | 运营维度 1920×1080 · 巡航关 | 137 KB |
| [evidence/screenshots/ops-profile-manual-entry.png](evidence/screenshots/ops-profile-manual-entry.png) | 运营维度 · 画像页手动进入（巡航自动转关） | 137 KB |
| [evidence/screenshots/ops-1280x720.png](evidence/screenshots/ops-1280x720.png) | 运营维度 1280×720 等比缩放 | 98 KB |
| [evidence/screenshots/dev-1920x1080-cruise-on.png](evidence/screenshots/dev-1920x1080-cruise-on.png) | 设备维度 1920×1080 · 巡航开 | 146 KB |
| [evidence/screenshots/dev-1920x1080-cruise-off.png](evidence/screenshots/dev-1920x1080-cruise-off.png) | 设备维度 1920×1080 · 巡航关 | 136 KB |
| [evidence/screenshots/dev-1280x720.png](evidence/screenshots/dev-1280x720.png) | 设备维度 1280×720 等比缩放 | 86 KB |
| [evidence/screenshots/nurse-1920x1080-no-navbar.png](evidence/screenshots/nurse-1920x1080-no-navbar.png) | 护士台无导航栏（NAV-001 负例） | 204 KB |
| [tools/verify-hall-nav.mjs](tools/verify-hall-nav.mjs) | 可复跑的浏览器程序化验证脚本（零新增依赖：`puppeteer-core` + 本机 Chrome） | 19.2 KB |
| [tools/probe-footer-layers.mjs](tools/probe-footer-layers.mjs) | 导航栏/页脚/页层包围盒几何探针 | 2.5 KB |
| [tools/progress-diagnostic.mjs](tools/progress-diagnostic.mjs) | progress 门禁失败归属定量诊断（改后恢复原文件并校验逐字节一致） | 1.6 KB |

## 复算命令

```powershell
cd D:\Project\中科安樵\dash
npm test                                   # 339 passed
npm run lint                               # 0 errors
npm run build                              # 成功
node scripts/progress.mjs --no-open        # 退出码 1（归因见上）
# 浏览器验证（需 npm run dev:api -- --demo-scenarios 与 npm run dev 已运行；前端 http://localhost:5173/）
node docs/reference/handoffs/DASH-HALL-NAV-001/20261016-hallnav-nav001/tools/verify-hall-nav.mjs 20261016-hallnav-nav001
```

环境说明：验证期间 `:5173`/`:3100` 因环境原因中断，最终一轮由本会话以受管后台任务重启后完成
（新增 `[tool]` 调用不改动任何交付源码）；结束后已停止这两个临时进程，本会话未启动替代服务器。

## 声明

- 本包实现与证据由实施者提交，**声明 implemented，等待独立审计**；未自签、未升级为
  `independently-accepted` 或 `production-ready`。
- 未修改 SPEC、ADR、验收口径与追踪签收状态；未提交、未部署、未修改外部系统。
- 待架构方处置项：① 登记实际执行模型标识（派发时字段为空）；② 修复
  `docs/traceability/progress.json` `history[82]/[83]` 缺少 `source` 导致的 progress 门禁红；
  ③ 决定是否就巡航页层让出带内宿主页脚可见性另立切片。
