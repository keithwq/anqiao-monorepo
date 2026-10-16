# DASH-MOCK-SWITCH-001 实施报告（维度切换密码流 Mock 后端）

- 任务包：`docs/engineering/task-packages/DASH-MOCK-SWITCH-001.md`（验收项覆盖 DASH-SWITCH-002~011，10 项）
- 口径源：`docs/spec/perspective-switch.md` **v1.2**（DASH-SWITCH-2026-10-13-v1.2，参数冻结）、`docs/spec/error-protocol.md` v1.0（frozen）、`docs/spec/mock-backend-phase1.md` v1.0 §3.1（frozen）
- run-id：**20261017-010041**
- 实际执行模型：**deepseek-flash**（DSH harness 执行子代理会话，用户按次选择；本报告与 receipt 如实注明）
- 状态：**implemented，待独立审计**（不自签、不改追踪签收状态）

## 1. 执行方式与前置检查

- 读取任务包全文、perspective-switch v1.2（line 50-60 冻结参数表）、error-protocol v1.0（错误码注册表）、mock-backend-phase1 v1.0 §3.1 后再编码。
- 复用既有演示服务口径核对：`server/routes/switch-perspective.mjs`（DASH-HALL-DEVICE 已实施）同样是「前 5 次 403、第 6 次 429」，本 Mock 与之保持一致（零改动该文件）。
- 输入哈希：4 份输入材料 SHA-256 见 `inputs.json`（未改动任何输入文件）。

## 2. 声明假设与需架构裁决的口径（5 项）

1. **限流第 5 次/第 6 次的响应码冲突（需裁决，未阻塞）**：SPEC line 54 与 §DASH-SWITCH-003 写「累计错误达 5 次后返回 429 RATE_LIMITED」，任务包 §五 用例 3 钉死「前 5 次为 `SWITCH_PASSWORD_INVALID`，第 6 次为 `RATE_LIMITED`」。**本包按任务包用例与既有演示服务口径实现**（第 5 次仍 403，第 6 次 429）。若架构方按 SPEC 字面要求第 5 次即 429，需回改本包并同步既有演示服务。
2. **冷却起点**：按 SPEC line 55「从最后一次错误计时」，`lockedUntil = 第 5 次错误时刻 + 300 秒`。因此触发那一次返回 `retryAfterSeconds = 300`（用例 3 断言），冷却期内后续请求返回递减的剩余秒数，冷却结束（`now >= lockedUntil`）即清零计数与锁定。
3. **「浏览器刷新后重置」与 localStorage 冲突（需裁决，未阻塞）**：任务包强制在文件头写「❌ 不持久化密码/权限（浏览器刷新后重置）」，但 SPEC §4.3/§4.4/§4.6 要求限流计数与上下文写入 localStorage，localStorage 跨 F5 存活。本包按 SPEC 用 localStorage（限流计数 + 上下文），并在代码文件头逐字保留冻结模板后追加「边界修正说明」如实标注该偏差；密码原文/权限/设备 token 一律不落盘。若要求刷新即清空，应改 sessionStorage（需架构方口径）。
4. **默认维度守卫放行**：`guardDimensionRoute` 对默认维度（机构运营）不要求切换上下文（初次加载/刷新/到期回落态，SPEC line 59）。反向切换的密码要求由 `switchDimension`「每次都要求密码」保证，Mock 不做后端防护（真实后端责任，见 §7）。
5. **测试收集路径**：任务包指定测试落在 `src/api/mock-switch.test.ts`，而仓库 vitest 原有 `include` 仅 `tests/**/*.test.ts`，该路径不会被收集。本包为此在共享门禁配置 `vite.config.ts` 增加一条 glob（`'src/**/*.test.ts'`，纯增量、不改既有条目），否则任务包指定门禁 `npm test src/api/mock-switch.test.ts` 无法执行。已登记于 `inputs.json`，请架构方确认该共享配置改动。

## 3. 编辑范围（2 新增 + 1 共享配置增量）

| 文件 | 变更 | 字节 |
| --- | --- | --- |
| `src/api/mock-switch.ts` | **新增**：Mock API 全文（文件头冻结边界声明 + 修正说明 + `MOCK_SWITCH_BOUNDARY` 机器可读声明 + 端点/守卫/闸门/策略/复位） | 33,879 B |
| `src/api/mock-switch.test.ts` | **新增**：12 个 `it`＝10 个验收编号（003 拆「密码错误」「限流」两条）＋ 1 条存储落点边界回归 | 29,795 B |
| `vite.config.ts` | vitest `include` 追加 `'src/**/*.test.ts'`（其余零改动） | 871 B |

零改动（如实声明）：`docs/spec/**`、`docs/traceability/**`、`package.json`、`server/**`、`src/` 其余文件（含 `src/components/PerspectiveSwitcher.vue`）、`tests/**`。

## 4. 验收覆盖映射（10 编号 ↔ 12 用例，其中 11 条承载验收断言）

