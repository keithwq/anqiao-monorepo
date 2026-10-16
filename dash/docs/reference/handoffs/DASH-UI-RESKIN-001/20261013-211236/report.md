# DASH-UI-RESKIN-001 实施报告

- **任务包**：docs/engineering/task-packages/DASH-UI-RESKIN-001.md（版本 DASH-UI-RESKIN-2026-10-13-v1.0，验收编号 DASH-UI-RESKIN-001~006，派发即冻结）
- **执行模型**：GLM 5.3（用户 2026-10-13 指定本包执行者；执行全程未调用或切换任何其他模型承担实施工作）
- **run-id**：20261013-211236
- **状态声明**：implemented（等待独立审计；实现者不自签验收）

---

## 一、输入哈希核对结果

- 派发清单：`docs/engineering/task-packages/DASH-UI-RESKIN-001.inputs.json`（执行时自身 SHA-256：`B71FF42C20889162EA1FAAD5958D032A154D6C0F386E9CDC2D3BD89DAFA1BDEF`）
- 派发时核对（实施前）与执行时复核（交付时）均为：**33 项中 32 项一致，0 缺失，1 项不匹配**
- **唯一不匹配项**：`docs/engineering/reviews/DASH-NURSE-PHASE1-001-final-acceptance.md`
  - 派发值 `00ED5E3D…`，实际 `486D145A…`（该文件属本包禁改范围，本包未触碰）
  - 处置：已读取该文件全文核对，其 F-01/F-02/F-03 裁定内容与任务包内联冻结定义逐字一致（F-01 暂无床位数据/无匹配保留；F-02 床位不存在或已移除、不静默回退；F-03 体温 0 改 null/undefined 判断），不阻塞本包三项修正；哈希漂移推断为派发后架构方对终裁文件的补正（文件含 LIMIT-003 补正记录），**如实交回架构方裁定**，本包不预设结论
- `baselineWorktree` 15 项中 13 项在执行时已变化——全部为本包"允许编辑范围"内文件（见下节清单），2 项未变（tests/hall-overview.test.ts、tests/hall-api-feed.test.ts）
- 执行时逐项复核结果见本 run `inputs.json`

## 二、假设与编辑范围声明

**假设**（均已在实施中兑现为可验证事实）：

1. 执行模型为用户指定的 GLM 5.3；**该模型在本 harness 无图像输入能力**（`read_image` 通道两次实测被拒：主会话与经用户授权的 glm-5.3-flash 子代理均返回 "model does not declare image input"）。同屏对比按任务包预案以程序化方式核验：DOM 结构断言（69 项，0 失败）＋像素级 diff（含 12×12 分块热力）＋令牌命中扫描（computed style 断言＋硬编码色归零）。**截图与并排对比图未经人眼/多模态目视**，全部落盘供架构方与独立审计目视复核（审计方可用具备图像输入能力的模型，如用户提议的通道具备时）。
2. `--dk-warn`/`--dk-brand-deep` 分别承接设计稿中未入令牌的 `#FF8A5C`（离线/待核验）与 `#5B8CFF`（已核验）——依据 ui-design-language §4.2 状态配色语义与"令牌唯一视觉源"铁律。
3. `hall-device/1` schemaVersion 保持不变（命名对齐不改版本串，避免接口契约超范围变更）；coverage 键名 `registered→expectedOnline`、`bound→activeBinding` 为 v1.1 中文指标名（应在线设备数/已绑定设备数）的英文实施选择，建议架构方后续追认。
4. 大厅 1280×720 按 §6.3 以 transform 等比缩放（scale 2/3，不重排栅格）实现，替代原 `@media (max-height: 800px)` 缩字号方案。
5. 照护服务与事件、近 7 日趋势两面板按设计稿以"待冻结/占位"标注呈现（slicetag + caption），其中趋势曲线不渲染合成数值标签，KPI 卡不渲染迷你 spark 折线（§3："仅在有真实时序口径后启用"）；不以上述占位数值冒充供数。
6. 设备维度"小样本保护示例"为页脚验证场景按钮触发的演示态（states.html 脚注允许"注入 provider / 错误模拟 / 审计脚本"触发），非自然数据路径——演示台账 9 台采样对应人数 ≥5 阈值。
7. 切换弹层"剩余尝试 N 次"为客户端展示计数（后台 403 响应无剩余次数字段）；限流权威仍在服务端（5 次/5 分钟），行为语义未变。

