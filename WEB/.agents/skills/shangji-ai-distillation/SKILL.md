---
name: shangji-ai-distillation
description: >-
  Run and maintain AI LLM intelligence distillation, keyword-driven PDF/DOCX/XLSX
  attachment crawling and text extraction, supplier phone extraction, and
  keyword-segmented winner database building for the Anqiao Shangji CRM system.
  Use when implementing or tuning keyword-triggered attachment extraction, AI
  announcement briefs, winner business profiles, contact extraction prompts, or
  Prisma-safe LLM output parsing.
---

# 安樵商机系统：AI 大模型识别、附件穿透抓取与中标库构建技能

本技能沉淀了安樵商机系统（`WEB/src/lib/shangji/`）中「**用户输入关键词 → 穿透附件抓取 → AI 大模型识别提炼有效信息 → 沉淀为带电话与中标项目的中标单位库**」的完整技术规范与避坑准则。

## 核心工作流：关键词驱动的附件穿透抓取 + AI 识别

当用户点选或输入任意关键词（如 `长期护理险`、`长护险`、`毫米波雷达`、`跌倒监测`、`适老化改造`）时，系统必须按以下 4 步闭环运作，而非只停留在标题或原始材料堆砌：

### 1. 穿透附件抓取（PDF / Word / Excel 全文入库）

核心模块：`WEB/src/lib/shangji/attachments.ts`

- **多通道提取附件链接**：
  - 政采云详情接口优先合并 `data.attachmentVO`（`domain + fileId`）与正文 HTML 中的 `<a href>` 文档链接（`extractZcyAttachmentVO` + `extractAttachmentLinksFromHtml`）；
  - 重庆/苏州/通用官方 HTML 站通过详情页解析抽取 `.pdf / .docx / .xlsx / .txt / .csv` 链接；
  - 商业聚合站（`isCommercialAggregatorUrl`）自动跳过，不浪费请求配额。
- **关键词定向优先补采**：
  - 当用户输入关键词检索或建库时，调用 `backfillAttachmentsBatch(batchSize, priorityKeywords)`（接口 `POST /crm/shangji/api/announcements/attachments`），优先把命中当前关键词且 `attachmentText IS NULL` 的历史公告附件下载并解析入库。
- **解析器工程红线**：
  - PDF 解析必须直接 `await import("pdf-parse/lib/pdf-parse.js")`（绕过 `pdf-parse/index.js` 默认读取测试文件的历史 bug），并配套 `WEB/src/types/pdf-parse.d.ts`；
  - `.docx` 使用 `adm-zip` 读取 `word/document.xml` 及页眉页脚；`.xlsx` 读取 `xl/sharedStrings.xml` 与 `xl/worksheets/sheet*.xml`；
  - `WEB/next.config.ts` 的 `serverExternalPackages` 必须包含 `"pdf-parse"` 与 `"adm-zip"`，确保 Next.js `output: "standalone"` 打包后在 CentOS 7 生产环境可正常运行；
  - 安全配额：单附件 ≤ 8 MB、单公告最多解析 3 个附件、总提取文本截断 ≤ 60,000 字存入 `crm_announcements.attachmentText`（`MEDIUMTEXT`）。

### 2. AI 大模型识别与情报提炼（`WEB/src/lib/shangji/ai.ts`）

三大 AI 能力共享统一的 OpenAI 兼容客户端（生产模型由 `.env` 的 `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` 控制）：

1. **基础结构化入库抽取（`extractAnnouncement`）**：爬虫抓取时提取 `purchaser / winner / amount / publishDate / region / summary`。
2. **单条公告 + 附件 AI 关键信息简报（`analyzeAnnouncementBrief` → `POST /crm/shangji/api/announcements/[id]/analyze`）**：
   - 同时喂入公告正文（前 5,500 字）与 **PDF/Word/Excel 附件解析全文（前 4,500 字）**；
   - 面向中科安樵主营产品（毫米波跌倒/睡眠监测雷达、无感守护仪、健康监测一体机、智慧养老平台）输出结构化 JSON：`oneLineSummary`、`projectType`、`budgetOrAmount`、`keyDates`、`purchaserInfo`、`winnerInfo`（含联系人、电话、地址）、`coreRequirements[]`（3~6 条设备清单/技术参数要点）、`anqiaoFit`（高/中/低）、`actionAdvice`；
   - 若原库记录缺失 `purchaser / winner / amount`，自动回写补齐。
3. **中标单位商机画像与切入建议（`summarizeWinnerProfile` → `POST /crm/shangji/api/winners` `action:"ai_profile"`）**：
   - 基于该单位全部中标项目清单与覆盖地区，提炼企业定位、擅长领域、典型甲方、优先级及安樵产品切入建议，持久化至 `crm_tracked_winners.notes`。

详细 JSON 契约与字段长度约束见 [prompt-contracts.md](./references/prompt-contracts.md)。

### 3. 按关键词一键生成中标单位成果库（不卡顿架构）

核心模块：`WEB/src/lib/shangji/winner-scanner.ts`、`WEB/src/app/crm/shangji/api/winners/route.ts`

- 用户在 `/crm/shangji/winners` 或 `/crm/shangji/announcements` 点选关键词点击「一键建库」时（`action: "build_by_keywords"`）：
  1. **同步毫秒级完成**（< 1s，绝不触发 Nginx 60s 网关超时）：在 `title + content + attachmentText` 中检索命中关键词的中标公告，聚合去重写入 `crm_tracked_winners` 并打上对应关键词标签、开启 `autoScan: true`；
  2. **后台异步并发补齐**（`collectContactsBatchByIds`，`p-limit(2)`）：逐家穿透公告正文与 PDF 附件深采手机号，再由 AI 生成企业商机画像；
  3. **成果直出与导出**：`GET /crm/shangji/api/winners` 单次批查挂载每家单位的 `projects[]` 中标项目清单，并支持 `?format=csv` 导出 UTF-8 BOM Excel 表格。

### 4. AI 工程防坑清单（强制遵守）

- **必须设置超时与重试上限**：`new OpenAI({ ..., timeout: 25000, maxRetries: 1 })`，防止上游模型慢响应拖死请求；
- **强制 JSON 模式与低温**：`response_format: { type: "json_object" }`、`temperature: 0 ~ 0.1`；
- **防 Prisma 静默丢弃（字段类型/长度清洗）**：LLM 经常把 `amount` 返回为数字或把多家中标返回为数组，所有字段必须经 `coerceStr()` 转字符串并截断（`title <= 190`、`purchaser/winner <= 185`、`amount <= 120`、`region <= 80`）；
- **严禁串台电话**：抽取中标单位电话时，Prompt 与正则窗口必须明确排除招标代理机构和采购单位（甲方）电话。

## 验证清单

1. **TypeScript 与构建验证**：确认 `next build` 通过，且 `.next/standalone/node_modules/pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js` 存在；
2. **附件穿透检索验证**：调用 `POST /crm/shangji/api/announcements/attachments` 补采后，查询 `GET /crm/shangji/api/announcements?keywords=长期护理险,长护险&scope=attachment` 能返回带 `[附件]` 高亮片段的记录；
3. **AI 简报与建库验证**：
   - 调用 `POST /crm/shangji/api/announcements/<id>/analyze` 在 15 秒内返回完整 JSON 简报；
   - 调用 `POST /crm/shangji/api/winners` (`action: "build_by_keywords"`) 在 2 秒内返回汇总中标单位数，后台自动补齐联系电话与 AI 画像，且 `GET /crm/shangji/api/winners?format=csv` 返回 HTTP 200。
