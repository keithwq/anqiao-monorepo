# 已验证官方政务采购源协议参考

## 1. 政采云（ZCYGov）标准 JSON API

- **列表接口**：`POST <origin>/portal/category`
  - Payload：`{"pageNo": 1, "pageSize": 25, "categoryCode": "<code>", "keyword": "养老", "_t": <timestamp>}`
- **详情接口**：`GET <origin>/portal/detail?articleId=<encodedArticleId>`
  - 返回 `result.data.content`（HTML 正文）与 `result.data.attachmentVO`（含 `domain` 与 `attachments[{fileId, name}]` 原始标书 PDF/Word 附件）。
- **常用标准栏目编码**（上海、安徽、广西等适用）：
  - `ZcyAnnouncement3001`：采购/招标公告
  - `ZcyAnnouncement3004`：中标/成交结果公告
  - `ZcyAnnouncement3010`：采购合同公告（高价值：必含中标供应商、金额与联系方式）
  - `ZcyAnnouncement3011`：竞争性磋商
  - `ZcyAnnouncement3002`：竞争性谈判
  - `ZcyAnnouncement3005`：更正公告
  - `ZcyAnnouncement10016`：政府采购意向（早期商机）
- **浙江政府采购网自定义编码**（`https://zfcg.czt.zj.gov.cn`）：
  - `110-606633`（招标）、`110-188043`（中标成交）、`110-220627`（采购合同）、`110-511933`（非招标磋商谈判）、`110-175885`（政府采购）

## 2. 其他已验证直连政务源

| 平台 | 协议前缀 | 关键接口 / 特点 |
| :--- | :--- | :--- |
| 重庆市政府采购网 | `chongqing:<type>:<terms>` | `GET /gwebsite/api/v1/notices/stable/new?pi=1&ps=25&type=200\|300&title=...`，详情 `/notices/stable/<id>` |
| 苏州市公共资源交易中心 | `suzhou:<categorynum>:<terms>` | `003004`（采购）、`003004006`（中标成交），需通过 `resolveSuzhouDetail()` 解析 `jump.html` |
| 飞轮发现政务源 | `bing:site:<host> ...` | 经搜狗/360 双引擎定向监控指定 `.gov.cn` 站点 |

## 3. 商业风控黑名单（源头过滤，禁止作为抓取源）

`qianlima.com`（千里马）、`bidcenter.com.cn`（采招网）、`okcis.cn`（中国招标网）、`chinabidding.cn` / `.com.cn` / `.org.cn`、`jianyu360.com`（剑鱼）、`zhiliaobiaoxun.com`、`ebnew.com`、`bibenet.com`、`bidding.com.cn`、`zhaobiao.cn`、`dlzb.com`、`365trade.com.cn`。

## 4. 搜索引擎实战避坑（华为云出口 IP）

- **Bing 中国 (`cn.bing.com`)**：在云服务器出口 IP 下容易对长中文公司名截断为前 2 字，不用于中文实体精准反查。
- **搜狗 (`www.sogou.com`)**：
  - 优点：`h3 a[href]` 直接暴露 `.gov.cn` 真实落地 URL；
  - 限制：避免使用 `site:gov.cn` 语法；单 IP 需保持 ≥ 1.6 秒间隔；用 `<title>` 判反爬而非整页文本匹配。
- **360 搜索 (`www.so.com`)**：
  - 优点：`li.res-list h3 a[data-mdurl]` 直接暴露真实目标 URL，适合作为搜狗限流时的自动兜底引擎；
  - 限制：需检测 `<title>` 是否为 `访问异常页面`，单域名间隔 ≥ 1.2 秒。
