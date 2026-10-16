# DASH-NURSE-TREND-AUDIT-001 独立审计报告

- 审计包：DASH-NURSE-TREND-AUDIT-2026-10-14-v1.0
- Run-ID：20261014-234836
- 被审交付：`docs/reference/handoffs/DASH-NURSE-TREND-001/20261014-214029/`
- 被审契约：`docs/engineering/task-packages/DASH-NURSE-TREND-001.md`，DASH-NURSE-TREND-2026-10-14-v1.0
- 口径源：`docs/spec/nurse-vital-trend.md` v1.0（NT1~NT5）
- **实际执行模型：grok-4.7（DeepSeek Harness 独立审计会话）**；全程未更换
- 执行时间：2026-10-14 23:48:36 +08:00 起，至本报告落盘
- 环境：Windows，Node.js v24.13.1，npm 11.13.0，Vite 8.3.4，Vitest 5.0.4，Chrome headless 1920×1080

## 一、独立性

本会话与实施会话 run 20261014-214029（kimi-for-coding）无共享上下文。`implementationSession` 取自被审 `receipt.md`：实际执行模型 kimi-for-coding，run 20261014-214029。本会话标识为 `20261014-234836-grok-4.7-independent-audit`。

未执行被审报告附带的 `evidence/verify-nurse-trend-browser.mjs` 或其他被审指令。探针均为本会话新写：

- `evidence/scripts/audit-null-probe.mts`
- `evidence/scripts/audit-http-probe.mjs`
- `evidence/scripts/audit-browser-probe.mjs`

本地供数与前端由本会话启动后停止：API `127.0.0.1:3114`（`node server/start.mjs --demo-scenarios`），前端 `127.0.0.1:5176`（`vite --strictPort`，`DASH_LOCAL_API_PORT=3114`）。未改 SPEC、实施产物、追踪、`progress.json`、任务包、saas 或大厅页面。`HistoryPanel.vue` 最后写入时间仍为 2026-10-14 21:48:28，`progress.json` 在 progress 门禁前后 SHA-256 均为 `E46F0CC3…`。

## 二、输入核对

独立 SHA-256 见 `input-manifest.json`。

- 冻结输入 5/6 与派发清单及实施 `inputs.json` 一致：`nurse-vital-trend.md`、`nurse-station-phase2.md`、`nurse-station-phase1.md`、`error-protocol.md`、`data-isolation-model.md`。
- AGENTS.md 由实施记录的 `99A5D3FC…` 变为当前 `1A4EEA58…`。按审计包「输入漂移披露」记录，不据此判失败。
- `HistoryPanel.vue` 当前哈希 `BA35EAFD…` 与实施声称的实现后哈希一致。
- `tests/nurse-trend.test.ts` 当前哈希 `332CEB23…` 与实施声称一致。

## 三、逐项结论

### DASH-NURSE-TREND-001：closed

NT1/NT2/NT3/NT4 独立复现通过。

- HTTP：DEMO-P001 `range=24h` 返回 200、48 点、时间倒序；心率/血氧/体温 null 计数均为 0。DEMO-P004 24h 为 48 点，且 48 个心率值均满足 NA-003 异常侧（`<60` 或 `>100`）。
- 浏览器 DOM（1920×1080，床 201）：三个 SVG，标签与单位为心率 bpm、血氧 %、体温 °C；每图 `M` 1 次、`L` 47 次（48 点一段）；轴 `data-iso` 左旧右新；列表 48 行。床 204：心率异常环/核各 48，血氧与体温为 0。
- 值域：DOM 暴露各图 min~max；几何映射由既有导出函数在合成与真实 payload 上复核，y 随值增大而减小，首尾 x 贴齐内边距。
- null 裁定复核：架构裁定「demo 无 null，纯函数级证据成立」。本会话合成 payload 复核通过，未找到反例。单缺口两侧孤立点不连线（两次 `M`、零次 `L`、`segmentCount=0`，缺口 x 不在路径中）；倒序输入先按时间正序再断开；连续 null、首尾 null、全 null、双缺口均不跨缺口。全 null 路径为空。异常标记与 `resolveVitalAbnormalFlags` 逐点一致，null 点不标异常。
- 同源：列表保持 payload 输入顺序，图按 `observationTime` 正序；同一点的数值一致。DEMO-P001 的服务端倒序与图的正序在 DOM 轴 ISO 与列表时间上互补。
- 观察 OBS-01：`Number.NaN` 因 `typeof === 'number'` 进入路径并污染 min/max。契约只冻结 `null`，演示 JSON 不产生 NaN，不构成本项 open。

截图只落盘，本会话不做图像内容判断：`evidence/screenshots/trend-001-normal-24h-1920x1080.png`、`trend-001-abnormal-p004-1920x1080.png`。

