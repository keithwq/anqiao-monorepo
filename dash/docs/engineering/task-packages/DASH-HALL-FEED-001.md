# DASH-HALL-FEED-001：接通大厅 HTTP 供数

版本：v1.0。执行者：Antigravity 的 Gemini 3.8 Flash。状态：ready-to-send。冻结SPEC：[DASH-HALL-FEED-2026-10-13-v1.0](../../spec/hall-api-feed.md)，验收DASH-HALL-FEED-001~004。

## 结果与所有权

交付真实可运行的“前端页面→HTTP→本地后台合成供数”通路，真实请求明确未接入，服务失败不回退浏览器样本。不是另做资料审计或假装接通华为云MySQL。现有真实接口资料未知，当前工作不需要云账号、生产凭据或数据库密码。

先读适用AGENTS.md、冻结SPEC、现有大厅公共模块，声明假设，保留所有已有改动。业务可写：src/features/hall-overview/、src/App.vue、新增server/、tests/、package.json、package-lock.json、vite.config.ts、必要eslint/tsconfig配置，以及 `docs/reference/handoffs/DASH-HALL-FEED-001/<run-id>/` 证据目录。旧项目、SPEC/ADR/AGENTS/追踪/原审计及文档工具不改。你不是唯一工作者，不覆盖他人修改。

新增 `server/hall-api.mjs` 导出 `createHallApiServer({now, enableDemoScenarios})`（now可默认Date.now，enableDemoScenarios默认false），返回Node HTTP Server，导入不自动监听。`server/start.mjs` 负责显式启动和参数配置；使用内置模块，不接数据库或硬件云。公共测试在随机本地端口0上启动真实HTTP服务，避免固定端口冲突。

## 实施与检查

1. 读取inputs.json并核对相关输入。保存允许范围内实际代码/配置的可恢复内容快照与manifest，排除密钥和node_modules；共享代码变更仅报告受影响部分，不因无关文件变化停止整包。
2. 先写一个失败公共HTTP行为测试（demo200或real503不含snapshot），保存真正行为失败，再最小实现转绿；补拒绝、故障和provider集成测试，保留已有controller回归。不用安装错误或TODO代替红日志。
3. 将演示快照与场景移到本地服务，App改用HTTP provider；保留pure provider公共接口兼容，实际App无fallback。服务只监听127.0.0.1。
4. 新增 `dev:api=node server/start.mjs`；本地API默认127.0.0.1:3100，`DASH_LOCAL_API_PORT`允许开发者调整且校验为合法端口，端口冲突明确报错。`--demo-scenarios`仅启动参数开启测试场景。Vite dev与preview均代理 `/api/dash` 到同一本地目标，调整端口时代理配置同步。上述是本包的新配置约定，不是生产地址。
5. 实际启动两个终端：`npm run dev:api` 与 `npm run dev`；需要验证场景时 `npm run dev:api -- --demo-scenarios`。记录实际地址、后台stdout/stderr与退出码，提供独立HTTP响应及浏览器网络证据。停止由本次启动的进程后证明页面error，不停止其它项目服务。
6. 运行项目现有 `npm run lint` → `npm test` → `npm run build`，再 `npm run progress -- --no-open`。浏览器核查四项及两视口；保存脚本、实际断言输出、截图与网络响应，不只写“已通过”。安装/config等范围内工程细节自主完成。
7. 一个report.md列四项对账、改动清单、有效回归、红/绿日志、快照/启动方法和遗留项。交回证据目录，由用户自由选择独立审计模型和工具；实现者不自签审计，不再要求特定模型。

## 结束与阻断

四项实现/执行验证完成即结束，禁止追加与本包无关的设备维度、密码、护士台或生产部署。业务语义冲突、混源/越权或必要检查失败阻断相关项；常规措辞、可纠正引用和非关联变化集中处理，不再开全量资料审计。

真实接口资料后续到位时交回架构方冻结新适配器，不自行填生产URL、角色或表结构。保留前包已签收内容，独立审计针对本包变更与受影响HTTP/切源行为，集中一次列问题；达到限定用途的裁决即推进下一切片。
