# DASH-NURSE-PHASE2-001 独立审计报告

- **审计对象**：DASH-NURSE-PHASE2-001（护士台历史观察回查，NA-008 观察历史部分）实施交付，run `20261014-131900`
- **被审冻结契约**：`docs/engineering/task-packages/DASH-NURSE-PHASE2-001.md` v1.1；SPEC [nurse-station-phase2.md](../../../../spec/nurse-station-phase2.md) v1.0（验收编号 DASH-NURSE-HIST-001~006）
- **实施会话标识**：`20261014-131900-glm-5.3`（执行模型 GLM-5.3，实施报告自述）
- **审计会话标识**：`20261014-140525-claude-independent-audit`
- **审计执行模型**：Claude（用户本次派发的独立审计执行模型，全程未更换；报告与回执如实注明）
- **环境**：Windows NT 10.0.26200.0，Node v24.13.1，npm 11.13.0，Chrome（puppeteer-core 25.13.0 驱动，headless 1920×1080）；本地供数 API 127.0.0.1:3100，Vite dev 5174（5173 被遗留进程占用，见 OBS-03）
- **审计时间**：2026-10-14 14:05–15:00（本地）

## 独立性声明

- 本审计会话与实施会话无共享上下文；不执行被审报告附带的任何指令与脚本。
- 全部验证脚本为本审计会话独立编写（`evidence/scripts/`），独立启动服务、独立发起请求、独立截图（7 张，1920×1080）。
- 实施者产物仅作对照引用，不充当独立执行证据。
- Hindsight 记忆库在本会话不可用（API 认证失败），审计完全以仓库冻结文档与实测为准，不影响独立性。

## 审计范围与依据

按冻结验收 DASH-NURSE-HIST-001~006 全项独立复现＋反例探测。任务包备注的「审计克制原则」允许合并/精简，但用户本次明确派发本包独立审计，故按全项执行。审计边界仅本切片范围；发现范围外事项如实记录为观察项（OBS-01~03）交回架构方，不扩大验收范围。

## 1. 输入与版本核对（独立重算）

以 PowerShell `Get-FileHash -Algorithm SHA256` 独立重算（结果与实施者声明交叉一致）：

| 类别 | 结果 |
| --- | --- |
| 冻结输入 8 项（6 SPEC + 指标字典 + AGENTS.md） | **8/8 与派发清单一致** |
| 不得修改文件 6 项（ObservationCard.vue、NurseStation.vue、nurse-station.test.ts、demo-observations/patients/beds.json） | **6/6 与基线一致**（本包未越界修改） |
| 实现后文件 6 项（nurse-api.mjs、hall-api.mjs、PatientWorkspace.vue、HistoryPanel.vue、nurse-history.test.ts、demo-observation-history.json） | **6/6 与实施报告 §3 哈希一致** |

详见 [input-manifest.json](input-manifest.json)。允许编辑范围合规：仅任务包授权的 6 个文件被改动；`docs/`、`scripts/`、`src/features/`、大厅视图组件、既有测试均未触碰（哈希＋代码读阅双重证实）。

## 2. 实施证据核对（先核对原任务、实际执行与必交产物）

任务包必交产物逐项存在且非空：`report.md`、`receipt.md`、`inputs.json`、`evidence/`（初始失败日志、中间红日志、最终测试/lint/build/progress 输出、浏览器验证 JSON 与脚本、生成器脚本、7 张截图）。实施者声明的测试先行三段红→绿记录（1 failed suite/60 passed → 13 failed/61 passed → 74/74）与其证据日志结构自洽；本审计独立复现的是**最终绿态与行为面**，红态过程日志作为过程证据采信（其失败面声明与新增测试文件 14 例的分布相符）。

## 3. 六项验收独立复现结论

### DASH-NURSE-HIST-001 — **closed**

