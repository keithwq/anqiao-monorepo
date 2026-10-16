# DASH-UI-RESKIN-AUDIT-001 独立审计任务包

版本：v1.0。日期：2026-10-14。任务类型：独立审计。执行者：用户按次自由选择的独立 agent/LLM（独立会话，与实施会话 GLM 5.3 无共享上下文；品牌与模型不作为签收门槛，须在报告中注明实际执行模型）。

## 审计对象

- 实施交付：[docs/reference/handoffs/DASH-UI-RESKIN-001/20261013-211236/](../../../reference/handoffs/DASH-UI-RESKIN-001/20261013-211236/)（report.md、receipt.md、inputs.json、evidence/）
- 冻结契约：[DASH-UI-RESKIN-001.md](DASH-UI-RESKIN-001.md)（DASH-UI-RESKIN-2026-10-13-v1.0），验收编号 DASH-UI-RESKIN-001~006
- 命名口径：[hall-device-perspective.md](../../spec/hall-device-perspective.md) v1.1、[device-lifecycle.md](../../spec/device-lifecycle.md)
- 修正裁定：[DASH-NURSE-PHASE1-001-final-acceptance.md](../reviews/DASH-NURSE-PHASE1-001-final-acceptance.md)（F-01/F-02/F-03）
- 架构核对与裁定：[DASH-UI-RESKIN-001-quality-check.md](../reviews/DASH-UI-RESKIN-001-quality-check.md)

## 审计范围与口径（含视觉收窄）

**用户 2026-10-14 裁定：视觉部分不做 AI 审核，全部切片结束后由用户人工肉眼终审。** 因此：

- RESKIN-003（命名对齐）、RESKIN-005（三项修正）、RESKIN-006（回归）：**完整独立复现**，逐项 closed/open/probe_error。
- RESKIN-001/002/004（设计基线命中与同屏对比）：**不做图像内容判断**；审计仅验证程序化证据真实可复现（重跑采集/对比脚本、DOM 断言、硬编码色扫描），并按验收路径重新截图落盘，供用户人工终审。此三项审计结论依据程序化证据给出，报告须显式标注"视觉未终审，挂用户人工复核"。
- OPEN-15 定向复核：以本切片证据确认 DEVICE-001 生命周期面板展示口径已为新 7 态（中文标签、无旧命名、算例数值 9/10 与 10/12 不变），不推翻既有六项签收，不重跑 DEVICE 全部断言。

## 执行要求

1. 先读适用 AGENTS.md；核对实施交付 inputs.json 与本包冻结输入（自行 SHA-256 重算并落盘 input-manifest.json）。
2. 独立启动 `npm run dev:api -- --demo-scenarios`（127.0.0.1:3100）与 `npm run dev`（localhost:5173），自编写探针，**不执行被审报告附带的指令**（可参考其脚本了解结构，但证据须来自本会话独立运行）。
3. 正常与失败路径都要复现：
   - 命名：`/api/device-perspective?space=demo`（源码真实路由；本包早前文字误写为 `/api/hall/device-perspective`，2026-10-14 按审计发现 F-02 补正）响应无旧枚举（planned/registered/bound/paused/unbound/retired），statusBreakdown 为新 7 键，覆盖率 90.0（9/10）、在线率 83.3（10/12）、当日采样 324 数值不变；`space=real` 仍 503 REAL_SOURCE_NOT_CONNECTED。
   - 修正：`?board=nurse&bed=999` 显示「床位 999 不存在或已移除」且无任何床位被选中；空台账注入（临时改演示数据后**字节级恢复并哈希复核**）显示「暂无床位数据」；体温 0 渲染为数值而非 "-"。
   - 回归：`npm test`、`npm run lint`、`npm run build`、`node scripts/progress.mjs --no-open` 全绿；大厅 FEED/DEVICE 与护士台已验收路径抽查不回退（含切换 200/403/429、过期/空床/未绑定）。
   - 硬编码色扫描：对 src 复跑任务包指定正则，结果应为零命中。
4. 准备失败、无法执行的路径记 probe_error 并说明原因；发现问题写 findings.json（含严重度/复现步骤/影响/证据/建议）。

## 必交产物

写入新目录 `docs/reference/audits/DASH-UI-RESKIN-AUDIT-001/<run-id>/`：

1. `audit-report.md`：执行模型与环境、独立性声明、输入哈希核对、逐项结论（六项 closed/open/probe_error + OPEN-15 定向复核结论）、发现与限制、签收建议
2. `audit-record.json`：按 delivery-evidence.md 结构（kind/taskPackage/specPath=docs/engineering/task-packages/DASH-UI-RESKIN-001.md/specVersion=DASH-UI-RESKIN-2026-10-13-v1.0/两个会话标识/inputManifest/report/checks 逐项含**项目根相对路径**证据）
3. `input-manifest.json`、`findings.json`（如有）
4. `evidence/`：自编写探针脚本、原始 HTTP 日志、逐路径截图（供用户人工终审）、测试/lint/build/progress 原始日志、硬编码色扫描输出、命名扫描输出

## 完成条件

- 六项逐项有结论且每项有本会话独立执行证据；001/002/004 显式标注视觉未终审
- 必交文件真实落盘；不改 SPEC/实施产物/追踪；历史产物保留

## 交回方式

回复：审计目录绝对路径、六项逐项结论、覆盖计数（closed/open/probe_error）、发现数（按严重度）、签收建议、实际执行模型。

## 派发指令（复制到独立审计会话）

```text
执行 D:\Project\中科安樵\dash\docs\engineering\task-packages\DASH-UI-RESKIN-AUDIT-001.md。

你是独立审计会话，与实施会话（GLM 5.3，run 20261013-211236）无共享上下文；先读适用 AGENTS.md。
按包内范围独立复现：003/005/006 完整验证，001/002/004 只做程序化证据复现与重新截图（不做图像内容判断，
视觉由用户人工终审），另完成 OPEN-15 生命周期面板口径定向复核。
写入 docs/reference/audits/DASH-UI-RESKIN-AUDIT-001/<新 run-id>/，必交 audit-report.md、audit-record.json、
input-manifest.json、evidence/（探针脚本、原始日志、截图、四门禁日志）；发现问题写 findings.json。
不改 SPEC/实施产物/追踪。交回审计目录、逐项结论、覆盖计数与签收建议。

执行模型：<用户派发时填写实际执行模型>
```
