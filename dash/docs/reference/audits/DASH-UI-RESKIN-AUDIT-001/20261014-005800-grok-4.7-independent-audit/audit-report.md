# DASH-UI-RESKIN-AUDIT-001 独立审计报告

- 审计任务：`docs/engineering/task-packages/DASH-UI-RESKIN-AUDIT-001.md`（v1.0，2026-10-14）
- 被审实施：`docs/reference/handoffs/DASH-UI-RESKIN-001/20261013-211236/`（GLM 5.3，声明 implemented，不自签）
- 冻结契约：`docs/engineering/task-packages/DASH-UI-RESKIN-001.md`，版本 `DASH-UI-RESKIN-2026-10-13-v1.0`
- 审计会话：`20261014-005800-grok-4.7-independent-audit`
- 实际执行模型：Grok-4.7（本会话具备图像输入；按用户 2026-10-14 裁定，001/002/004 **不做设计同屏图像判断**）
- 执行时间：2026-10-14 00:55–01:05 +08:00
- 环境：Node v24.13.1，npm 11.13.0，Windows，系统 Chrome（puppeteer-core）。本会话独立进程：API `127.0.0.1:3191`（`--demo-scenarios`），Vite `127.0.0.1:5191`。已有 3100/5173 监听未占用、未复用。

## 独立性

本会话与实施会话无共享上下文。探针、HTTP 日志、截图、四门禁日志均由本会话编写并运行。未执行被审目录 `evidence/scripts/` 中的采集或对比脚本。未修改 SPEC、实施产物、追踪或禁改数据文件。`server/data/demo-beds.json` 仅在 F-01 反例中临时写成 `[]`，`finally` 写回原字节，前后 SHA-256 均为 `63AB0C82B0C01161D88BBFBAB5D8893804F6B5C6A0ED14F80C398FCF772ECD64`。

## 输入哈希

自行重算见 `input-manifest.json`。

- 派发清单 `DASH-UI-RESKIN-001.inputs.json` SHA-256 = `B71FF42C…BDEF`，与实施方声明一致。
- frozenInputs 18 项：17 项与派发值一致；唯一差异仍是 `docs/engineering/reviews/DASH-NURSE-PHASE1-001-final-acceptance.md`（派发 `00ED5E3D…`，当前 `486D145A…`）。与实施方 recheck 及质量核对裁定 1（架构方 LIMIT-003 补正，非实施偏差）一致。当前值与实施方 `sha256AtRun` 一致。
- baselineWorktree 15 项：相对派发基线 13 项变化、2 项未变；15 项全部等于实施方 `sha256AtRun`。审计时工作树与被审交付声明的源码哈希一致。

## 逐项结论

| 编号 | 结果 | 依据（本会话） | 视觉 |
| --- | --- | --- | --- |
| DASH-UI-RESKIN-001 | closed（程序化） | 大厅运营/设备/切换弹层 1920 截图与 DOM：运营背景 `rgb(7, 13, 28)`；设备页渲染；切换弹层出现；1280×720 舞台 `transform` 非 none 且 60.0/90.0 仍在文本中。硬编码色 0 命中 | **未终审，挂用户人工复核** |
| DASH-UI-RESKIN-002 | closed（程序化） | 护士台 1920 渲染；床位行 `height/min-height` 为 60px。硬编码色 0 命中 | **未终审，挂用户人工复核** |
| DASH-UI-RESKIN-003 | closed | `GET /api/device-perspective?space=demo` 200；statusBreakdown 七键 1/1/1/1/9/0/0；响应无旧枚举键；覆盖率 `90.0%`（9/10，比值 0.9）；在线 10、离线 2，合计 12，格式 `83.3%`；当日采样 324、缺失 1、告警 5/3/2。`space=real` 503 `REAL_SOURCE_NOT_CONNECTED` | 不适用 |
| DASH-UI-RESKIN-004 | closed（程序化触发） | 17 态均可触发并截图：loading（请求挂起后见骨架）、empty、invalid-data、error、expired、not-connected、小样本、护士台空床/未绑定/过期/告警/503。DOM 文本命中对应文案。形状+颜色是否符合设计总表不做图像判断 | **未终审，挂用户人工复核** |
| DASH-UI-RESKIN-005 | closed | F-01：空台账显示「暂无床位数据」，选中行 0，字节恢复。F-02：`?bed=999` 显示「床位 999 不存在或已移除」，选中行 0。F-03：观察响应体温注入 0 后页面为 `0.0°C`，未变成 `-`；心率 0、血氧 0、血压 `0/0` 同屏仍为数值 | 文案已目视抽查，不构成设计终审 |
| DASH-UI-RESKIN-006 | closed | `npm test` 46/46 退出码 0；`npm run lint` 0；`npm run build` 成功；`node scripts/progress.mjs --no-open` 退出码 0。回归：运营 demo 200 / real 503；设备未知 space 400；护士台列表 200、real 503、scenario=error 503；切换 200、403 `SWITCH_PASSWORD_INVALID`、429 `RATE_LIMITED`。空床 210、未绑定 202、过期 203 页面文本命中 | 不适用 |
| OPEN-15 定向复核 | 通过（不新开签收项） | 生命周期面板中文标签：已赠送、待安装、已安装待核验、已核验接入、有效采样中，以及暂停采集（suspended）、已退役/调出（decommissioned）。旧展示名「计划安装 / 已注册未绑定 / 已绑定未采样 / 解绑」未出现。分布 1/1/1/1/9 与 9/10、10/12 不变。不重跑 DEVICE 全部断言，不推翻既有六项签收 | 面板截图已抽查标签与计数 |

