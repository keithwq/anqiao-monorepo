# AI 大模型抽取与提炼 Prompt 契约

## 1. 数据库字段长度安全上限（MySQL `VARCHAR(191)` 防溢出）

所有 AI 返回字段入库 Prisma 前必须经 `coerceStr(val, maxLen)` 清洗（数组用 `、` 拼接，数字转字符串，`"null"`/`"无"`/`"undefined"` 转 `null`）：

| 字段 | 最大长度 | 说明 |
| :--- | :---: | :--- |
| `Announcement.title` | 190 | 公告标题 |
| `Announcement.purchaser` | 185 | 经过 `normalizeUnitName()` 归一化 |
| `Announcement.winner` | 185 | 多家中标以 `、` 拼接 |
| `Announcement.amount` | 120 | 保留单位（如 `398.67万元` / `1150000.00元`） |
| `Announcement.region` | 80 | 省/市 |
| `Announcement.content` | 10000 | 正文纯文本 |
| `Announcement.attachmentText` | 60000 | `MEDIUMTEXT`，最多合并 3 份附件 |

## 2. 单条公告 + 附件情报简报 JSON 契约（`analyzeAnnouncementBrief`）

```json
{
  "oneLineSummary": "30-60字一句话讲清谁买什么、规模如何",
  "projectType": "长护险服务 | 适老化改造 | 智慧养老平台 | 硬件设备采购 | 护理院建设",
  "budgetOrAmount": "带单位金额或 null",
  "keyDates": "开标/截标/发布/工期等关键时间汇总或 null",
  "purchaserInfo": {
    "name": "甲方采购单位名称或 null",
    "contactPerson": "甲方联系人或 null",
    "phone": "甲方联系电话（不含代理机构）或 null"
  },
  "winnerInfo": {
    "name": "中标/成交供应商名称或 null",
    "contactPerson": "中标方联系人或 null",
    "phone": "中标方联系电话或 null",
    "address": "中标方地址或 null"
  },
  "coreRequirements": [
    "提炼 3-6 条核心采购设备清单、数量、关键技术参数或服务指标（重点包含附件内容）"
  ],
  "anqiaoFit": "高 | 中 | 低",
  "actionAdvice": "40-80字面向中科安樵产品（毫米波跌倒/睡眠监测雷达、无感守护仪、健康监测一体机）的跟进或渠道切入建议"
}
```

## 3. 中标单位商机画像 JSON 契约（`summarizeWinnerProfile`）

```json
{
  "positioning": "25-50字企业精准定位",
  "coreStrengths": ["2-4个擅长中标方向关键词"],
  "typicalClients": "20-45字典型甲方类型与覆盖区域",
  "cooperationAngle": "40-80字安樵硬件/方案嵌入其标书或渠道合作的切入建议",
  "priority": "高 | 中 | 低"
}
```

## 4. 中标单位联系方式提炼红线（`extractContactsByAI`）

- 允许的 `type`：`mobile` | `phone` | `email` | `website` | `address` | `person`；
- 严禁编造或保留带 `*` 脱敏号段；
- 严禁把招标代理机构电话或甲方采购人电话归属到中标供应商名下；
- 正文提取窗口至少保留 `2800` 字符（合同公告的乙方联系方式常位于正文后半段），附件以公司名命中位置前后 `[-200, +1200]` 窗口截取。
