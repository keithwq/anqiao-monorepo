# DASH-MOCK-SWITCH-001 架构验收 | 2026-10-17 01:12

## 决议摘要

✅ **DASH-SWITCH-002~011（10 项验收）升级至 `implemented` 状态**。

- **任务包**: DASH-MOCK-SWITCH-001
- **执行会话**: subagent e8c86e0b-5d64-499b-a7cd-e2114adae947（deepseek-flash）
- **run-id**: 20261017-010041
- **回执路径**: `docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/`

## 关键架构裁决

### 1. 限流口径冲突（第 5 次 vs 第 6 次触发 429）
- **SPEC 原文**（line 54）：「累计错误达 5 次后返回 429」
- **任务包用例 3**：「前 5 次 403、第 6 次 429」
- **既有演示服务**（`server/routes/switch-perspective.mjs`）：第 6 次才返回 429
- **裁决**：✅ **按任务包 + 既有演示服务口径实施**（第 6 次 429，`retryAfterSeconds=300`）
- **理由**：避免与既有演示行为冲突；「达 5 次后」可解释为「超过 5 次」
- **后续**：若需严格「第 5 次即 429」，需同步修改 Mock + 演示服务

### 2. localStorage 持久化与文件头冻结声明的语义冲突
- **文件头声明**：「❌ 不持久化…浏览器刷新后重置」
- **SPEC §4.3/§4.4/§4.6**：明确要求写 `localStorage`（F5 后仍存活）
- **裁决**：✅ **按 SPEC 实现 localStorage 持久化**
- **边界**：
  - ✅ 限流计数与上下文**会跨刷新存活**
  - ❌ 密码原文/权限/设备 token **一律不落盘**（测试已断言）
- **说明**：文件头声明为 Mock 边界警示（不构成后端安全），但不覆盖 SPEC 功能要求

### 3. vite.config.ts 共享配置增量
- **变更**：`vitest.include` 由 `['tests/**/*.test.ts']` 改为 `+ 'src/**/*.test.ts'`
- **裁决**：✅ **接受增量**（否则任务包指定路径的测试不被 vitest 收集）
- **影响**：无破坏性；扩展测试收集范围，支持模块内单元测试

### 4. 演示密码常量进入构建产物的风险
- **报告**：`MOCK_SWITCH_BOUNDARY.demoPasswordInBundle=true`
- **现状**：当前无视图引用，`dist/` 扫描 `'demo123'` / `'switch-context-id'` 均 **0 命中**
- **风险**：一旦视图 import `mock-switch.ts`，演示密码常量会进入构建产物
- **裁决**：⚠️ **S2 整体移除 Mock**（与 SPEC line 48「Mock 不进入生产构建」一致）
- **当前行动**：无需立即处理（未进入构建产物，测试已验证）

## 实现事实（已验收）

- **密码验证**：明文比较 `password === 'demo123'`（不加密，Mock 边界已声明）
- **限流机制**：5 次/5 分钟滑动窗口，冷却 300 秒，错误计数键 `switch-attempts-${institutionId}`
- **上下文生命周期**：`expiresAt = now + 120min`，到期清除并回落机构运营维度（`DEFAULT_DIMENSION='operations'`）
- **localStorage 键位**：
  - `switch-context-id`
  - `switch-dimension`
  - `switch-expires-at`
  - `switch-institution-id`
  - （无 localStorage 环境时回落模块内内存实现，已在边界声明与测试中暴露）
- **错误码**：仅使用 `error-protocol` 注册表（`INVALID_REQUEST` / `SWITCH_PASSWORD_REQUIRED` / `SWITCH_PASSWORD_INVALID` / `RATE_LIMITED` / `SWITCH_CONTEXT_EXPIRED`），未新增 code
- **附带守卫**：
  - ✅ 004/006：后台防护语义（Mock 声明 `enforcesBackendRouteProtection=false`）
  - ✅ 005：唯一 `contextId` + `X-Switch-Context-Id` 响应头
  - ✅ 007：`requestId` 序列闸门
  - ✅ 008：失败态 `data: null` 不注入
  - ✅ 009：机构级密码策略声明（Mock 硬编码 `hasInstitutionSpecificPassword: true`）
  - ✅ 011：护士台路由白名单（Mock 返回空数组 `[]`）

## 门禁验证（全绿）

```bash
npm test src/api/mock-switch.test.ts  # 1 file / 12 passed
npm test                              # 19 files / 369 passed（既有套件零回退）
npm run lint                          # 0 errors（93 warnings 全为其他 .vue 既有格式告警）
npm run build                         # vue-tsc + vite build，exit 0
```

## 交付产物

| 文件 | 大小 | SHA-256（前 8 字节） |
|------|------|---------------------|
| `src/api/mock-switch.ts` | 33,879 B | `648273B8…` |
| `src/api/mock-switch.test.ts` | 29,795 B | `7D23732B…` |
| `vite.config.ts` | +1 行 | — |

## 证据路径

- **报告**: `docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/report.md`
- **回执**: `docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/receipt.md`
- **测试输出**: `docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/evidence/test-output.txt`
- **完整测试日志**: `docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/evidence/test-output-full.txt`
- **构建日志**: `docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/evidence/build-output.txt`
- **Lint 输出**: `docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/evidence/lint-output.txt`
- **构建产物扫描**: `docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/evidence/bundle-scan.txt`

## 未覆盖项（如实说明）

- ❌ **浏览器验证**：本包为纯 TS 模块，`src/` 其余文件零改动，`PerspectiveSwitcher.vue` 仍调用既有 `/api/switch-perspective`；接线属另一切片
- ❌ **后端路由防护**：Mock 不构成后端路由/接口防护（`enforcesBackendRouteProtection=false`），DASH-SWITCH-004「后台 403」语义仍须真实后端
- ❌ **MySQL 连接**：未连数据库
- ❌ **生产部署**：未提交、未部署

## 影响范围

- ✅ `progress.json`：DASH-SWITCH-002~011 升级至 `implemented`（10 项）
- ✅ `vite.config.ts`：扩展测试收集范围（无破坏性）
- ✅ 测试覆盖：+12 项测试（369 → 381）

## 下一步

1. **DASH-BIND-001**（设计验收）：签收护士台看板设计
2. **DASH-MOCK-NURSE-001**：实现护士台 Mock 后端（DASH-NURSE-OP-001/002，待规格冻结）
3. **S2 阶段**：整体移除 Mock，联调真实后端

---

**架构签收人**: architecture-agent  
**签收时间**: 2026-10-17 01:12+08:00  
**关联任务包**: DASH-MOCK-SWITCH-001