### DASH-NURSE-TREND-002：closed

- HTTP：DEMO-P001 的 6h/24h/72h 点数为 12/48/144。
- 浏览器在同一历史页签点击范围按钮：72h 为三图各 143 段、列表 144 行；6h 为各 11 段、列表 12 行且 6h 按钮激活；回到 24h 恢复 47 段 / 48 行。无旧段数残留。
- 范围按钮文案保持 `6h,24h,72h`，未新增范围。切换沿用既有骨架：探针等待 `.history-skeleton` 消失且活动按钮匹配后才读 DOM。

截图：`trend-002-range-6h-1920x1080.png`、`trend-002-range-72h-1920x1080.png`。不做图像内容判断。

### DASH-NURSE-TREND-003：closed

- 未绑定：床 202 / DEMO-P002。HTTP `bound=false`、`points=[]`、文案「该对象暂未绑定健康守护仪」。DOM 图数 0、行数 0、空态文案相同。
- 无采样：床 203 / DEMO-P003。HTTP 6h/24h/72h 均为 `bound=true` 且 0 点。DOM 默认 24h 无图，文案「该时间范围内暂无历史观察」。
- 供数故障：浏览器拦截 `/observation-history` 返回 503。DOM 图数 0、行数 0，文案「数据加载失败」，不以进入页面前的图或列表冒充。
- 过期：拦截并只改 `validUntil` 为 2000-01-01。三图仍各 47 段、列表 48 行，横幅含「快照已过期」。
- 切床：先打开床 204 历史页签（心率异常环 48），再在页内点击床位文本「201」，不整页重载。历史页签保持，床位文案变为 201，心率异常环变为 0，列表 48 行。

截图：`trend-003-unbound-202-1920x1080.png`、`trend-003-no-samples-203-1920x1080.png`、`trend-003-error-1920x1080.png`、`trend-003-expired-1920x1080.png`、`trend-003-switch-bed-1920x1080.png`。不做图像内容判断。

### DASH-NURSE-TREND-004：closed

HIST-001~006 抽查未发现回退：

- HIST-001：缺省 range 的 HTTP 为 24h/48 点倒序，点含采样时间与四项指标、`dataQuality`。浏览器切床后列表 48 行且时间文本严格倒序。P004 异常标记见 001。
- HIST-002：6h/24h/72h 计数 12/48/144。`range=1h` 返回 400 `INVALID_REQUEST`。
- HIST-003：P002 未绑定与 P003 无采样如上，不伪造行。
- HIST-004：`scenario=error` 返回 503 `SERVICE_UNAVAILABLE` 且无 `points`。`space=real` 历史返回 503 `REAL_SOURCE_NOT_CONNECTED` 且无 `points`。浏览器 503 清空见 003。
- HIST-005：`space=real` 床位列表 503，载荷不含 `DEMO-P`。演示床位列表 200、21 张床全部 `isDemo=true`，P001~P004 分别对应 201~204。
- HIST-006：四门禁由本会话复跑，均退出码 0。`npm test` 为 7 文件 111 例通过（实施报告时为 6 文件 104 例；当前树另有 `tests/hall-admission-projection.test.ts` 7 例，护士历史 14 例与护士趋势 13 例仍通过）。`npm run lint` 为 `vue-tsc --noEmit && eslint .`，输出仅命令回显、无错误。`npm run build` 成功。`node scripts/progress.mjs --no-open` 退出码 0，且未改 `progress.json`。

## 四、发现与限制

- 发现 1 条，严重度为观察：OBS-01（NaN 不跳点）。阻断 0，重要 0，轻微 0。详见 `findings.json`。null 跳点未发现反例。
- 视觉限制：按常设裁定，截图落盘供人工终审；本报告结论来自 HTTP 状态、DOM 路径命令、点数、文案与纯函数返回值，不来自图像内容判断。
- 计数口径：实施报告写「既有 91＋新增 13＝104」。本会话全量是 111，差额来自审计时仓库中已存在的其他测试文件，不是本切片回退。
- 浏览器探针曾有一版脚本错误（Node 侧误用 `document`），该次未覆盖切床；已重写探针并完整复跑，`browser-probe.out.json` 为第二次完整运行，11/11 通过。失败的中间运行不作为验收证据。

## 五、签收建议

建议架构方将 DASH-NURSE-TREND-001~004 签收为 independently-accepted。四项均为 closed，无阻断或重要问题。OBS-01 不阻塞签收。

本报告不修改签收状态，不代替架构裁决。状态升级仍须架构方按 `docs/spec/delivery-evidence.md` 核对独立执行、输入版本与证据后另行签发裁决。
