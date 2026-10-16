# DASH-DEMO-BPREM-001 架构接收记录

日期：2026-10-16。核对会话：当前架构 agent。核对对象：`docs/reference/handoffs/DASH-DEMO-BPREM-001/20261016-145309/`。实施执行模型（report/receipt 注明）：**deepseek-v4.1-flash**（DSH harness 执行子代理会话，多轮收尾后由架构归档补齐交付文档）。

性质：架构接收核对，非独立审计；只允许挂接 implemented。

## 一、必交产物与门禁

report.md（108 行）/ receipt.md（60 行）/ inputs.json（执行后复算）/ evidence 10 件齐备非空：test-initial-failure.log（红，19 测试 11 失败）、lint-initial.log（草稿 TS 红）、**test-output.txt（15 files / 293 passed / exit 0 全绿）**、lint-output.txt / build-output.txt（exit 2 红——唯一失败点 tests/hall-profile.test.ts，为并行 DASH-HALL-PROFILE-001 会话测试先行红文件，非本包缺陷）、progress-output.txt（exit 0）、dry-run.sql（2.16MB，血压/血氧 token 0 命中，simVitals 2448 行守恒）+ dry-run-run.log + purge.sql + purge-run.log。

## 二、哈希与禁改区（架构会话独立复算）

- frozenInputs 8/8 与派发值一致（187DFAF4… 等 8 项全部匹配）。
- baselineWorktree 51 项：14 个预期变更文件已执行（架构独立复算新哈希与 inputs.json `changed(executed)` 逐项一致）；37 项禁改锚点中 **34 项与派发值一致**；**3 项并行漂移**（hall-api.mjs A484C99D…、hall-api.d.mts 649DFBE6…、HallCruiseContainer.vue 11DF9A69…，mtime 16:30–16:34 晚于派发 14:33）——归因并行 DASH-HALL-PROFILE-001 会话在其允许编辑面（路由挂载/页位映射）并发修改，**按受控并行豁免接受**（同 ROOMS/GEO 接收先例），不重基线、不判本包漂移。
- 新增面恰为允许范围：tests/demo-bprem.test.ts（19 断言）；其余零改动。

## 三、四项验收覆盖

- **001 数据清零**：17 名引擎住户当前观察与 6h/24h/72h 历史全部点恒 null、7 名夹具住户观察与历史全 null、P001 其余不变量保持（HR 区间/体温一位小数/无 NA-03/dataQuality）、确定性不变、missing 语义不变、事件类型恰为 {心率偏高、心率偏低、体温偏高}——test-output.txt 承载。
- **002 展示与协议语义**：血压双序列/血氧趋势空态（全 null、path=''、无可见段）；响应字段集合不变（bloodPressure/bloodOxygen 字段保留恒 null 契约向后兼容）；HTTP 端点空态断言全绿。**浏览器 1920×1080 实测未执行**（收尾会话多次运行环节异常终止）——HTTP 空态断言已由测试承载，前端 null 渲染留待合并审计或浏览器补测裁决，如实留档。
- **003 能力保留**：parseBloodPressure 文法、resolveVitalAbnormalFlags 血压/血氧阈值（NA-03）、血压双序列/血氧渲染路径、跳点不连线——注入夹具 4 项断言全绿。
- **004 共同库与门禁**：sim_vitals DDL 无三列、行集守恒 2448、dry-run SQL 零血压/血氧、purge 仅清演示行；progress exit 0；全量 lint/build 红归因 PROFILE（§一）。

## 四、如实留档（不阻断）

1. 全量 lint/build 红归因并行 PROFILE 红测试文件（非本包缺陷），PROFILE 交付后由架构全量复跑闭合。
2. 浏览器验证未执行，HTTP 空态断言承载，留待裁决。
3. 3 项禁改锚点并行漂移按豁免接受。
4. 云侧 purge/apply 未连库（凭据零落盘），本地 dry-run 构成 implemented 证据，云侧执行不阻塞。

## 五、结论

接收通过（含并行豁免与留档项），**DASH-DEMO-BPREM-001~004 挂接 implemented**（specVersion：任务包 DASH-DEMO-BPREM-2026-10-16-v1.1，frozenSpecs 对应 demo-institution-simulation.md v1.3）。全量门禁复跑与浏览器补测记录于 PROFILE 交付后。巡航链合并审计待命（覆盖 ROOMS/GEO/PROFILE/BPREM/DEBT，按并行模式证据特征归属甄别核对）。