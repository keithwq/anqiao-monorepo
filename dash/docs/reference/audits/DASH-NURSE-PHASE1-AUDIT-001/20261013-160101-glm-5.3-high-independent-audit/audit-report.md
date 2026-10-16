# DASH-NURSE-PHASE1-AUDIT-001 独立审计报告

- **审计任务包**：`docs/engineering/task-packages/DASH-NURSE-PHASE1-AUDIT-001.md` v1.0（SHA-256 `C4C0B6B8…E21414`，核对一致）
- **审计会话标识**：`20261013-160101-glm-5.3-high-independent-audit`
- **实施会话标识**：`gemini-3.8-flash-20261013-140000`（取自被审实施报告；与本审计会话标识明确不同，本审计会话与实施会话无共享上下文）
- **审计执行模型**：GLM-5.3（High 档）
- **审计时间**：2026-10-13 16:01 ~ 16:35（UTC+8）
- **审计结论**：八项验收全部 `closed`；发现 3 项轻微问题（0 阻断 / 0 重要 / 3 轻微）；签收建议 `independently-accepted`（供架构方裁决）

---

## 一、独立性与输入哈希核对

### 独立性声明

- 本审计会话与实施会话（Gemini 3.8 Flash 20261013-140000）**无共享上下文**。
- **未执行被审报告附带的任何指令**：未运行实施者的 `scripts/verify-nurse-station.mjs`，未复制其实施证据目录的任何文件作为本次证据。实施者产物仅用于对照（例如演示数据结构对照）。
- 所有 HTTP 探针、浏览器探针、反例探针脚本均为本审计会话独立编写（存于 `evidence/scripts/`），截图均由本会话的探针在独立运行中生成。
- 未读取 `DASH-NURSE-PHASE1-AUDIT-001-dispatch.md`（避免指令混入），仅执行用户派发指令与冻结任务包。

### 输入哈希核对（执行前自行计算，Get-FileHash SHA-256）

| 冻结输入 | SHA-256 | 核对结果 |
|---|---|---|
| `docs/engineering/task-packages/DASH-NURSE-PHASE1-AUDIT-001.md` | `C4C0B6B8FB3F73C1D523F5CEEA989CDEA94D9D7CA7902842E58FED4E19E21414` | 与前一审计 run 的 manifest 一致 |
| `docs/spec/nurse-station-phase1.md` | `9FC2CC39558A9BB18D8DAE6AC3B8E2E195E9E3BAD81ED1F2C2032FDD4436839F` | 与实施报告声明一致 |
| `docs/engineering/task-packages/DASH-NURSE-PHASE1-001.md` | `AF69F7460056ACFC846B1553198DED0A1A14D3283DA230398C546B560B72F583` | 与实施报告声明一致 |
| `docs/reference/handoffs/DASH-NURSE-PHASE1-001/20261013-140000/report.md` | `23F6FD0B87D2B51AF8E84EA9214FB5BA4FD614151081707AF8CECCF2355D333D` | 与前一审计 run 的 manifest 一致 |
| `AGENTS.md` | `D0E1146EA9F61BC8D5F1D6F09E4AF4FE265319803A83F6522C0DA2589556883E` | 与实施报告声明一致 |

**偏差记录**：任务包引用的 `docs/engineering/task-packages/DASH-NURSE-PHASE1-AUDIT-001.inputs.json` 在审计执行时**不存在**（前一审计 run `20261013-154735-glm-5.3-high-independent-audit` 目录内有等价 manifest，但该 run 无报告与记录，视为未完成审计，本审计未触碰、原样保留）。本审计会话独立重算全部哈希并落盘 `input-manifest.json`。此为流程偏差而非业务失败，交回架构方知悉。

### 适用 AGENTS.md

已读取 `dash/AGENTS.md`（本轮确认边界与工作协议）。`D:\Project\中科安樵` 根目录及 dash 子目录下未发现其他上级 AGENTS.md（dash 为独立工作目录，父仓库中 dash 目录整体未纳入版本控制）。

---

## 二、审计环境与工具

| 项 | 值 |
|---|---|
| 操作系统 | Windows（PowerShell 执行） |
| Node / npm | v24.13.1 / 11.13.0 |
| 后台服务 | `npm run dev:api`（127.0.0.1:3100）、`npm run dev`（Vite，localhost:5173）——均由本审计会话独立启动、独立停止 |
| HTTP 验证 | 独立编写的 Node fetch 探针（`evidence/scripts/audit-http-probe.mjs`），40 项断言 |
| 浏览器验证 | 独立编写的 puppeteer-core + 本机 Chrome 无头探针（`evidence/scripts/audit-browser-probe.mjs`），视口 1920×1080，48 项断言 + 8 张截图 |
| 反例验证 | 独立编写的 `audit-counterexample-probe.mjs`（临时变更演示数据 + finally 字节级恢复 + SHA-256 复核） |
| 截图核验 | 执行模型无图像输入能力，以 `audit-screenshot-stats.mjs`（无头 Chrome canvas 逐像素采样）替代目视 |

