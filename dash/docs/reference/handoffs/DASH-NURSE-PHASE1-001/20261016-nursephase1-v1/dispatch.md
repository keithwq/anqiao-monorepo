# DASH-NURSE-PHASE1-001 派发文档

## 任务包元信息
- **任务包路径**：`docs/engineering/task-packages/DASH-NURSE-PHASE1-001.md`
- **SPEC 路径**：`docs/spec/hall-nurse-station.md`（第一阶段实体行与任务卡片）
- **run-id**：`20261016-nursephase1-v1`
- **执行者**：deepseek-v4.1-flash（用户已指定）
- **派发时刻**：2026-10-16T23:00:00+08:00

## 任务目标
实现护士台首页第一阶段功能：实体行（居民卡片 + 任务卡片） + 骨架屏 + 数据抓取器。

## 验收编号
- NURSE-001：ResidentCard 正确渲染所有字段
- NURSE-002：TaskCard 正确渲染所有字段
- NURSE-003：骨架屏在 loading 期间显示
- NURSE-004：数据抓取器正确调用 nurse-api
- NURSE-005：错误/空状态视觉占位符
- NURSE-006：新增测试用例覆盖护士台核心行为

## 排程约束（已满足）
- ✅ DASH-HALL-FEED-001~004：independently-accepted（hall-cruise 链已完成）

## 允许编辑的文件
**新增文件**（18 个）：
- `src/features/hall-nurse/index.ts`
- `src/features/hall-nurse/HallNurseView.vue`
- `src/features/hall-nurse/resident-card/ResidentCard.vue`
- `src/features/hall-nurse/resident-card/ResidentCardSkeleton.vue`
- `src/features/hall-nurse/task-card/TaskCard.vue`
- `src/features/hall-nurse/task-card/TaskCardSkeleton.vue`
- `src/features/hall-nurse/nurse-data-fetcher.ts`
- `src/features/hall-nurse/styles.css`
- `src/features/hall-cruise/styles.css`
- `src/features/hall-nurse-rooms/index.ts`
- `src/features/hall-nurse-rooms/HallNurseRoomsView.vue`
- `src/features/hall-nurse-rooms/room-card/RoomCard.vue`
- `src/features/hall-nurse-rooms/room-card/RoomCardSkeleton.vue`
- `src/features/hall-nurse-rooms/nurse-rooms-data-fetcher.ts`
- `src/features/hall-nurse-rooms/styles.css`
- 新增测试文件 `tests/hall-nurse-phase1.test.ts`

**允许编辑的现有文件**（3 个）：
- `src/features/hall-cruise/index.ts`：注册护士台页面
- `src/features/hall-cruise/controller.ts`：添加护士台路由
- `src/features/hall-cruise/HallCruiseContainer.vue`：集成护士台视图

## 禁止编辑的文件
- ❌ `server/routes/nurse-api.mjs`：行为零修改（哈希锚点：必须保持 FDEE60F2...12092B）
- ❌ `server/routes/nurse-api.d.mts`：仅允许补充类型声明，不得改变已有接口
- ❌ 其他 hall-* 功能模块（已通过审计）
- ❌ `docs/**`、`scripts/**`、`progress.json`
- ❌ `package.json`：零新增依赖

## inputs.json SHA-256 基线
执行者必须在实现前运行以下命令验证 inputs.json 完整性：

```bash
node scripts/verify-inputs.mjs docs/reference/handoffs/DASH-NURSE-PHASE1-001/20261016-nursephase1-v1/inputs.json
```

**任何哈希不匹配都必须停止并报告 BLOCKED**。

## 必交产物
1. ✅ **receipt.md**：声明 `implemented` 或 `BLOCKED`
2. ✅ **report.md**：6 项验收逐项证据
3. ✅ **test-output.txt**：`npm test` 完整输出
4. ✅ **lint-output.txt**：`npm run lint` 完整输出
5. ✅ **build-output.txt**：`npm run build` 完整输出
6. ✅ **progress-output.txt**：`npm run progress` 完整输出
7. ✅ **test-suite-results.json**：Jest 机器可读结果
8. ✅ **browser-assertions.json**：浏览器自动化断言记录
9. ✅ **inputs-verification.json & .log**：SHA-256 校验结果
10. ✅ **至少 12 张截图**：
    - 实体行正常渲染（居民卡片 + 任务卡片）
    - 骨架屏状态
    - 空状态占位符
    - 错误状态占位符
    - 护士台在巡航链中的集成

## 四道门禁（退出码必须全 0）
1. ✅ **lint**：`npm run lint` → exit 0
2. ✅ **test**：`npm test` → exit 0
3. ✅ **build**：`npm run build` → exit 0
4. ✅ **progress**：`npm run progress` → exit 0

## 执行引导

**工作目录**：`D:\Project\中科安樵\dash`

**入口文档**：`docs/AGENTS.md`

**派发文档**：`docs/reference/handoffs/DASH-NURSE-PHASE1-001/20261016-nursephase1-v1/dispatch.md`（本文档）

---

## 架构代理备注
- 本次派发执行模型由用户指定：**deepseek-v4.1-flash**
- 前置依赖已满足：DASH-HALL-FEED-001~004 全部 independently-accepted
- nurse-api.mjs 行为零修改约束：哈希锚点必须保持 FDEE60F2...12092B
- 若执行者报告 BLOCKED，架构代理将校验 blocker 合理性并决定是否修正 inputs.json 或重新派发
