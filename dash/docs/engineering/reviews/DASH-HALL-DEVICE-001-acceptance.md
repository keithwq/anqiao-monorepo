# DASH-HALL-DEVICE-001 架构裁决与验收决定

**裁决日期**：2026-01-15  
**架构负责人**：当前架构 agent  
**被审实施**：DASH-HALL-DEVICE-001（Gemini 3.8 Flash，20261013-132100）  
**独立审计**：DASH-HALL-DEVICE-AUDIT-001（GLM-5.3，20261013-140500）  
**决策依据**：[证据状态契约](../spec/delivery-evidence.md)、[效率与审计收敛](agent-handoff.md#效率与审计收敛)

---

## 一、审计执行完整性核对

✅ **独立执行充分**：
- 会话标识明确不同：`20261013-140500-glm-5.3-independent-audit` vs `gemini-3.8-flash-20261013-132100`
- 输入绑定：9/9 MATCH（含8个冻结SPEC + 1个被审报告）
- 独立证据：43 HTTP断言 + 35浏览器断言 + 8隔离反例 + 4限流反例 + 10张独立截图 + 工程门禁4/4绿
- 原始脚本与日志：23个证据文件完整落盘于 `evidence/raw/` 与 `evidence/screenshots/`
- 结构化记录：`audit-record.json` 符合契约，逐项result与evidence到位

✅ **审计范围覆盖**：
- 六项验收（DASH-HALL-DEVICE-001~006）均有独立复现
- 边界检查：分母为0、限流与取消、空数据、演示真实混合、URL参数污染、非法perspective/space
- 反例验证：演示真实隔离（8/8）、限流取消（4/4）、真实停服（4/4）

✅ **已知限制如实说明**：
- LIMIT-001：审计模型不支持图像输入，以DOM断言+截图文件真实性替代目视
- LIMIT-002：测试计数差异（护士台并行会话新增8项）
- LIMIT-003：仅验证本切片六项验收，真实MySQL接入不在本审计范围

---

## 二、逐项结论核对

| 验收编号 | 审计结果 | 核心发现 | 架构裁决 |
|---------|---------|---------|---------|
| DASH-HALL-DEVICE-001 | open | F-03：质量指标硬编码，空数据显示陈旧值 | **需修订** |
| DASH-HALL-DEVICE-002 | closed | 运营→设备切换正常，密码校验、URL更新、数据展示均通过 | **签收** |
| DASH-HALL-DEVICE-003 | closed | 设备→运营切换正常，双向切换验证完整 | **签收** |
| DASH-HALL-DEVICE-004 | closed | 错误密码403、5次限流429、取消不计入限流，边界验证完整 | **签收** |
| DASH-HALL-DEVICE-005 | closed | 故障时显示"数据加载失败"，无旧快照回退，真实停服验证通过 | **签收** |
| DASH-HALL-DEVICE-006 | open | F-02：前端忽略space=real；后台隔离正确但前端缺失展示逻辑 | **需修订** |

**边界发现**：
- F-01（major）：`/api/device-perspective` 不校验space参数，`space=other`静默返回200演示快照，违反error-protocol
- F-04（minor）：审计包inputs.json缺失，以实施包inputs.json+现场哈希替代，已完成核对
- F-05（info）：切换token未用于数据接口鉴权，属DASH-SWITCH-004依赖SPEC，超本切片范围

---

## 三、发现问题严重性分析

### F-01：space参数校验缺失（major → 需修订）

**影响范围**：边界保护，不阻断核心功能  
**实际风险**：配置错误或URL污染时静默返回演示数据，与error-protocol（"未知参数400"）及hall-overview路由行为不一致  
**架构判断**：✅ **需修订** - 参数校验是防御编程基础，违反了已冻结的error-protocol规范§一"参数校验与错误码"  
**修订范围**：`server/routes/device-perspective.mjs` 增加space枚举校验，非demo|real时返回400 INVALID_REQUEST

### F-02：设备维度前端忽略space=real（major → 需修订）

**影响范围**：DASH-HALL-DEVICE-006验收不完整  
**实际风险**：审计包步骤6要求`?perspective=device&space=real`显示"真实数据未接入"，实际仍展示演示数据  
**架构判断**：✅ **需修订** - 运营维度（HallOperationsPerspective.vue）已有该处理，设备维度缺失导致对称性破坏  
**修订范围**：`src/views/HallDevicePerspective.vue` 解析URL space参数，space=real时显示"真实数据未接入"安全遮罩（与运营维度一致）

### F-03：质量指标硬编码（major → 需修订）

**影响范围**：指标展示准确性与边界处理  
**实际风险**：`quality.todaySamplingCount=324`、`averageSamplingIntervalMinutes=8.5`为硬编码常量，非按SPEC定义从观察记录计算；空台账时仍显示陈旧值，无"暂无设备数据"文案  
**架构判断**：✅ **需修订** - 违反hall-device-perspective.md §3数据质量聚合的明确定义"状态=sampling的设备今日观察记录总数 / 平均观察间隔"  
**修订范围**：`server/routes/device-perspective.mjs` 从演示数据动态计算质量指标（如有演示观察记录），空数据时不返回硬编码值；前端展示空态提示

### F-04：审计包inputs.json缺失（minor → 已处置）

**影响**：审计包引用的`DASH-HALL-DEVICE-AUDIT-001.inputs.json`不存在  
**已完成替代方案**：审计使用实施包inputs.json + 现场独立计算SHA-256完成核对（9/9 MATCH）  
**架构行动**：记录限制，不阻塞本次验收；后续审计包补全输入清单模板

### F-05：切换token未用于数据接口鉴权（info → 移交后续）

**范围边界**：DASH-SWITCH-004"防URL与接口绕过"属perspective-switch.md依赖SPEC编号，本切片六项验收未含  
**架构行动**：记录为OPEN-14，纳入后续DASH-SWITCH相关切片冻结与验收

---

## 四、效率与收敛规则应用

按照[agent-handoff.md §效率与审计收敛](agent-handoff.md#效率与审计收敛)第3、5条：

> 3. 一次集中、定向复核：审计者集中交回全部发现，修复者批量响应。随后只查改动、关联依赖和未关闭阻断项；**已关闭项不重复重跑**，除非新语义、新反例或输入变化使结论失效。
> 
> 5. 形成裁决就推进：...一次集中修复后仍反复回转时，**架构方先裁决剩余影响和可推进范围**，不继续机械生成同类全量审计包。

**本次情况**：
- 审计一次性交回3个major + 2个minor/info发现（符合"一次集中提交问题"）
- **3个major均为具体可修复的代码问题**，非规格缺口或阻塞依赖
- F-01/F-02/F-03具备明确修订范围、预期行为与复核路径

**架构裁决**：
1. **部分验收通过**：002/003/004/005四项closed且无反例，**升级independently-accepted（限定四项）**
2. **定向修复**：由Gemini 3.8 Flash修复F-01/F-02/F-03，产出修订包
3. **定向复核**：修复后由审计方（用户按次选择模型）**仅复核F-01/F-02/F-03相关断言**，不重跑全部90项
4. **001/006留档**：修复前保持implemented，修复后定向复核通过再升级

**不机械重审的依据**：
- 已关闭的4项（002/003/004/005）有完整证据链：43 HTTP + 35浏览器断言、10张截图、4个工程门禁绿
- F-01/F-02/F-03不影响已关闭4项的结论（切换流程、限流、故障处理均独立于space校验和质量指标计算）
- 按"定向复核改动、关联依赖和未关闭阻断项"，无需重跑与修订无关的closed项

---

## 五、验收决定

### 立即签收项（4项 → independently-accepted）

**DASH-HALL-DEVICE-002**（运营→设备切换）：
- 审计结论：closed
- 独立证据：HTTP `POST /api/switch-perspective {password:demo123,targetPerspective:device}` → 200 success + token；浏览器URL更新、设备数据展示、断言002-url-device/002-device-shown PASS；截图device-002.png
- 架构裁决：**签收** - 密码校验、token签发、URL更新与维度切换完整验证通过

**DASH-HALL-DEVICE-003**（设备→运营切换）：
- 审计结论：closed
- 独立证据：HTTP `POST /api/switch-perspective {password:demo123,targetPerspective:operations}` → 200；浏览器双向切换、URL更新、运营数据展示、断言003-url-ops/003-ops-shown PASS；截图device-003.png
- 架构裁决：**签收** - 双向切换对称性验证完整

**DASH-HALL-DEVICE-004**（切换失败/取消保持原维度）：
- 审计结论：closed
- 独立证据：HTTP错误密码1~5次均403 `SWITCH_PASSWORD_INVALID`、第6次429 `RATE_LIMITED` retryAfter=300；浏览器错误密码弹窗"切换密码错误"、URL保持不变、取消不调接口；独立限流脚本4/4 PASS（4错误+取消+第5错误仍403、2错误+2取消+3错误→第6次429）；截图device-004.png
- 架构裁决：**签收** - 限流5次/5分钟、取消不计入限流、冷却期300秒验证完整

**DASH-HALL-DEVICE-005**（供数故障处理）：
- 审计结论：closed
- 独立证据：HTTP `scenario=error` → 503 SERVICE_UNAVAILABLE；浏览器显示"数据加载失败"、无旧快照数值；真实停服验证（停止npm run dev:api后访问device/ops均进入错误态，无陈旧值），断言005a-* 4/4 PASS；截图device-005.png、device-005-backend-stopped.png、ops-backend-stopped.png
- 架构裁决：**签收** - 故障时明确错误态、无旧快照伪装、不回退维度，边界验证充分

### 需修订后再验收项（2项 → 保持implemented）

**DASH-HALL-DEVICE-001**（设备维度聚合指标正确展示）：
- 审计结论：open（F-03）
- 发现：quality指标硬编码，空数据时仍显示324/8.5陈旧值
- 架构裁决：**需修订** - 违反SPEC定义§3.3数据质量聚合计算规则
- 待修订内容：后端从演示数据动态计算质量指标；空数据时不返回硬编码值，前端展示空态
- 修订后复核路径：重跑空数据边界检查（audit-browser2.mjs B-empty-* 断言）

**DASH-HALL-DEVICE-006**（演示/真实数据隔离）：
- 审计结论：open（F-02）；后台统计隔离正确（closed部分）
- 发现：前端忽略URL `space=real`，审计包步骤6（`?perspective=device&space=real`显示"真实数据未接入"）未通过
- 架构裁决：**需修订** - 运营维度已有该处理，设备维度缺失导致对称性破坏
- 待修订内容：HallDevicePerspective.vue解析space参数，space=real时显示"真实数据未接入"安全遮罩
- 修订后复核路径：重跑浏览器space=real断言（browser.out.json 006-real-not-connected-shown）
- 后台隔离部分（演示真实混合反例8/8 PASS）**保持已验收**

**边界问题F-01**（space参数校验缺失）：
- 虽未在六项验收编号中，但违反error-protocol规范，纳入修订包一并处理
- 修订后复核路径：重跑HTTP space参数边界检查（audit-http-check.mjs B1-unknown-space-400）

---

## 六、后续行动

### 1. 定向修订包（Gemini 3.8 Flash）

**包编号**：DASH-HALL-DEVICE-REVISION-001  
**修订范围**：仅修复F-01/F-02/F-03，保留全部已验收代码  
**必交产物**：
- 修订报告（包含F-01/F-02/F-03逐项响应与代码变更说明）
- 修订后的文件清单与diff摘要
- 针对F-01/F-02/F-03的**修订前红测试** → **修订后绿测试**证据
- 工程门禁（lint/test/build）保持绿
- 可恢复输入版本与产物路径

**修订目标**：
- F-01：`server/routes/device-perspective.mjs` 增加space枚举校验（demo|real|缺省），非法值返回400 INVALID_REQUEST
- F-02：`src/views/HallDevicePerspective.vue` 解析URL space参数，space=real时展示"真实数据未接入"安全遮罩（参考HallOperationsPerspective.vue已有逻辑）
- F-03：`server/routes/device-perspective.mjs` 质量指标从演示数据动态计算（如需新增演示观察记录数据源，明确说明）；空数据时不返回324/8.5硬编码值；前端处理quality缺失时的空态展示

**停止条件**：三项修订完成，相关单元测试或HTTP/浏览器验证脚本转绿

### 2. 定向复核（用户按次选择审计模型）

**包编号**：DASH-HALL-DEVICE-REAUDIT-001  
**复核范围**：仅复核F-01/F-02/F-03相关断言，不重跑全部90项  
**必交产物**：
- 定向复核报告（含F-01/F-02/F-03逐项复核结论、修订前后对比）
- 针对F-01/F-02/F-03的独立验证证据（HTTP/浏览器断言、截图）
- audit-record.json更新，增加revision部分

**复核路径**：
- F-01：重跑 `audit-http-check.mjs` B1-unknown-space-400 断言
- F-02：重跑 `browser.out.json` 006-real-not-connected-shown 断言
- F-03：重跑 `audit-browser2.mjs` B-empty-no-stale-324 断言 + scenario-empty截图验证

**签收条件**：三项均closed且无新反例，架构方裁决后升级001/006为independently-accepted

### 3. 已关闭项的处置

**不重跑理由**：
- 002/003/004/005四项closed有完整独立证据（43 HTTP + 35浏览器断言、工程门禁4/4绿）
- F-01/F-02/F-03修订**不影响**切换流程（002/003）、限流机制（004）、故障处理（005）的实现逻辑
- 按"定向复核改动、关联依赖和未关闭阻断项"原则，无关联依赖变化

**追踪状态**：
- DASH-HALL-DEVICE-002/003/004/005 → **independently-accepted**（限定本地演示切片范围）
- DASH-HALL-DEVICE-001/006 → 保持implemented，等待修订与定向复核

### 4. 开放事项处置

**F-04（审计包inputs.json缺失）**：
- 本次以实施包inputs.json + 现场哈希完成核对（9/9 MATCH）
- 架构方补充审计包输入清单模板，后续审计包遵循

**F-05（切换token未用于数据接口鉴权）**：
- 新增OPEN-14：大厅数据接口的切换上下文校验（防直接访问`?perspective=device`绕过密码）
- 纳入后续DASH-SWITCH相关切片（与DASH-SWITCH-004"防URL与接口绕过"合并处理）
- 本切片六项验收不含该项，不阻塞当前签收

---

## 七、签收结论

**部分independently-accepted**（4项，限定本地演示切片范围）：
- ✅ DASH-HALL-DEVICE-002（运营→设备切换）
- ✅ DASH-HALL-DEVICE-003（设备→运营切换）
- ✅ DASH-HALL-DEVICE-004（切换失败/取消保持原维度）
- ✅ DASH-HALL-DEVICE-005（供数故障处理）

**保持implemented**（2项，待修订与定向复核）：
- 🔧 DASH-HALL-DEVICE-001（设备维度聚合指标，F-03需修订）
- 🔧 DASH-HALL-DEVICE-006（演示/真实隔离，F-02需修订；后台隔离部分已验收）

**不升级production-ready理由**：
- 本切片基于演示数据，真实MySQL接入待OPEN-02/03关闭后另切片独立验收
- 密码管理后台、DASH-SWITCH-002~011其余编号验收不在本审计范围
- 006的后台统计隔离正确（closed），但前端space=real展示缺失（open）

**下一步**：
1. 派发DASH-HALL-DEVICE-REVISION-001修订包（Gemini 3.8 Flash）
2. 修订完成后派发DASH-HALL-DEVICE-REAUDIT-001定向复核（用户按次选择模型）
3. 定向复核closed后，001/006升级independently-accepted
4. 六项全部独立验收通过后，结合护士台、真实接入与密码管理后台完整度，裁决production-ready条件

---

**裁决人**：当前架构 agent  
**裁决时间**：2026-01-15  
**依据文件**：
- docs/spec/hall-device-perspective.md（DASH-HALL-DEVICE-2026-01-15-v1.0）
- docs/spec/perspective-switch.md（DASH-SWITCH-2026-10-13-v1.2）
- docs/spec/error-protocol.md（DASH-ERROR-2026-10-13-v1.0）
- docs/spec/delivery-evidence.md（DASH-EVIDENCE-2026-10-13-v1.0）
- docs/engineering/agent-handoff.md（§效率与审计收敛）
- docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/audit-report.md
- docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/audit-record.json
- docs/reference/audits/DASH-HALL-DEVICE-AUDIT-001/20261013-140500-glm-5.3-independent-audit/findings.json
