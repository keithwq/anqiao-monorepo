# DASH-HALL-OVERVIEW-001 独立审计报告

- **被审产物**：[实施交付报告](../../handoffs/DASH-HALL-OVERVIEW-001/20261012-233925/report.md) 及同目录证据（源码、测试、日志、截图）
- **审计者**：独立审计 agent/LLM（Kimi 角色，本次由当前会话执行）
- **冻结版本**：SPEC DASH-HALL-OPS-2026-10-12-v1.0；实施包 DASH-HALL-OVERVIEW-001 v1.0
- **审计日期**：2026-10-13
- **审计方式**：独立复现 + 独立算例 + 独立无头浏览器行为验证；不用实现者报告替代复现

## 1. 审计范围与方法

依据 [交接协议 §独立审计必需证据](../../engineering/agent-handoff.md)，对本切片六项验收（DASH-HALL-OVERVIEW-001~006）做行为级复核。被审源码：

- `src/features/hall-overview/index.ts`（controller / demo / real provider）
- `src/App.vue`、`src/main.ts`、`index.html`
- `tests/hall-overview.test.ts`（14 项）
- 工程配置：`package.json`、`vite.config.ts`、`tsconfig.json`、`eslint.config.js`

实际执行（本轮独立重跑，非采信报告日志）：

| 命令 | 结果 |
| --- | --- |
| `npm run lint` | 退出码 0（vue-tsc --noEmit && eslint） |
| `npm test` | 14 passed |
| `npm run build` | 退出码 0（vite build） |
| `npm run progress -- --no-open` | 退出码 0，既有进度工具未破坏 |
| 无头 Chrome 行为验证 | 19 项断言，17 项通过；2 项 FAIL 经研判为审计脚本误报（见 §3） |

## 2. 六项验收逐项结论

### DASH-HALL-OVERVIEW-001 — closed

- 独立浏览器断言：标题“机构运营概览”、机构“示例养老机构”、来源徽标“演示来源 (合成)”、四卡 `40,24,12,4`、入住率 `60.0%` 全部命中。
- 敏感文本检查：页面出现“长者姓名/床号/风险排行/设备标识”字样，但全部位于页脚合规声明“不展示长者姓名、床号、风险排行或设备标识”一句内，属合规文案，非数据泄露。
- 无业务写按钮（登记/入住/退住/安排/办理/提交/保存均为 0 个）。

### DASH-HALL-OVERVIEW-002 — closed

- 40/24/12/4 → 0.6；0/0/0/0 → empty + null；和≠总数、负数、非整数、缺字段、未来快照、validUntil<generatedAt → invalid-data 且清空数值。由 14 项测试独立算例覆盖并通过。

### DASH-HALL-OVERVIEW-003 — closed

- 浏览器干净切换验证：`正常供数 → 未接入 → 正常供数`（无场景残留）。
- real provider 仅返回 `not-connected`，无网络/DB/凭据；real 失败进入 error 不回退 demo；空间不匹配（demo 响应用于 real 请求）→ invalid-data。
- 演示产物无旧样本、真实标识或客户台账（快照仅含合成机构名与 SIM 标识）。

### DASH-HALL-OVERVIEW-004 — closed

- 浏览器断言：零床位空态 `—`、invalid-data 熔断清值、error 面板、expired 横幅 + 保留 60.0% 历史值均命中。
- 有效快照到 validUntil 自动转 expired 并由单测（fake timers）覆盖。
- loading 由初始状态与切换时立即清值覆盖。

### DASH-HALL-OVERVIEW-005 — closed

- 慢 demo 响应迟到不覆盖新 real 状态、dispose 后回调无效、定时器清理，由针对性单测覆盖。

### DASH-HALL-OVERVIEW-006 — closed

- 1920×1080 与 1280×720 首屏均无滚动溢出（scrollWidth≤clientWidth、scrollHeight≤clientHeight）。
- 卡片数字 34px ≥ 32px 下限；Tab 聚焦到达“刷新”按钮。

## 3. 审计脚本误报说明（不构成缺陷）

- **R-01**：敏感文本正则误命中文档页脚合规声明，非数据泄露。
- **R-02**：切换回 demo 显示“快照已过期”，系审计脚本在切换前点击过“过期快照”场景按钮导致 `activeScenario` 残留，为脚本状态污染；干净切换验证通过。

## 4. 发现清单

### closed（不阻断切片签收）

- **C-01** progress 追踪显示 implemented=0 / accepted=0，未回填本切片为 implemented。属追踪层未更新，按交接协议由架构方对照证据回填，不构成实现缺陷。
- **C-02** 整个 dash 工作树（src、tests、package.json 等）均处于未跟踪状态（`git status` 显示 `?? ./`），无 Git 版本绑定。建议后续切片前纳入版本控制；不影响本切片内容正确性。
- **C-03** 演示 snapshotId 为 `SIM-INSTITUTION-001-${currentTime}`（毫秒时间戳拼接），同毫秒并发可能重复。演示用途不构成反例，提示真实快照应用服务端严格唯一 ID。

### open（非本切片缺陷，属后续切片）

- OPEN-02/03/04/05/07（真实 MySQL/身份联调）、OPEN-12/13（设备维度密码切换与管理，open-decisions.md 明确未冻结）均与本切片“真实未接入、无密码入口”边界一致。

## 5. 审计限制

- 截图文件因审计模型不支持图片输入无法直接目视，改用独立无头浏览器 DOM/文本/布局断言替代，覆盖相同状态与视口断言；真实大厅远距可读性按 SPEC 明确不属于本轮验收。
- 测试/构建通过不单独证明 UI 行为；本报告 §2 的 UI 行为由独立浏览器断言支撑。
- 真实后台 MySQL 聚合、鉴权联调、现场可读性未验证，属 OPEN 依赖，不作为本切片签收障碍。

## 6. 签收建议

**建议：按 [实施包](../../engineering/task-packages/DASH-HALL-OVERVIEW-001.md) 第 5 条“形成裁决就推进”签收本切片（实施状态 implemented）。** 六项验收全部独立复现通过，无阻断发现；遗留 C-01~C-03 由架构方在追踪/版本层回填，不重开审计。真实联调与密码切换待对应切片按新冻结 SPEC 重新验证。
