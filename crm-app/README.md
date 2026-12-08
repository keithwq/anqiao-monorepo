# 安樵 CRM · AI 商机系统 (`crm-app`)

独立部署的安樵内部 CRM 系统（与对外官网 `../WEB` 物理完全解耦），以**双向驱动 AI 商机引擎**和**销售简报优先体验**为核心：

1. **引擎 A（客户驱动）**：销售录入潜在/现有客户 → 毫秒级秒查本地标讯库 → 后台独立 Worker 定向深挖官方政务源 → 生成「AI 客户画像简报」（潜在客户给合作切入点，现有客户给二次挖掘潜力）→ 定期巡检异动推入每日早报。
2. **引擎 B（标讯驱动）**：插件化采集官方政务源（长三角优先扩全国）→ 四组正向关键词 + 负向噪音过滤 + 附件解析 → 生成「标讯简报卡」并沉淀甲方/乙方客户 → 每日汇编「每日商机早报」。
3. **平滑演进**：底层 `aq_*` 表结构已按完整 CRM（客户/别名/联系人/跟进记录/商机阶段漏斗/归属权限）一次性建齐；Phase 1 采用极简全团队共享模式零录入负担，后续无需重构直接开启私海防撞单与商机漏斗。

## 架构目录

- `prisma/schema.prisma`：统一 `aq_*` 领域模型（与同库旧 `crm_*` 表物理隔离）
- `src/adapters/`：统一 `SourceAdapter` 插件适配层（政采云 / 苏州 / 重庆 / 政务定向反查 / 预留商业 API 插槽）
- `src/worker/`：独立后台 Worker 进程与持久化任务队列（大盘采集、客户定向反查、附件解析、AI 简报、每日早报）
- `src/app/`：Next.js App Router 销售工作台（今日早报、标讯简报流 + 原文/附件抽屉、客户中心与画像简报、系统配置）
- `scripts/init-schema.ts`：纯增量安全建 `aq_*` 表脚本（绝不触碰同库其他业务表）
- `scripts/seed.ts`：初始化管理员账号、已确认的推荐关键词配置与分级插件信源
- `scripts/migrate-legacy.ts`：只读旧 `crm_*` 表的无损批量迁移脚本

## 运行命令

```bash
# 1. 安装依赖 & 生成 Prisma Client
npm install
npm run db:generate

# 2. 安全增量建表 & 初始化配置（可选迁移旧表数据）
npm run db:init
npm run db:seed
npm run db:migrate-legacy

# 3. 启动 Web 服务（默认 3020）与独立后台 Worker
npm run build
npm run start
npm run worker:daemon
```

## 默认测试账号

- 账号：`admin`
- 密码：`anqiao2026`（若由旧库迁移了其他账号，则保留原有密码）