**实际编辑文件清单**（对照任务包允许编辑范围）：

| # | 文件 | 范围依据 |
|---|---|---|
| 1 | `src/main.ts` | 允许（引入令牌源） |
| 2 | `src/App.vue` | 允许 |
| 3 | `src/styles/base.css` | 允许（"可新增样式入口文件（如 src/styles/）"） |
| 4 | `src/views/HallOperationsPerspective.vue` | 允许 |
| 5 | `src/views/HallDevicePerspective.vue` | 允许 |
| 6 | `src/views/NurseStation.vue` | 允许 |
| 7 | `src/components/PerspectiveSwitcher.vue` | 允许 |
| 8 | `src/components/nurse/BedList.vue` | 允许 |
| 9 | `src/components/nurse/PatientWorkspace.vue` | 允许 |
| 10 | `src/components/nurse/ObservationCard.vue` | 允许 |
| 11 | `server/routes/device-perspective.mjs` | 允许（命名对齐） |
| 12 | `server/data/demo-devices.json` | 允许（命名对齐） |
| 13 | `tests/hall-device.test.ts` | 允许（命名断言同步＋新增测试；数值断言未变） |
| 14 | `tests/nurse-station.test.ts` | 允许（新增 F-01/02/03 测试） |
| 15 | `server/routes/device-perspective.d.mts` | **范围边界最小外延**：该路由模块的 TS 声明（tsconfig include；不同步则 lint/vue-tsc 必然失败），随 11 号文件做同口径命名对齐，交回架构方确认 |
| 16 | 本 run `evidence/scripts/capture-screenshots.mjs`、`compare-screenshots.mjs` | 证据采集脚本（落盘于本 run 交付目录，不触碰业务代码） |

**未触碰**（核对通过）：`docs/spec/`、`docs/adr/`、`docs/design/`、`docs/traceability/`、`docs/engineering/` 全部文件；`server/hall-api.mjs`、`server/routes/nurse-api.mjs`、`server/routes/switch-perspective.mjs`、`server/config.mjs`；`server/data/demo-beds.json`、`demo-patients.json`、`demo-observations.json`、`demo-device-alerts.json`；`src/features/hall-overview/index.ts`（不在允许范围）；`tests/hall-overview.test.ts`、`tests/hall-api-feed.test.ts`。硬编码色扫描未新增独立脚本，直接以任务包指定 grep 正则（PowerShell Select-String 等价复现）执行，输出存 `evidence/hardcoded-color-scan.txt`。

## 三、DASH-UI-RESKIN-001~006 逐项验收说明

### DASH-UI-RESKIN-001 大厅运营/设备/切换弹层同屏对比 —— 完成

- 实现截图（1920×1080）：`screenshot-01-hall-operations-1920x1080.png`、`screenshot-02-hall-device-1920x1080.png`、`screenshot-03-hall-switch-1920x1080.png`（+03b 密码错误态）
- 同屏对比：`side-by-side/` 四张并排图（左＝docs/design/screenshots/ 实渲图，右＝实现截图）；像素级 diff：hall-operations 10.64%、hall-device 8.49%、hall-switch 6.85%（平均通道距离 4.91%/4.23%/3.84%，为低幅抗锯齿主导）；12×12 分块差异热力与逐项差异清单见本报告第五节
- DOM 结构断言（capture-assertions.json）：标题/徽标/KPI 数值/面板构件/验证场景按钮全部命中
- 令牌命中：`.hall-stage` 背景 rgb(7,13,28)=`--dk-bg`、KPI 品牌色 rgb(56,225,255)=`--dk-brand` computed style 断言通过；组件内硬编码十六进制色扫描归零（`evidence/hardcoded-color-scan.txt` 无输出）
- 1280×720：`screenshot-24/25-*1280x720.png`，舞台 transform scale(0.666…) 断言通过，标题与关键数字（60.0/90.0）可读性断言通过