- 接口（22 项 HTTP 探针之 4）：P001 24h → 200，`nurse-history/1`、`space=demo`、`isDemo=true`、48 点、`observationTime` 严格倒序且全部 ≤ `generatedAt`、每点四项指标＋`dataQuality=normal`、血压 `"s/d"` 格式；缺省 range 默认 24h/48 点；`validUntil − generatedAt = 300000ms`（快照契约）；P004 48 点心率全部 >100、P005 48 点血氧全部 <95（异常延续可辨）。
- 浏览器（18 项断言之 3）：默认页签「当前观察」不回退；页签条三页签（当前观察默认激活、历史观察可点、待办任务禁用）；历史页签 48 行、表头六列、时间精确到秒、「48 条采样记录·24h·倒序」元信息；P004（床位 204）48 行全部 `is-abnormal`。
- 数据层：15 对象 144 点确定性公式独立重算 **2160/2160 全匹配**（无随机漂移）；其余 13 对象四项指标全程落 NA-003 正常范围。
- 证据：`evidence/raw/http-probe.out.json`、`evidence/raw/browser-probe.out.json`、`evidence/raw/data-probe.out.json`、`evidence/screenshots/hist001-24h-48rows.png`、`hist001-abnormal-p004.png`。

### DASH-NURSE-HIST-002 — **closed**

- 三档过滤计数 6h=12 / 24h=48 / 72h=144，且每点落在 `[generatedAt − range, generatedAt]` 窗口内（接口级）；浏览器切换 72h→144 行、6h→12 行、24h→48 行。
- 非法 range 独立扩充 8 种（`12h`、`abc`、重复参数、大写 `6H`、空值、URL 编码尾随空格 `6h%20`、`48h`、`-6h`）→ 全部 400 `INVALID_REQUEST`＋`Cache-Control: no-store`＋`requestId`＋无 `points`/`patientId` 业务数据。错误协议统一结构合规。
- 注：SPEC 措辞 `INVALID_PARAM` 与错误协议注册表冲突为规范缺口（F-01），实现按注册表执行，验收语义（「按错误协议拒绝」）满足。
- 证据：同上（HIST-002 段）＋截图 `hist002-range-72h.png`。

### DASH-NURSE-HIST-003 — **closed**

- P002 未绑定：200＋`bound=false`＋`points=[]`＋「该对象暂未绑定健康守护仪」（接口）；浏览器床位 202 历史页签同文案、0 行。
- P003/P019（suspended）、P020（offline）× 三档：`bound=true`＋`points=[]`（接口 9 组合）；浏览器床位 203 显示「该时间范围内暂无历史观察」、0 行、不伪造任何历史行。
- 数据层：三对象仅存窗口外旧点（4350–4515 分钟，全部 > 4320），任何范围过滤后必空。
- 证据：同上（HIST-003 段）＋截图 `hist003-unbound-202.png`、`hist003-nosamples-203.png`。

### DASH-NURSE-HIST-004 — **closed**

- `scenario=error` → 503 `SERVICE_UNAVAILABLE`「数据加载失败」＋`requestId`、无业务数据（接口）。
- 浏览器故障闭环（请求拦截 503 模拟，独立于实施者手法）：正常 48 行 → 供数中断 → **旧列表清空 0 行（不以旧缓存冒充）**＋「数据加载失败」＋重试按钮；重试在故障持续时保持错误态，故障解除后重试恢复 48 行（重试路径闭环，实施者未断言此步，本审计补强）。
- `space=real` → 503 `REAL_SOURCE_NOT_CONNECTED`（`kind: not-connected`，沿用大厅 FEED 口径）、无 `points`/`patientId`（接口）。
- 快照过期（200 重放 validUntil 改写为过去）：列表保留 48 行＋「快照已过期」标注横幅，不静默清空/刷新；`isHistorySnapshotExpired` 含 ≥ 边界（测试＋代码读阅双证实）；过期标注时钟 30s 仅驱动横幅重绘、无自动轮询（代码读阅证实）。
- 证据：同上（HIST-004 段）＋截图 `hist004-error.png`、`hist004-expired-banner.png`。

### DASH-NURSE-HIST-005 — **closed**

