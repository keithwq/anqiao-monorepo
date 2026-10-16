# DASH-HALL-OVERVIEW-001：实现首个大厅运营页面

版本：v1.0。执行者：Antigravity 的 Gemini 3.8 Flash。状态：ready-to-send。冻结 SPEC：[DASH-HALL-OPS-2026-10-12-v1.0](../../spec/hall-operations-overview.md)，验收 ID DASH-HALL-OVERVIEW-001~006。用户选择大厅运营概览优先；本包是业务界面实施，原准备包已由架构方签收限定用途并收尾。

## 可运行结果与所有权

目标：本地可打开的 Vue 大厅运营页面；演示聚合可见、真实未接入明确、失败/过期/切源状态可靠。不是再写一份后台映射报告。

先读 dash 及适用上级 AGENTS.md、冻结 SPEC 和本包，声明假设，保留全部现有改动。唯一业务可写范围：dash 的 src/、tests/、index.html、package.json、package-lock.json、tsconfig*.json、vite.config.*、eslint.config.*，以及本包的 `docs/reference/handoffs/DASH-HALL-OVERVIEW-001/<run-id>/` 证据目录。不改 siblings、不抄旧样本、不改 SPEC/ADR/AGENTS/追踪或文档生成脚本。

指定公共模块 `src/features/hall-overview/index.ts` 导出 controller/provider 契约；内部文件自行组织。`tests/hall-overview.test.ts` 从公共导出测试。隔离演示 fixture 和真实 not-connected provider，真实 provider 本轮没有外部请求/凭据/数据库；不写护士台/设备维度/密码功能。

## 实施步骤

1. 核对冻结文件与工作树。本包 inputs.json 绑定 SPEC/包/当前指示；治理更新遵照用户当前授权，不因历史准备包的旧 AGENTS 哈希不同重开准备审计。只暂停受语义冲突影响的工作。
2. 建立必要工程和测试工具，保留原 progress、progress:preview 脚本。写第一个公共接口行为测试（如40/24/12/4的聚合结果或切real无demo），保存真实失败输出，再最小实现转绿。工具安装错误不冒充行为失败；随后补必要边界和竞态测试。
3. 实现 SPEC 六项及页面，按既定状态/比例/来源契约展示；不为凑 UI 加随机数、趋势、个人信息或虚构实时接口。
4. 创建并实际运行以下脚本：dev=Vite 本机开发服务；lint=含 Vue/TS 类型检查的静态检查；test=Vitest 非 watch；build=类型检查与 Vite 构建；preview=本地构建预览。这些脚本当前尚不存在，是本包要求创建的产物。提供安装命令、实际脚本定义及版本/lockfile，不要求用户先处理工具配置。
5. 脚本建立后运行 `npm run lint` → `npm test` → `npm run build`。再用浏览器验证刷新、切源、空/错/过期态和1920×1080、1280×720视口；保存可复核截图与启动地址。原进度工具须仍能执行 `npm run progress -- --no-open`。
6. 交回代码文件清单、环境与实际命令、红/绿日志、计数、截图、本地启动方法、六项验收对账、遗留阻断/非阻断问题。报告最多一个 report.md 加必要原始日志/图片，不另生成多轮治理报告。

## 检查与停止条件

检查重点：公共契约、独立算例、坏数据校验、real不回退demo、旧回调不覆盖新来源、界面可读。优先这些有效行为证据，不写镜像实现的无效测试。

业务规则/来源真实性/权限的缺口交架构方裁决，执行者不私改冻结 SPEC。安装兼容性及文件组织等范围内工程细节自主完成。新事实影响契约时集中报告；文案小修、确定性引用/日志路径错误在本包内一起修正，不反复问用户或自发扩大为全项目审计。

达到六项实现与执行验证后结束，由用户交给独立 Kimi 一次集中审计。实现者只声明 implemented 并提供证据，不自签独立验收。真实源接入/后台鉴权/现场可读性仍为未验收，不据此阻塞本切片的演示功能交付，也不声称商业首版已完成。