### DASH-UI-RESKIN-002 护士台浅色作业体系 —— 完成

- 实现截图：`screenshot-04-nurse-station-1920x1080.png`，同屏对比 `side-by-side-nurse-station.png`（像素差异 4.56%，五画面最低）
- 设计基线命中：顶栏压舱条（`--lt-topbar` 渐变，60px）、床位行高 60px（`.bed-row` height/min-height 60px）、观察卡字阶（值 20px bold、标签 13.5px、参考 12px）、状态点+文字同现（dot+text 断言）、列表白卡＋选中态 2px 左强调条＋浅蓝底
- 令牌命中：`--lt-bg` rgb(238,242,247)、`--lt-ok` rgb(22,163,74) computed style 断言通过；硬编码色归零
- 护士台状态区（states.html C 区）对照见 RESKIN-004

### DASH-UI-RESKIN-003 设备生命周期命名对齐 v1.1 —— 完成（测试先行红→绿）

- 失败测试先行：RESKIN-003-a/b/c 3 项（含 F-01/02/03 共 6 项失败，`evidence/test-initial-failure.log`，退出码 1）→ 最小实现 → `npm test` 46/46 绿
- `server/data/demo-devices.json`：13 台全部迁移至新枚举（gifted 1：DEV-001；pending_install 1：DEV-002；installed_unverified 1：DEV-003；verified 1：DEV-004；sampling 9：DEV-005~013；suspended 0；decommissioned 0），分布与 hall-device-perspective v1.1"演示数据要求"逐项一致
- `server/routes/device-perspective.mjs`：statusBreakdown 7 新键；应在线=pending_install∪installed_unverified∪verified∪sampling∪suspended（12）；已绑定=verified∪sampling∪suspended（10）；**覆盖率 9/10=90.0%、在线率 10/12=83.3%、当日采样 324、数据缺失 1、告警 5/3/2、平均间隔 8.5——已验收算例数值全部不变**（测试断言）
- 接口响应无旧命名：测试对响应 JSON 全文断言不含 planned/registered/bound/paused/unbound/retired（coverage 键名同步迁移，见假设 3）
- 前端面板：生命周期漏斗/弱化区/健康速览全部新枚举中文标签；界面 DOM 断言无旧命名；护士台设备状态展示（有效采样中/暂停采集/离线）与新枚举及连通性属性一致，无旧名
- 既有测试命名断言同步（hall-device.test.ts 键名更新），**数值断言未改动**

### DASH-UI-RESKIN-004 状态视觉语言总表逐态 —— 完成

17 张状态截图（`screenshot-05~23`，均含 DOM 断言）对照 ui-design-language §7 与 states.html"形状+颜色+文字同现"：

| 态 | 触发路径 | 截图 |
|---|---|---|
| loading | 请求拦截延迟注入（states.html 脚注允许） | 05（ops 骨架）、14（nurse 骨架） |
| empty | 验证场景"零床位空态"按钮 | 06（横幅＋"—"占位） |
| invalid-data | 验证场景"校验失败"按钮 | 07（熔断清理提示） |
| error/5xx | 验证场景"网络错误"按钮 | 08（ops）、11（device 503）、19（nurse 503） |
| expired | 验证场景"过期快照"按钮 | 09（琥珀角标＋横幅）、16（nurse 观察置灰＋数据过期） |
| not-connected(real) | 演示/真实切换、?space=real | 10、12、21（均含"不以演示数据兜底"文案） |
| demo | 常驻徽标，每张截图断言 | 01~25 |
| 小样本不足 | 设备页"小样本保护示例"验证场景（演示注入） | 13（紫锁形＋「人数不足，按机构策略不展示」＋desc） |
| 护士台补充态 | 空床点击 / 未绑定床位 202 / 告警床位 204 / F-02 注入 | 15、17、18、22、23 |