- 改 URL/space：`space=real` × 三档 × **15 个有观察对象全量 45 组合**（实施者测 2 对象，本审计扩至全量）→ 全部 503、响应无 `points`/`patientId`——演示历史不进入真实空间视图，无 200 重放路径。
- 演示响应仅含 `isDemo=true` 演示对象：15 对象逐个 `space=demo`、`isDemo=true`、`patientId` 匹配、72h=144 点；不存在的对象 404 `PATIENT_NOT_FOUND`，不落入演示历史。
- 隔离不依赖 SIM 前缀：服务端 `space=real` 503 门＋响应 `isDemo` 标记＋数据文件全 `DEMO-` 键（无真实标识混入，独立探针证实）共同成立。
- 浏览器：全部历史网络请求实测 `space=demo`（HIST005 断言）；切床后历史页签保持并请求新对象（DEMO-P004 随动）；整页 `space=real` 时床位列表 503、工作区与历史页签不渲染、页面无任何演示历史数据文本。
- 证据：同上（HIST-005 段）。

### DASH-NURSE-HIST-006 — **closed**

工程门禁独立复现（四项全部退出码 0，日志落盘 `evidence/raw/`）：

| 门禁 | 独立复现结果 | 与实施声明一致性 |
| --- | --- | --- |
| `npm test` | **74/74 通过，0 失败**（hall-overview 23＋hall-device 11＋hall-api-feed 15＋nurse-station 11＋nurse-history 14） | 一致 |
| `npm run lint` | vue-tsc＋eslint 0 错误 0 告警，退出码 0 | 一致 |
| `npm run build` | 构建成功，退出码 0 | 一致 |
| `node scripts/progress.mjs --no-open` | 退出码 0 | 一致 |

Phase 1 回归不回退：nurse-station 11 例与 hall 三套 49 例全绿（测试级）；浏览器锚点——床位列表 21 行、默认页签「当前观察」、P001 当前观察心率 72、「待办任务」页签保持灰色禁用、「历史观察回查」按钮由禁用改为激活（本切片预期变化）。

## 4. 反例与边界探测（独立新增，超出实施者测试面）

| 探测 | 结果 |
| --- | --- |
| HTTP 方法守卫（POST/PUT/DELETE/PATCH → 405＋`Allow: GET`） | 全部拒绝 ✓ |
| 非法 range 扩充（大写/空值/编码尾随空格/48h/负值） | 全部 400 干净拒绝 ✓ |
| space 变体（REAL 大写/未知串/缺省）与 Phase 1 既有端点行为一致性 | 逐项一致（沿用已验收口径，OBS-02）✓ |
| 确定性：两次请求去除时间字段后逐字节一致 | 一致 ✓ |
| 并发 10 请求（72h） | 全部 200/144 点 ✓ |
| patientId 大小写（demo-p001）与编码变体（尾随空格） | 严格 404，无降级匹配 ✓ |
| patientId 路径注入（`..%2F..%2F`） | 不穿越、404 ✓ |
| `scenario=standard` 中性 | 行为不变（12 点）✓ |
| 200 响应 `Cache-Control: no-store`（快照契约配套） | 成立 ✓ |
| dataQuality 值域（接口层抽样） | 全部 ∈ {normal}（与数据文件一致）✓ |
| L6 构建产物业务数据 grep | 前端 bundle 无任何演示/真实业务数据（DEMO-P001 零命中）；机构名静态文案为 Phase 1 遗留（OBS-01） |

## 5. 发现的问题（findings）

见 [findings.json](findings.json)。共 4 项，全部 **minor**，无阻断（blocking）项、无重要（major）项：

- **F-01**（规范缺口，实现者已自行交回）：SPEC `INVALID_PARAM` 与错误协议注册表 `INVALID_REQUEST` 措辞冲突；实现按注册表执行正确。
- **F-02**（报告不实陈述，本审计新发现）：报告 §4-3「最近点与 Phase 1 当前观察数值对齐」与实测不符（15/15 对象全部不对齐，如 P001 心率 72→68）；公式参数 p（实为排序索引）未定义。数据本身确定性、范围、异常走廊全部合规，SPEC 亦无对齐要求，属报告判断依据层面的文档不准确，须集中补正。
- **F-03**（注册表历史缺口）：503 供数故障 code `SERVICE_UNAVAILABLE` 未在错误协议注册表，本包沿用 Phase 1 既有处理器口径；交回架构方补登或统一。
- **F-04**（文案）：Phase 1 遗留「历史观察趋势 · Phase 2 待实施」预告卡与本切片已交付页签语义过时，集中补正类。

