---
name: shangji-source-probing
description: >-
  Probe, classify, rate-limit, and onboard official Chinese government procurement
  source websites (.gov.cn / ZCYGov / GGZY / CCGP) for the Anqiao Shangji CRM
  system while filtering out commercial CAPTCHA/paywall aggregators. Use when
  adding new procurement sources, running or improving the source-discovery
  flywheel, diagnosing empty crawl results, or preventing CAPTCHA / anti-bot traps.
---

# 安樵商机系统：招投标源头站探查与防风控技能

本技能沉淀了安樵商机系统（`WEB/src/lib/shangji/`）在探查、识别、验证与接入全国招投标**官方源头网站**时的标准作业流程与避坑准则。

## 核心原则

1. **只接官方源头站，严禁依赖商业风控聚合站**
   - 商业站（`qianlima.com`、`bidcenter.com.cn`、`okcis.cn`、`jianyu360.com`、`chinabidding.cn` 等）对匿名访问高频触发人机验证且截断正文、无原始标书附件。
   - 所有来源域名必须经 `WEB/src/lib/shangji/source-policy.ts` 分类：
     - `gov`：`*.gov.cn` 或包含 `zfcg.` / `ccgp` / `ggzy` / `zcygov` —— 优先采集、自动解析附件、免人机校验；
     - `commercial`：命中 `COMMERCIAL_AGGREGATOR_MAP` —— 爬虫跳过详情抓取与附件回采，列表默认打开站内快照并提供 `🔍 搜官方原文`（`buildOfficialSearchUrl`）。
2. **绝不绕过或破解验证码**
   - 遇到人机验证或访问频次限制时，不得尝试打码或绕过；正确做法是切换官方政务公开接口、降低单域名并发、或通过多引擎礼貌轮换。
3. **单域名礼貌限速**
   - 所有 HTTP 详情请求与搜索请求必须经过 `WEB/src/lib/shangji/crawler/fetcher.ts` 的 `throttleHost(hostOrUrl, minDelayMs, jitterMs)`：同域名串行排队 + 随机抖动，不同域名可并发。

## 标准探查与接入流程

### 步骤 1：运行源头站协议探测脚本

使用内置探针脚本测试候选政务域名是否支持**政采云（ZCYGov）原生 JSON API**（零验证码、含结构化 `attachmentVO` 与 PDF/DOCX 附件直链）：

```bash
node WEB/.agents/skills/shangji-source-probing/scripts/probe-zcygov.mjs \
  https://www.zfcg.sh.gov.cn \
  https://www.ccgp-guangxi.gov.cn \
  https://candidate.gov.cn
```

- 若输出 `MATCH zcygov:`，可直接以 `zcygov:<origin>|<categoryCode>|<keywords>` 接入（优先同时接入采购公告 `ZcyAnnouncement3001`、中标成交 `ZcyAnnouncement3004`、采购合同 `ZcyAnnouncement3010`、采购意向 `ZcyAnnouncement10016`）。
- 若非政采云但为有效 `.gov.cn` 政务站，检查是否有公开 JSON 接口（如重庆 `ccgp-chongqing.gov.cn`、苏州 `ggzy.suzhou.gov.cn`）或使用官方站点定向监控协议 `bing:site:<host> ...`。

详细协议参数与已验证域名清单见 [verified-gov-protocols.md](./references/verified-gov-protocols.md)。

### 步骤 2：源头网站扩充飞轮（以中标单位反挖新源头站）

在 `WEB/src/lib/shangji/flywheel.ts` 中，源头网站发现必须坚持**双层架构**，确保即使外部搜索引擎限流也能稳定发现新政务源：