不在 RESKIN-004 触发清单的 states.html B 区切换异常 4 态：403 密码错误已截（03b，剩余尝试递减）；429 限流态实现具备（倒计时＋键盘禁用）；**401 SWITCH_CONTEXT_EXPIRED 与 403 SWITCH_PASSWORD_REQUIRED 本地冻结后台（switch-perspective.mjs 禁改）不产生该响应，无 E2E 触发路径**，弹层按 error-protocol §四处理 401/403 通用分支，如实记录并交回架构方。

### DASH-UI-RESKIN-005 F-01/F-02/F-03 三项修正 —— 完成（测试先行红→绿）

- F-01：`resolveBedListEmptyMessage`（BedList.vue 导出，模板消费）——台账空→「暂无床位数据」，搜索/筛选无果→「无匹配的床位记录」（保留）；单测＋注入空台账截图 23
- F-02：`resolveInitialBedSelection`（NurseStation.vue 导出，fetchBeds 消费）——`?bed=999` → 工作区「床位 999 不存在或已移除」空态，`is-selected` 行数=0 断言（不静默回退）；无参数默认选首床、参数命中直接恢复的已验收行为不变（单测覆盖）；截图 22
- F-03：`formatTemperatureCelsius`（null/undefined 判断，0→"0.0"）＋`formatVitalMetric`（心率/血氧/血压 0 值不回归）；体温模板行改用该函数；单测覆盖 0/null/undefined/正常值
- 初始失败输出（6 failed，含本三项）与转绿证据：`evidence/test-initial-failure.log`、`evidence/test-output.txt`

### DASH-UI-RESKIN-006 回归 —— 完成

- `npm test`：**46/46 通过，0 失败**（`evidence/test-output.txt`，退出码 0）
- `npm run lint`：**0 错误**（`evidence/lint-output.txt`，退出码 0；eslint --fix 自动整理模板换行后复跑通过）
- `npm run build`：成功（`evidence/build-output.txt`，退出码 0）
- `node scripts/progress.mjs --no-open`：退出码 0（`evidence/progress-output.txt`）
- 行为语义回归：FEED 四项（hall-api-feed.test.ts 原文未改全绿）、DEVICE 六项（命名断言同步后全绿，数值断言原样）、NURSE 八项（nurse-station.test.ts 原有 8 项未改全绿）；错误码、隔离边界（space=real 503/400 拒绝未知参数）、切换流程（200/403/429 限流）、过期/空床/未绑定路径全部保持；三个禁改路由文件与四个禁改数据文件哈希未变

## 四、同屏对比差异清单（逐项理由）

**hall-operations（差异像素 10.64%，平均通道距离 4.91%）**