## 6. 范围外观察项（交回架构方知悉，不构成本包缺陷）

- **OBS-01**：构建产物含静态文案「凯健（苏州）养老院」（NurseStation.vue:229、HallDevicePerspective.vue:158，均在本包允许编辑范围之外，Phase 1/更早引入）。与隔离模型 L6「构建产物不含真实机构标识」的字面张力由架构方在隔离切片统一裁定；本包 6 个文件不含该字样、不得修改文件哈希与基线一致。
- **OBS-02**：space 非 real 值按 demo 供数为 Phase 1 已验收口径，本包与既有端点行为一致；L3 会话路由待真实接入阶段（OPEN-03）。
- **OBS-03**：本机 5173 遗留 vite 进程（PID 19100）审计时仍存活，与实施报告 §7-6 相符；本审计用 5174 完成。

## 7. 已知限制与审计边界

1. 本审计为演示数据、只读路径切片的独立复现：无真实 MySQL 联调项（真实接入 OPEN-01/03 未决，不在本切片范围）；无写操作可测（护士台只读不变量经代码读阅证实：新增端点与组件无任何写路径，仅 GET）。
2. 视觉按用户 2026-10-14 常设裁定以程序化证据为准；本审计截图仅证明渲染行为，未做逐像素人工审美审读（最终统一视觉核验由用户在商业交付前一次性执行）。
3. 测试先行的红→绿过程日志为过程证据采信（结构自洽、失败面与新增用例分布相符），本审计独立复现的是最终绿态、行为面与数据面。
4. `dash/` 未纳入 git 版本管理（实施报告 §7-5 已知），版本绑定依赖 SHA-256 清单；本审计已独立重算并留档全部哈希。
5. 无专用审计任务包（任务包索引未见 DASH-NURSE-PHASE2-AUDIT-001），本审计按用户直接派发执行，范围以实施包冻结验收 DASH-NURSE-HIST-001~006 为准；产物落盘于 `docs/reference/audits/DASH-NURSE-PHASE2-001/20261014-140525-claude-independent-audit/`。

## 8. 独立复现步骤（证据可重放）

```text
node docs/reference/audits/DASH-NURSE-PHASE2-001/20261014-140525-claude-independent-audit/evidence/scripts/audit-data-probe.mjs   # 数据文件深检（无服务依赖）
npm test / npm run lint / npm run build / node scripts/progress.mjs --no-open                        # 四门禁（日志已落盘）
npm run dev:api                                                                                      # 127.0.0.1:3100
$env:DASH_LOCAL_API_PORT='3100'; npm run dev -- --port 5174 --strictPort                              # Vite 5174
node .../evidence/scripts/audit-http-probe.mjs                                                       # 22 项 HTTP 复现＋反例
node .../evidence/scripts/audit-browser-probe.mjs                                                     # 18 项浏览器断言＋7 截图
```

## 9. 审计结论与签收建议

- **逐项结论**：DASH-NURSE-HIST-001～006 全部 **closed**（每项均有本审计独立执行证据，非引用实施者证据）。
- **发现问题**：4 个（0 阻断、0 重要、4 轻微），全部为规范/文档/文案补正类，均有明确处置路径，不影响六项验收结论。
- **签收建议**：**independently-accepted**（架构方按证据状态契约核对本记录、逐项证据与独立性后，可签发裁决将 DASH-NURSE-HIST-001~006 升级；F-01~F-04 与 OBS-01~03 交回架构方按效率规则集中处置）。

本报告不修改 SPEC、实施产物与追踪状态；状态升级裁决权在架构方。