| 验收编号 | 用例（`src/api/mock-switch.test.ts`） | 关键断言 |
| --- | --- | --- |
| DASH-SWITCH-002 | `DASH-SWITCH-002 正确密码切换到目标维度，双向切换均须再次输入密码` | 成功响应结构、`contextId` 正则 `^ctx-\d+-[a-z0-9]+$`、`expiresAt = now+120min`、双向切换各自要密码、上下文绑定目标维度 |
| DASH-SWITCH-003 | `…5 次错误触发限流…`（+「密码错误」用例） | 前 5 次 `SWITCH_PASSWORD_INVALID`(403)、第 6 次 `RATE_LIMITED`(429)+`retryAfterSeconds:300`、冷却期含正确密码持续拒绝且剩余秒数递减、冷却结束清零、5 分钟窗口外错误不再累计 |
| DASH-SWITCH-004 | `…未完成密码校验不得访问目标维度…` | 无上下文 → `SWITCH_PASSWORD_REQUIRED`(403)、校验通过后放行、清上下文立即回未授权（非「只隐藏按钮」）、上下文绑定单一维度、默认维度放行 |
| DASH-SWITCH-005 | `…每次成功返回唯一 contextId…` | 唯一性、`X-Switch-Context-Id` 携带、仅最新上下文生效、`requestId` 回传、Mock 不验证重放（边界断言） |
| DASH-SWITCH-006 | `…上下文 120 分钟到期…` | `+120min-1ms` 有效、`+120min` 到期、快照 `expired:true`+回落 `operations`+提示「会话已过期，请重新切换」、存储键被清除、守卫 401 `SWITCH_CONTEXT_EXPIRED` |
| DASH-SWITCH-007 | `…迟到的旧响应不得覆盖新维度…` | requestId 序列闸门丢弃迟到响应、端点回传 requestId、最新上下文/机构/维度保持准确 |
| DASH-SWITCH-008 | `…失败响应不注入任何模拟值…` | 三类失败态 `data: null`、失败体无 `data/metrics/series` 字段、限流态带冷却提示、Mock 边界（不连库/不存密码材料） |
| DASH-SWITCH-009 | `…机构级专用密码与范围回显…` | 机构级策略、提示「请输入机构管理员设置的切换密码」、成功回显机构、上下文绑定机构、**不验证** A/B 隔离（边界断言）、存储快照无密码原文 |
| DASH-SWITCH-010 | `…未配置切换密码阻止切换，不存在通用兜底密码…` | 空/全空白 → `SWITCH_PASSWORD_REQUIRED`(403)+文案、不计入限流、无上下文放行、5 个常见默认密码全拒 |
| DASH-SWITCH-011 | `…护士台不提供维度切换入口…` | `/nurse*`（含 query/hash）恒 `false`、`/hall*` 为 `true`、未识别路由白名单拒绝、护士台不依赖大厅切换上下文 |

另有 1 条非验收编号的**存储落点边界回归**：本仓库 vitest 为 node 环境（无 `localStorage`），上述验收断言默认落在模块内内存回落实现上；该用例注入 `localStorage` 替身后复验——落点判定为 `localStorage`、SPEC §4.3/§4.4/§4.6 的键位（`switch-context-id`/`-dimension`/`-expires-at`/`-institution-id` 与 `switch-attempts-${institutionId}`）确实被写入、限流记录只含计数与时间戳（无密码原文）、守卫从同一落点读取、复位只清本模块键（不误删其他模块数据）。

## 5. 门禁证据（原始输出已落盘）

| 命令 | 退出码 | 证据文件 | 结果 |
| --- | --- | --- | --- |
| `npm test src/api/mock-switch.test.ts` | 0 | `evidence/test-output.txt` | 1 file / **12 tests passed** |
| `npm run lint` | 0 | `evidence/lint-output.txt` | **0 errors** / 93 warnings（全部为其他 `.vue` 既有格式 warning；`mock-switch` 零命中） |
| `npm run build` | 0 | `evidence/build-output.txt` | `vue-tsc --noEmit` 通过 + `vite build` 成功（67 modules，`dist/assets/index-B00vxsPb.js` 226.04 kB） |
| `npm test`（全量回归） | 0 | `evidence/test-output-full.txt` | **19 files / 369 tests passed** |
| `Select-String dist/assets/*.js` 扫描 `demo123` / `switch-context-id` | — | `evidence/bundle-scan.txt` | 均 **0 命中**（本模块尚无视图引用，未进入构建产物）；阳性对照 `/api/switch-perspective` 1 命中，证明扫描有效 |

其余证据：`evidence/git-status-dash.txt`（改动集）、`evidence/vite-config.diff.txt`、`evidence/handoff-files.sha256.txt`（交付文件哈希）。

## 6. Mock 边界声明（代码 + 文档双层）