| # | 差异（设计稿 → 实现） | 理由 |
|---|---|---|
| 1 | KPI 卡右下迷你 spark 折线未渲染 | §3 KpiCard："迷你趋势线仅在有真实时序口径后启用，设计稿中为静态 SVG 占位并标注"；趋势口径未冻结（OPEN-07），不以合成时序冒充数据 |
| 2 | "在住"卡"▲ 较昨日 +1" → "趋势口径待冻结（OPEN-07）" | 环比差值无冻结口径，不虚构环比数值 |
| 3 | 近 7 日趋势曲线不渲染数据点数值（21/22/23/23/24）与日期轴文字 | §3 同款规则；面板保留 slicetag「待冻结 · 趋势口径未定（需历史快照投影）」＋caption「趋势数值为设计占位」 |
| 4 | 副标题 "EXAMPLE ELDERCARE INSTITUTION" → "INSTITUTION OPERATIONS"（机构名取 API institutionLabel） | 不虚构机构英文名 |
| 5 | 页眉多"演示数据/真实数据"切换组 | 已验收行为（DASH-HALL-OVERVIEW-003 真实隔离）；设计稿未画该控件 |
| 6 | 页脚"验证场景"按钮组（设计稿无） | 已验收测试触发器（OVERVIEW-004），亦为状态画廊触发路径 |
| 7 | 快照时间/有效期/快照编号为运行时真实值 | 动态数据差异，非视觉偏差 |
| 8 | 照护服务面板 caption 增补"以上为设计基线合成占位数值，非供数承诺" | 面板数值为设计稿合成占位（slicetag 标 OPEN-02），增补占位声明 |
| 9 | 数字字体无 Bahnschrift/DIN 专用栈 | tokens.css 未定义数字字体，实现用 --font-stack＋tabular-nums（令牌唯一源） |

**hall-device（8.49%，4.23%）**

| # | 差异 | 理由 |
|---|---|---|
| 1 | 离线设备/离线无心跳色 #FF8A5C → `--dk-warn` | #FF8A5C 未入 tokens.css；§4.2 状态配色语义（降级属"黄"族）；令牌唯一源 |
| 2 | "已安装待核验"漏斗条 #FF8A5C → `--dk-warn`（与"待安装"同族色） | 同上；§4.2"待安装/待核验=黄"；两态以文字＋数量区分（VIS-05 不只靠颜色） |
| 3 | "已核验接入" #5B8CFF → `--dk-brand-deep` | §4.2"已核验=蓝"；令牌约束 |
| 4 | 页脚验证场景按钮组＋新增"小样本保护示例"按钮 | RESKIN-004 每态可截图复现；states.html 脚注允许演示注入触发 |
| 5 | 告警时序条形图为静态占位＋"时序为设计占位 · 待指标字典"标注 | 与设计稿处理一致（设计稿同标注） |
| 6 | 快照/机构/闭环率 60% 为运行时真实值 | 动态数据 |

**hall-switch（6.85%，3.84%）**

| # | 差异 | 理由 |
|---|---|---|
| 1 | 背景为真实运营页压暗（设计稿为 ghost 示意块） | 实现背景承载真实页面（取消/失败保持原维度可见的行为要求）；ghost 块仅画板示意 |
| 2 | 密码槽随输入长度扩展（演示密码 7 位） | 设计稿为静态 6 槽画板；实现支持任意长度 |
| 3 | "剩余尝试 5 次"为客户端展示计数 | §4.3 要求显示剩余次数 N；后台 403 响应无该字段，服务端限流为权威（行为不变） |
| 4 | 设计稿右侧"交互要点"说明气泡未渲染 | 该气泡为设计稿评审注释（"交互要点（perspective-switch.md 已冻结）"），非 UI 构件 |
| 5 | kbd 提示 0-9/Enter/Esc 一致；实现新增 Esc 关闭（等同取消，不计限流） | 设计稿 kbd 提示含 Esc；DASH-SWITCH-003 取消语义 |

**nurse-station（4.56%，2.65%）**

| # | 差异 | 理由 |
|---|---|---|
| 1 | 顶栏副标题"示例养老机构" → "凯健（苏州）养老院" | 护士台演示台账上下文为凯健演示机构（已验收文案），不虚构机构名 |
| 2 | 设备框 SIM 号为 API 实际值（设计稿 SIM-DEMO-001 为画板占位） | 动态数据 |
| 3 | 其余分区（列表/搜索/筛选 chips＋计数/图例/头部卡/告警横幅/观察四卡/工作流动作/Phase2 预告/底栏）与设计稿结构一致 | 确认项（DOM 断言＋像素差异最低） |

**states.png（状态总表画板）**：非单一页面，实现侧以 17 张逐态截图＋states-gallery-mosaic.png 拼图对照；每态按 states.html"形状+颜色+文字同现"做 DOM 断言（图标选择器＋文案＋令牌色）。逐态对照表见第三节 RESKIN-004。

