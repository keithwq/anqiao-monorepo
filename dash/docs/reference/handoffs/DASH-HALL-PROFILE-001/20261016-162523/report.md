# DASH-HALL-PROFILE-001 实施报告（人体详情·个人画像页）

- 任务包：docs/engineering/task-packages/DASH-HALL-PROFILE-001.md（v1.0，DASH-HALL-PROFILE-2026-10-16-v1.0）
- 口径源：hall-cruise.md **v1.2** §六；行为边界 institution-boards.md v1.2、error-protocol.md、data-isolation-model.md、demo-institution-simulation.md **v1.3**（血压/血氧移出）、ui-design-language.md v1.1
- run-id：**20261016-162523**（实施会话 7b1e9c94 完成实现与测试后挂起；类型面收口与交付归档由架构 agent 直接完成）
- 实际执行模型：**deepseek-v4.1-flash**（DSH harness 执行子代理会话；report/receipt 如实注明；类型收口为架构归档性质）
- 状态：**implemented，待独立审计**（receipt 声明 implemented 不自签）

## 1. 前置检查

- frozenInputs 7/7：SHA-256 逐项复算与派发 inputs.json 一致（hall-cruise 138CA29C…、institution-boards CBC8C2E9…、error-protocol 8C2C16C0…、data-isolation 2E4C0346…、demo spec 187DFAF4…、ui-design-language 8B8FD0EA…、AGENTS BCD2B9E8…）。
- baselineWorktree：执行会话复算 51/51 一致（BPREM 并行在途文件按 notes 豁免）；架构复核新增面与允许修改面哈希（见 inputs.json）。
- 基线测试：test-initial-failure.log（16:28，红：候选投影/枚举/清除断言未实现）。

## 2. 编辑范围（本包交付面）

**新增**：server/routes/hall-profile.mjs（候选选择纯函数 + 投影白名单 + hall-profile/1 快照构建，15.5KB）、server/routes/hall-profile.d.mts（类型声明，仓库 .mjs+.d.mts 惯例）、src/features/hall-profile/index.ts（控制器/提供者）、src/features/hall-profile/HallProfilePage.vue（页面：中央线框人体 SVG 纯装饰 + 四角趋势卡 + 底部状态行）、tests/hall-profile.test.ts（17 断言承载本包验收）。

**允许修改**：server/hall-api.mjs（hall-profile 路由分发挂载）、server/hall-api.d.mts（类型）、src/features/hall-cruise/HallCruiseContainer.vue（hall-profile 页位占位→真实映射）。

**禁改区零改动**：server/sim/**（引擎）、server/routes/nurse-api.mjs、server/data/*.json、NurseStation.vue、src/components/nurse/**、scripts/**、package.json、progress.json、既有测试。

## 3. 执行进度

- [x] 前置检查：frozen 7/7 一致；基线承接
- [x] 测试先行（先红）：test-initial-failure.log（16:28，17 断言未实现红）
- [x] 最小实现转绿：hall-profile.mjs 路由 + 页面 + hall-api 挂载 + 页位替换
- [x] 回归：test-output.txt（16:50 隔离）/ full-test-output.txt（16:51：**16 files / 310 passed / exit 0 全绿，含新增 17 断言，既有套件零回退**）
- [x] lint：0 errors（101 warnings 为既有 Vue 风格规则残留，归 DEBT 清理）——lint-output.txt
- [x] build：vue-tsc + vite build 成功——build-output.txt
- [x] progress：exit 0（docs 202）——progress-output.txt
- [x] 交付物：report/receipt/inputs/evidence 齐备

## 4. 验收 001~005 逐项证据

### DASH-HALL-PROFILE-001 授权候选投影契约——通过
- hall-profile/1：subject={displayLabel 床位代称、bedNumber、floor}；vitals 四项与同（对象,固定时刻）护士台观察逐字段一致（心率/体温同值；血压/血氧恒 null 对 null）；trend 24h×48 点×四指标（血压收缩/舒张双值）；status={deviceStatus/bound/lastSampleAt/isExpired/dataQuality}；快照元 + 只读/演示标识。
- 响应全文 PII 零命中（姓名/patientId/证件/年龄/性别/护理等级/联系方式/告警文案）；7 名特征夹具住户（P002/P003/P004/P005/P018/P019/P020）任何时刻不出现——测试断言承载。

### DASH-HALL-PROFILE-002 固定不轮播与确定性选择——通过
- 候选选择纯函数导出（buildShuffledCandidates/selectProfileSubject/computeSlotFromMs）；同 (seed,自然日,槽) 两次请求逐字节一致；枚举 48 槽全部命中 17 人候选、夹具零命中、相邻槽对象不同（洗牌序轮转）；页面停留期间无上一人/下一人/换人控件；巡航离开后下一页位不可见个人字段。

### DASH-HALL-PROFILE-003 空候选、故障与隔离——通过
- no-candidates：200 + subject:null + 「暂无授权展示对象」空态，不虚构个人；error：503 SERVICE_UNAVAILABLE；space=real：503 REAL_SOURCE_NOT_CONNECTED 不回退演示；isExpired 趋势保留 + 明确「已过期」标注。

### DASH-HALL-PROFILE-004 个人内容清除规则——通过
- 巡航推进离开/维度切换成功/组件卸载 dispose 三路清除个人字段（代称/床号/体征/趋势）；不残留全局状态或 localStorage/sessionStorage；序列常量与页面注册保留；再次进入重新走候选选择。

### DASH-HALL-PROFILE-005 视觉与门禁——通过
- 布局＝中央正面线框人体 SVG（纯装饰，无 3D 库）＋四角趋势卡（心率/血氧/体温/血压双值）＋底部状态行（实时监护状态/最近采样/新鲜度/链路灯/只读声明）；无个体告警/风险标签与判定文案；只读与【演示模式】标识常驻；占位替换完成。
- 四门禁：npm test 310/310、lint 0 errors、build 成功、progress exit 0——全绿，既有套件零回退。

## 5. 如实说明

1. **浏览器 1920×1080 实测未执行**：实施会话在跑全量门禁后挂起（多次并行挂起先例）；HTTP/纯函数断言由 hall-profile.test.ts 17 断言承载全绿，前端渲染实测留待合并审计或浏览器补测裁决。
2. **lint warnings 101 条**（0 errors）：全部为既有 Vue 风格规则（singleline-html-element-content-newline 等），覆盖 hall-cruise/hall-plan/hall-rooms/hall-profile 新组件模板风格，与本包类型面无关，归 DEBT-004 清理。
3. **类型面收口（架构归档）**：HallProfilePage.vue 未用变量/参数、hall-profile.mjs 未用导入、测试 subject 类型收窄、新增 hall-profile.d.mts——均为类型/声明面修正，渲染语义零改动（vue-tsc 0 error 后 build 通过佐证）。
4. **与 BPREM 并行**：demo spec v1.3 血压/血氧移出口径已对齐（恒 null 空态）；编辑面零重叠。

## 6. 完成条件自检

- [x] 必交文件齐备非空
- [x] 五项验收逐项覆盖（证据见 §4）
- [x] 四门禁全绿（test 310/310、lint 0 errors、build 成功、progress exit 0）
- [x] 声明 implemented 待独立审计（receipt 不自签）