---

## 三、独立复现步骤摘要

1. **启动服务**：后台启动 `npm run dev:api`（3100）与 `npm run dev`（5173），以 HTTP 200 确认两者就绪。
2. **独立 HTTP 验证**（40/40 断言通过，原始请求/响应落盘 `evidence/raw/http-*.json`）：
   - `GET /api/nurse/bed-list?space=demo` → 200，21 张床位，5 类状态分布齐全，全部 `isDemo=true`，姓名脱敏；
   - `GET /api/nurse/patient/DEMO-P001?space=demo` → 200，含姓名/性别/年龄/入住日期/护理等级/床位号；
   - `GET /api/nurse/patient/DEMO-P001/observations?space=demo` → 200，四项指标 + `SIM-DEMO-001` + 采样时间（ISO，服务端按 `minutesAgo` 现算）；
   - `GET /api/nurse/bed-list?space=real` → 503 `REAL_SOURCE_NOT_CONNECTED`；
   - 补充：P002（未绑定）、P003（过期 45 分钟）、P004（心率 105）、P005（血氧 93）、P020（离线）、`scenario=error`（503 `SERVICE_UNAVAILABLE`）、不存在对象（404 `PATIENT_NOT_FOUND`）。
3. **独立浏览器验证**（`/nurse`，1920×1080，43/43 断言通过）：
   - 001：21 条床位、绿/红/黄/灰圆点与空床标签齐全、搜索"205"过滤为 1 条、"有告警"筛选为 3 条；
   - 002：点击 201 后左侧高亮、右侧展示李XX/女/78岁/入住日期/护理等级、URL 更新 `?bed=201`；
   - 003：心率 72/血氧 98/体温 36.5/血压 120/80、采样时间精确到秒、`SIM-DEMO-001`、"实时"标签；204 心率 105 与 205 血氧 93% 均呈黄色异常标识（`is-abnormal`）；
   - 004：202 显示"该对象暂未绑定健康守护仪"，无观察指标卡片；
   - 005：203 显示"数据过期（HH:MM）"、卡片 `is-expired` 灰色、数据质量"已缺失/受限"；
   - 007：`/?board=nurse&space=real` 显示"数据加载失败"与"真实数据来源未接入 (REAL_SOURCE_NOT_CONNECTED)"，未回退演示床位；
   - 008：210 显示"床位 210 当前空床"，无对象信息与观察数据，入住登记按钮禁用占位。
4. **006 供数故障（outage 阶段，5/5 断言通过）**：按任务包方式**实际停止 `dev:api`**（taskkill 3100 监听进程），刷新 `/nurse` → 全屏"数据加载失败 (SERVICE_UNAVAILABLE)"、状态栏"供数服务：异常中断"、重试按钮存在、无床位列表回退；截图后重启 API 复验正常。
5. **反例与边界检查**（17/18 通过，1 项偏差即 F-01）：
   - 空数据：台账置 `[]` → API 200 + `beds=[]`，页面不崩溃，显示空态（文案偏差见 F-01）；
   - 演示/真实混合：追加 `isDemo=false` 床位 999 → API 与前端列表均不含该床位（21 条不变）；
   - URL 参数污染：`?board=nurse&foo=bar&baz=1` → 页面正常，未知参数被忽略；
   - 非法 bed 参数：`?bed=999` → 不崩溃，但无"床位不存在"提示、回退选中 201（见 F-02）；
   - 指标边界：心率 0/血氧 0/体温 0/血压 0/0 → 不崩溃，心率与血氧 0 值正常渲染并黄色异常；体温 0 渲染为"-"（见 F-03）；
   - **数据恢复**：全部反例变更在 finally 中按原始字节恢复，SHA-256 与变更前一致（`counterexample-results.json` 内含变更前后哈希对照），已二次独立复核。
6. **回归检查**（全部独立运行，日志落盘 `evidence/raw/`）：
   - `npm test`：4 套件 40/40 通过，0 失败（含护士台 8 项 + 已验收大厅 32 项），退出码 0；
   - `npm run lint`：0 错误 0 警告，退出码 0；
   - `npm run build`：构建成功（36 modules），退出码 0；
   - `npm run progress`：退出码 0。

---

## 四、八项验收逐项结论