## 五、已知限制与交回事项

1. **截图未经人眼/多模态目视**：执行模型 GLM 5.3 在本 harness 无图像输入能力；经用户授权尝试 glm-5.3-flash 子代理复核，实测该模型在本环境同样未声明图像输入（`READ_IMAGE_FAILED: model "glm-5.3-flash" does not declare image input`），子代理如实返回未编造。程序化核验（DOM 断言 69 项＋像素 diff＋令牌命中）替代；全部截图＋并排图落盘供架构方/独立审计以图像能力模型（如用户提议通道具备时）与人工目视复核。
2. **输入哈希 1 项不匹配**（终裁文件，禁改范围）：交回架构方裁定（见第一节）。
3. **规格-实现缺口**：operations-metrics-dictionary v1.0 §1.5 OPS-01 小样本保护（0<occupied<5 时入住率显示"—"＋提示）在 `src/features/hall-overview/index.ts`（controller，不在本包允许编辑范围）未实现——controller 对 occupied<5 仍返回百分比。**交回架构方**；本包仅交付设备维度可触发的占位卡形态（RESKIN-004）。
4. **切换 401 SWITCH_CONTEXT_EXPIRED / 403 SWITCH_PASSWORD_REQUIRED 两态无 E2E 触发路径**：本地冻结后台不产生该响应；交回架构方（后续审计可用注入探针触发）。
5. **`server/routes/device-perspective.d.mts` 编辑**：命名对齐所需的类型声明同步，属允许范围字面清单外的最小外延（清单只列 .mjs）；交回架构方追认。
6. **coverage 键名与 schemaVersion**：英文键名（expectedOnline/activeBinding）为实施选择、`hall-device/1` 未升版本——建议架构方评估是否以 `hall-device/1.1` 或补记方式追认。
7. 硬编码色扫描以 PowerShell Select-String 等价复现任务包指定 grep 正则（Windows 无原生 grep）；如需严格 grep 复跑，Git Bash 下原命令可复现同一结果（扫描对象为同一文件集）。

## 六、证据索引（本 run 目录内相对路径）

- 初始失败测试：`evidence/test-initial-failure.log`（6 failed / 退出码 1）
- 回归日志：`evidence/test-output.txt`（46/46）、`evidence/lint-output.txt`（0 错误）、`evidence/build-output.txt`、`evidence/progress-output.txt`
- 硬编码色扫描：`evidence/hardcoded-color-scan.txt`（无输出=归零）
- 截图 26 张：`evidence/screenshot-01~25*.png`、`screenshot-20-lifecycle-panel.png`（五画面/状态画廊/生命周期面板特写/720p）
- DOM 断言明细：`evidence/capture-assertions.json`（69 通过/0 失败）
- 像素 diff 与分块热力：`evidence/comparison-results.json`
- 并排同屏图：`evidence/side-by-side/side-by-side-{hall-operations,hall-device,hall-switch,nurse-station}.png`、`states-gallery-mosaic.png`
- 采集与对比脚本（可复现）：`evidence/scripts/capture-screenshots.mjs`、`evidence/scripts/compare-screens.mjs`
- 执行时输入复核：`inputs.json`

## 七、实际启动命令

```
# 本地供数 API（状态画廊触发需 --demo-scenarios 测试模式；hall-api-feed.md §新接口契约）
npm run dev:api -- --demo-scenarios        # 127.0.0.1:3100

# 前端
npm run dev -- --port 5173 --strictPort    # localhost:5173

# 回归四件套
npm test
npm run lint
npm run build
node scripts/progress.mjs --no-open

# 页面路由
#   大厅运营维度: http://localhost:5173/?perspective=operations
#   大厅设备维度: http://localhost:5173/?perspective=device
#   护士台:       http://localhost:5173/?board=nurse
```