代码侧：`src/api/mock-switch.ts` 文件头逐字保留任务包 §六 / mock-backend-phase1 §二 的冻结声明块，紧随其后为「边界修正与补充声明」（含 §2 第 3 项偏差），并导出机器可读 `MOCK_SWITCH_BOUNDARY`（被测试断言）：

```
connectsRealMysql: false          storesPasswordMaterial: false
verifiesDeviceToken: false        verifiesInstitutionIsolation: false
verifiesContextReplay: false      enforcesBackendRouteProtection: false
refreshesStateOnReload: false     demoPasswordInBundle: true
replacementModule: 'src/api/real-switch.ts（S2 阶段，OPEN-02/03 关闭后）'
```

文档侧要点：
- **✅ 覆盖**：SPEC 冻结的限流阈值 5 次/5 分钟、冷却 300 秒、上下文 120 分钟、默认维度机构运营、`SWITCH_PASSWORD_INVALID`(403)/`SWITCH_PASSWORD_REQUIRED`(403)/`RATE_LIMITED`(429)/`SWITCH_CONTEXT_EXPIRED`(401) 与 error-protocol §一/§二 结构。
- **❌ 不覆盖（真实后端责任）**：MySQL/真实密码材料与 bcrypt/argon2、设备 token 校验、机构隔离校验、上下文真实性/跨会话重放校验、后端路由与接口防护、跨设备（多屏）上下文同步。
- **⚠️ 需 S2 清理**：演示密码常量 `MOCK_SWITCH_PASSWORD = 'demo123'` 属任务包 §4.1 冻结口径，一旦有视图引用本模块即进入前端构建产物，与 SPEC line 48「不在构建产物中保存密码」冲突。本包当前无视图引用（bundle 扫描 0 命中），但必须在 S2 接入真实后端时整体移除本模块引用。
- **替换契约**：仅改 import 路径（`@/api/mock-switch` → `@/api/real-switch`）；入参/出参字段、错误码、`requestId` 回传机制不变。

## 7. 如实说明（未做/不可做项）

1. **未做浏览器验证**：本包交付物是纯 TypeScript 模块，任务包未要求 UI 接线；`src/` 其余文件零改动，`PerspectiveSwitcher.vue` 仍调用既有 `/api/switch-perspective`。因此没有可目视的界面变化，浏览器实测对本包无新增证据价值。若架构方要求「Mock 接入大厅切换 UI」，属另一切片（需改 `PerspectiveSwitcher.vue` 的 fetch 目标），本包未越界实施。
2. **Mock 非后端防护**：DASH-SWITCH-004 的「后台返回 403」在真实语义上归后端；本包实现的是前端守卫（读持久化上下文）与 Mock 端点拒绝，代码与报告均已声明 `enforcesBackendRouteProtection: false`，不以 Mock 冒充后端验收通过。
3. **无计时器实现**：限流倒计时由前端负责（任务包 §4.3）；Mock 只提供权威剩余量 `retryAfterSeconds` 与 `getSwitchRateLimitState()`。
4. **共享配置改动**：`vite.config.ts` 的 include 增量为本包门禁所必需（§2 第 5 项），非业务代码，请架构方在接收时确认。
5. **状态口径**：仅声明 implemented；DASH-SWITCH-002~011 的 independently-accepted 需独立审计会话按冻结版本重跑并逐项 closed，本报告不构成审计。

## 8. 完成条件自检

- [x] 必交文件齐备非空：`report.md`、`receipt.md`、`inputs.json`、`evidence/`（8 件）
- [x] `src/api/mock-switch.ts` 含冻结 Mock 边界声明（逐字保留）+ 机器可读边界
- [x] `src/api/mock-switch.test.ts` 12 用例（11 条验收断言 + 1 条存储落点边界），覆盖全部 10 个验收编号
- [x] `npm test src/api/mock-switch.test.ts` 退出码 0（11/11）
- [x] `npm run lint` 退出码 0（0 errors）
- [x] `npm run build` 退出码 0
- [x] 全量回归 `npm test` 退出码 0（369/369）
- [x] 限流参数与 SPEC 一致（5 次 / 5 分钟 / 冷却 300 秒）；错误码取自 error-protocol 注册表，未新增 code
- [x] 未连接真实后端/MySQL，未改 SPEC/追踪状态，未提交

## 9. 建议下一步（交架构方裁决）

1. 裁决 §2 第 1 项（第 5 次 vs 第 6 次返回 429）与第 3 项（localStorage 跨刷新）口径。
2. 确认 `vite.config.ts` 的测试收集 glob 增量。
3. 按风险决定是否派发独立审计（建议聚焦：限流状态机边界、120 分钟到期回落、error-protocol 映射、Mock 边界不得冒充后端防护）。
4. 后续切片建议：把 `src/api/mock-switch.ts` 接入大厅切换 UI（`PerspectiveSwitcher.vue`），并让 `switch-context-id` 参与大厅数据请求；该接线会改变前端行为，需单独任务包。