| 编号 | 结论 | 关键独立证据 |
|---|---|---|
| DASH-NURSE-001 | **closed** | `http-bed-list.json`（200/21 床/5 类状态）、`browser-probe-results-main.json`（001 断言 17 项全过）、`nurse-001.png` |
| DASH-NURSE-002 | **closed** | `http-patient-detail.json`、浏览器断言（高亮/URL/详情字段）、`nurse-002.png` |
| DASH-NURSE-003 | **closed** | `http-observations.json` + P004/P005 异常对象、浏览器断言（四指标/秒级采样时间/SIM/实时标签/黄色异常）、`nurse-003.png` |
| DASH-NURSE-004 | **closed** | `http-observations-P002.json`（bound=false、null 值、提示语）、浏览器断言、`nurse-004.png` |
| DASH-NURSE-005 | **closed** | `http-observations-P003.json`（isExpired=true、≥30 分钟）、浏览器断言（过期文案/灰色卡片）、`nurse-005.png` |
| DASH-NURSE-006 | **closed** | 实停 API 复验（`browser-probe-results-outage.json` 5/5）、`http-bed-list-error.json`（503 SERVICE_UNAVAILABLE）、`nurse-006.png` |
| DASH-NURSE-007 | **closed** | `http-bed-list-real.json`（503 REAL_SOURCE_NOT_CONNECTED）、浏览器断言、CE-2 反例（isDemo=false 不混入）、`nurse-007.png` |
| DASH-NURSE-008 | **closed** | 浏览器断言（"床位 210 当前空床"/无对象信息/无观察数据/禁用占位按钮）、`nurse-008.png` |

**覆盖计数**：closed 8 / open 0 / probe_error 0。

---

## 五、发现的问题（findings）

详见 `findings.json`。共 3 项，均为轻微（minor），不阻断八项验收：

| ID | 严重度 | 关联验收 | 摘要 |
|---|---|---|---|
| F-01 | minor | DASH-NURSE-001 | 空数据反例空态文案为"无匹配的床位记录"，与 SPEC 错误处理规定的"暂无床位数据"不一致（不崩溃） |
| F-02 | minor | DASH-NURSE-002 | `?bed=999` 无"床位不存在"提示，静默回退选中第一张床位（SPEC 未定义该路径，仅审计任务包反例清单有此期望） |
| F-03 | minor | DASH-NURSE-003 | 体温 0 因 falsy 判断渲染为"-"而非 0（心率/血氧 0 值渲染正常且黄色异常标识正常） |

**其他观察（不计入 findings，交架构方知悉）**：
- SPEC NA-002 提到"切换床位时提示'切换床位将清空当前工作区'（首版无未保存状态，保留交互）"，实现无此提示。八项验收的 Then 子句不含该提示，本审计不据此判定 open，但该交互是否保留属规范歧义，建议架构方裁定。
- 实施报告称演示台账"21 张床位"，其中分布为 12 有观察 + 3 告警 + 2 无数据（suspended）+ 1 离线 + 2 空床，另有 1 张未绑定床位（202，deviceStatus=null）。SPEC 表格要求"在住+无数据 2 / 离线 1 / 空床 2"且未单列"未绑定"；实际数据 21 张（SPEC 最低 20 张）覆盖了 SPEC 要求的全部 5 类状态且未绑定对象为 DASH-NURSE-004 验收所必需，视为满足。
- `npm run build` 会重写 `dist/` 构建产物目录；该目录为可再生产物，任务包要求独立运行 build，属预期副作用。

---

## 六、证据索引

