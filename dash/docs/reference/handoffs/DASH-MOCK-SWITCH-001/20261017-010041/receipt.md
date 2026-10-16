# DASH-MOCK-SWITCH-001 实施收据

- 包版本：任务包 `DASH-MOCK-SWITCH-001.md`（执行会话内冻结；本包未改任务包文件）
- 口径版本：perspective-switch **v1.2**（DASH-SWITCH-2026-10-13-v1.2）＋ error-protocol **v1.0**（frozen）＋ mock-backend-phase1 **v1.0**（frozen）
- 实际执行模型：**deepseek-flash**（DSH harness 执行子代理会话，用户按次选择；中途未更换）
- run-id：`20261017-010041`
- 日期：2026-10-17（+08:00）
- 状态：**implemented（等待独立审计，不自签）**

## 一、哈希核对

执行前后复算 4 份冻结输入 SHA-256（逐项记录于 `inputs.json`）：任务包 `96DA6A5F…`、perspective-switch `1E6FFC0A…`、error-protocol `8C2C16C0…`、mock-backend-phase1 `6EA13134…`；输入文件零改动。交付物哈希：`src/api/mock-switch.ts` `648273B8…`（33,879 B）、`src/api/mock-switch.test.ts` `7D23732B…`（29,795 B）、`vite.config.ts` `249B42C6…`（871 B，仅 include 增量）。

## 二、执行范围

- 新增 Mock 端点 `switchDimension`（POST 语义，任务包 §三）＋ 限流状态机（5 次 / 5 分钟 / 冷却 300 秒）＋ 访问上下文（120 分钟、到期回落机构运营）＋ 路由守卫（DASH-SWITCH-004/006）＋ 响应序列闸门（007）＋ 失败空数据呈现（008）＋ 机构级密码策略声明（009）＋ 未配置密码（010）＋ 护士台入口白名单（011）。
- 纯 TypeScript，零新增依赖；不连真实后端/MySQL；不做真实密码加密（任务包 §八）。
- 唯一共享配置增量：`vite.config.ts` vitest `include` 追加 `'src/**/*.test.ts'`（否则任务包指定的测试路径不被收集）。

## 三、必交产物清单（齐备非空）

1. `src/api/mock-switch.ts`（含逐字保留的冻结 Mock 边界声明 + 机器可读 `MOCK_SWITCH_BOUNDARY`）✅
2. `src/api/mock-switch.test.ts`（12 用例＝10 个验收编号的 11 条断言 + 1 条存储落点边界回归）✅
3. `report.md`（覆盖映射、逐项证据、Mock 边界、需裁决口径、如实说明）✅
4. `receipt.md`（本文件）✅
5. `inputs.json`（输入/输出哈希、门禁命令与退出码）✅
6. `evidence/`：
   - `test-output.txt`（`npm test src/api/mock-switch.test.ts` → 1 file / **12 passed**，退出码 0）✅
   - `test-output-full.txt`（`npm test` 全量回归 → 19 files / **369 passed**，退出码 0）✅
   - `lint-output.txt`（`npm run lint` → **0 errors** / 93 warnings 均为其他 Vue 既有格式告警，退出码 0）✅
   - `build-output.txt`（`npm run build` → vue-tsc 通过 + vite build 成功，退出码 0）✅
   - `bundle-scan.txt`（dist 扫描 `demo123` → 0 命中：尚无视图引用本模块）✅
   - `git-status-dash.txt`、`vite-config.diff.txt`、`handoff-files.sha256.txt`（改动集与哈希）✅

## 四、声明

本包覆盖 DASH-SWITCH-002~011 全部 10 个验收编号（映射见 report §4）：成功/失败/未配置路径与错误协议映射、5 次/5 分钟限流与冷却、120 分钟到期回落、路由守卫与防绕过、唯一 contextId 与 `X-Switch-Context-Id`、requestId 序列闸门、失败不注入模拟值、机构级密码策略与密码零落盘、护士台入口白名单。三门禁（focused test / lint / build）与全量回归均退出码 0。`docs/spec/**`、`docs/traceability/**`、`package.json`、`server/**`、`src/` 其余文件零改动，未提交、未部署。

**声明 implemented，等待独立审计，不自签**。需架构方裁决：限流第 5 次/第 6 次返回 429 的口径（SPEC 字面 vs 任务包用例 3）、localStorage 跨刷新与文件头模板「刷新后重置」的冲突、`vite.config.ts` 共享测试 glob 增量（见 report §2）。

## 五、证据索引

- `report.md`：覆盖映射 + 逐项断言 + Mock 边界（代码/文档双层）+ 5 项口径假设 + 如实说明
- `evidence/test-output.txt` / `test-output-full.txt`：门禁与回归原始输出
- `evidence/lint-output.txt` / `build-output.txt`：静态检查与构建原始输出
- `evidence/bundle-scan.txt`：演示密码常量当前未进入构建产物（一旦接线即进入，S2 必须移除）
- `inputs.json`：冻结输入/交付物 SHA-256、门禁退出码、零改动声明

所有产物落盘于 `docs/reference/handoffs/DASH-MOCK-SWITCH-001/20261017-010041/`。