1. **第 1 层（本地政务域名图谱深挖，零延迟不限流）**：扫描 `crm_announcements` 中所有 `.gov.cn / zfcg / ccgp / ggzy` 链接及公告正文中引用的政务网址，减去 `crm_crawler_sources` 已收录域名。
2. **第 2 层（双引擎全网扩展反查）**：以重点中标单位为种子，调用 `fetchWebSearch("${company} 中标公示 政府", { excludeCommercial: true, preferGov: false })`（搜狗直出真实目标 URL + 360 搜索自动兜底）。
   - **重要避坑**：
     - 搜狗搜索支持 `<h3 a href>` 直接返回 `.gov.cn` 原始链接，但**不要**在搜狗查询词中强拼 `site:gov.cn`（会导致 0 结果），应使用 `中标公示 政府`；
     - 判断搜狗是否限流时，**必须检查 `<title>`**（如 `验证` / `访问受限`），**切勿**对整页 HTML 做 `html.includes("antispider")`（正常页面脚本中也包含该字符串）；
     - 360 搜索需读取 `a[data-mdurl]` 提取真实落地 URL，并检测 `<title>` 中的 `访问异常页面`。
3. **自动协议探测与接入**：对新发现的 `.gov.cn` 域名调用 `probeAndAdoptSourceSite()`，自动探测政采云 API，幂等写入 `crm_crawler_sources` 并触发后台首抓。

### 步骤 3：蛛丝马迹拿手机号飞轮（多跳线索交叉取号）

飞轮的另一大核心价值，是**通过多跳招投标蛛丝马迹合法获取中标单位负责人的真实手机号**（对应 `WEB/src/lib/shangji/contacts.ts` 与 `winner-scanner.ts`）：

1. **第 1 跳（本公告正文 + PDF/Word 合同与结果附件）**：
   - 优先扫描该中标单位名下最近 8 条公告的正文（每条窗口 ≥ 2800 字）与已解析的 `attachmentText`（招标结果明细表、采购合同乙方信息、中小企业声明函常载明项目联系人与手机号）。
   - 若本地公告/附件已拿到有效手机号或座机，立即短路返回，节省外部搜索配额。
2. **第 2 跳（跨项目/跨省飞轮反查补漏）**：
   - 若 A 项目公告未披露供应商电话，调用 `runFlywheel(companyName, { mode: "live" })` 反查该中标单位在全国其他省市/区县的历次中标与合同公告（区县级合同与单一来源公示往往完整保留乙方项目经理手机号）。
3. **第 3 跳（全网公开渠道 + 企业官网交叉验证）**：
   - 调用 `fetchWebSearch("${company} 联系电话 地址,${company} 官网 联系我们", { excludeCommercial: false, preferGov: false })`；注意此处必须放开企业官网与公开名录检索。
   - 若发现疑似企业官网，抓取一页文本交由 `extractContactsByAI` 提取官方热线/销售手机，并**严禁把采购人（甲方）或招标代理机构电话混入中标单位**。
4. **防风控与准确度红线**：
   - 只采公开披露信息，所有手机号/座机/邮箱/联系人必须标注 `source` 来源（如 `中标公告/附件`、`全网公开检索`、`官网(...)`）便于人工核验；
   - 外部检索单域名严格经 `throttleHost` 限流。

### 步骤 4：配置落库与验收

- 长期稳定官方源写入 `WEB/src/lib/shangji/crawler/presets.ts`，上线后调用 `POST /crm/shangji/api/sources` (`{"action":"seed_presets"}`) 同步。
- 飞轮发现的新站点可通过 `POST /crm/shangji/api/flywheel` (`{"action":"discover_sources","maxSeeds":5,"autoAdoptGov":true}`) 自动探测并入库。

### 验证标准

- 探针脚本返回 `HTTP 200` 且返回真实 `articleId` 或有效 `.gov.cn` 公告列表；
- 调用 `GET /crm/shangji/api/announcements?onlyGov=true` 返回新增官方源入库公告；
- `crm_crawler_sources` 中新增记录的 `lastStatus` 为 `success`，且不包含任何商业聚合站域名。