```
20261013-160101-glm-5.3-high-independent-audit/
├── audit-report.md                 本报告
├── audit-record.json               结构化审计记录（8 项 closed + 证据引用）
├── findings.json                   3 项轻微问题
├── input-manifest.json             输入哈希 manifest（本会话独立计算）
└── evidence/
    ├── scripts/                    4 个独立探针脚本（本会话编写）
    │   ├── audit-http-probe.mjs
    │   ├── audit-browser-probe.mjs
    │   ├── audit-counterexample-probe.mjs
    │   └── audit-screenshot-stats.mjs
    ├── raw/
    │   ├── http-bed-list.json              床位列表原始请求/响应（200）
    │   ├── http-patient-detail.json        对象详情（200）
    │   ├── http-observations.json          观察数据（200）
    │   ├── http-bed-list-real.json         真实空间（503）
    │   ├── http-observations-P002.json     未绑定对象观察
    │   ├── http-observations-P003.json     过期对象观察
    │   ├── http-observations-P004.json     心率 105 异常对象
    │   ├── http-observations-P005.json     血氧 93% 异常对象
    │   ├── http-observations-P020.json     离线设备对象
    │   ├── http-bed-list-error.json        scenario=error（503）
    │   ├── http-observations-error.json    scenario=error（503）
    │   ├── http-patient-unknown.json       不存在对象（404）
    │   ├── http-probe-results.json         HTTP 断言汇总（40/40）
    │   ├── browser-probe-results-main.json 浏览器断言汇总（43/43）
    │   ├── browser-probe-results-outage.json 006 故障态断言（5/5）
    │   ├── counterexample-results.json     反例结果（17/18 + 恢复哈希复核）
    │   ├── screenshot-pixel-stats.json     截图像素核验（8 张全 1920×1080、互不相同、非空白）
    │   ├── test-output.txt                 npm test 日志（40/40，退出码 0）
    │   ├── lint-output.txt                  npm run lint 日志（退出码 0）
    │   ├── build-output.txt                npm run build 日志（退出码 0）
    │   └── progress-output.txt             npm run progress 日志（退出码 0）
    └── screenshots/
        └── nurse-001.png ~ nurse-008.png   8 张独立截图（1920×1080，本会话探针生成）
```

---

## 七、已知限制与审计边界

1. **截图未实际目视**：本执行模型（GLM-5.3）无图像输入能力，无法直接查看 PNG。替代措施：截图由本会话探针在 DOM 断言通过的时点生成（断言覆盖各截图应含的关键文案与元素类），并以无头 Chrome canvas 逐像素采样核验尺寸（全部 1920×1080）、互不相同（8 个唯一 SHA-256）与非空白（色彩桶 119–256，亮度分布与页面类型相符：故障/隔离态显著更暗更简单）。依证据契约如实声明：**截图未经人眼/多模态目视**。
2. **反例数据变更**：审计任务包反例要求临时修改演示数据。所有变更均在本会话脚本内以 try/finally 字节级恢复，并以 SHA-256 前后对照确认与审计前完全一致；未触碰实施产物与追踪文件。
3. **`?bed=999` 期望来源**：任务包反例清单期望"床位不存在"，冻结 SPEC 本身未定义该路径；本审计按任务包反例记录为 F-02 并交架构方裁定，不单方面扩大验收口径。
4. **审计边界**：仅验证本切片 8 项验收与任务包反例清单，不扩大到 NA-004+ 及其他未交付功能；不修改 SPEC、追踪状态或实施产物。
5. **既有产物保留**：前一审计 run `20261013-154735-glm-5.3-high-independent-audit`（仅含 inputs.json 与空 evidence 目录，无报告/记录）原样保留，未读取其内容作为证据、未改动。
6. **服务清理**：审计结束时已停止 3100 与 5173 两个开发服务并确认端口释放。

---

## 八、复现命令（供架构方抽查）

```bash
# 服务
npm run dev:api          # 127.0.0.1:3100
npm run dev              # localhost:5173

# 本审计探针（在 dash 仓库根目录执行）
node docs/reference/audits/DASH-NURSE-PHASE1-AUDIT-001/20261013-160101-glm-5.3-high-independent-audit/evidence/scripts/audit-http-probe.mjs
node docs/reference/audits/DASH-NURSE-PHASE1-AUDIT-001/20261013-160101-glm-5.3-high-independent-audit/evidence/scripts/audit-browser-probe.mjs main
# 停止 dev:api 后执行：
node docs/reference/audits/DASH-NURSE-PHASE1-AUDIT-001/20261013-160101-glm-5.3-high-independent-audit/evidence/scripts/audit-browser-probe.mjs outage
node docs/reference/audits/DASH-NURSE-PHASE1-AUDIT-001/20261013-160101-glm-5.3-high-independent-audit/evidence/scripts/audit-counterexample-probe.mjs
node docs/reference/audits/DASH-NURSE-PHASE1-AUDIT-001/20261013-160101-glm-5.3-high-independent-audit/evidence/scripts/audit-screenshot-stats.mjs
```

---

## 九、签收建议

**independently-accepted**（供架构方裁决）。

- 八项验收在独立复现（HTTP + 浏览器 + 反例 + 回归）下全部通过，无阻断、无重要问题；
- 3 项轻微问题（F-01 空态文案、F-02 非法 bed 参数回退、F-03 体温 0 渲染）建议集中一次裁定/修正，不单独触发重审；
- 1 项流程偏差（任务包级审计输入 manifest 文件缺失，本会话已以 run 内 manifest 补齐）建议架构方补正归档位置；
- 最终状态升级（追踪 `auditRecord` / `acceptanceDecision`）由架构方按 `docs/spec/delivery-evidence.md` 执行，本审计不修改追踪。