覆盖计数（六项验收）：**closed 6 / open 0 / probe_error 0**。其中 001、002、004 的 closed 只代表程序化证据可复现，不代表视觉终审通过。

## 复现要点

任务包示例路径 `/api/hall/device-perspective` 与 `/api/nurse/beds` 在当前服务上为 404。源码真实路由是 `/api/device-perspective` 与 `/api/nurse/bed-list`。按真实路由复现，不把路径差异记为业务失败。

切换 200/403 与 429 不能在同一进程窗口内连续成立：错误密码 5 次后锁定 300 秒，期间正确密码也返回 429。本会话先在一次探针中取得 429，再重启独立 API，在干净计数上取得 200 与 403。两次原始日志都保留。

源码扫描旧词 `bound` / `unbound` 共 38 处，全部是护士台「是否绑定」布尔字段、CSS 类或 v1.0 口径注释（`device-perspective.mjs` 第 136 行），不是生命周期枚举值。与质量核对说明一致。接口 JSON 键与面板中文标签无旧 7 态。

硬编码色：`src` 下 12 个 vue/ts/css 文件、正则 `#[0-9A-Fa-f]{3}([0-9A-Fa-f]{3})?`，0 命中。`evidence/logs/hardcoded-color-scan.txt` 为空文件。

## 发现

无阻断、无重要。2 项轻微，见 `findings.json`。

- F-01 minor：体温、心率、血氧、血压为 0 时观察卡仍带「异常提示」色标。0 已渲染为数值，F-03 正文成立；阈值着色会把合法 0 显示成异常。不阻断本项。
- F-02 minor：审计任务正文写的设备/床位 URL 与实现路由不一致。实现与既有测试使用的路由正确；任务包文字会造成一次 404。不改变验收结论。

已知限制（不新开发现）：

- 001/002/004 视觉同屏对比按裁定不做，不能据此升 production-ready。
- 切换 401 `SWITCH_CONTEXT_EXPIRED` 与 403 `SWITCH_PASSWORD_REQUIRED` 本地冻结后台不产生，维持未验证（质量核对裁定 5）。
- 本模型抽查了生命周期、F-01、F-02、F-03 四张截图的文字与计数，只用于核对探针没有截错页面，不替代用户对设计基线的人工终审。
- 控制台 404/500 出现在故障场景按钮触发之后，是该场景的预期响应，不是未捕获页面异常。

## 签收建议

建议架构方将 **DASH-UI-RESKIN-001~006 签收为 independently-accepted**，范围限定为本地演示切片的行为、命名与程序化视觉证据。001/002/004 须在裁决中写明「视觉未终审」，production-ready 仍等待用户人工肉眼终审。OPEN-15 定向复核建议记为通过，不改写 DASH-HALL-DEVICE-001 既有签收。两项 minor 不阻断；F-01 交后续护士台或设计口径裁定，F-02 仅修正任务包文字。本建议不代替架构裁决，本会话未改追踪。
