import { KEYWORDS, SEARCH_TERMS_CSV } from "./keywords";

export interface PresetSource {
  name: string;
  region: string;
  type: "json_api" | "html";
  listUrl: string;
  fields: Record<string, unknown>;
  enabled: boolean;
}

const ZCY_TERMS =
  "养老,长护险,照护,跌倒,适老化,护理院,敬老院,居家养老,健康监测";

export const PRESET_SOURCES: PresetSource[] = [
  // ── 江苏 · 苏州 ──
  {
    name: "苏州市公共资源交易中心 - 政府采购",
    region: "江苏省/苏州市",
    type: "json_api",
    listUrl: `suzhou:003004:${SEARCH_TERMS_CSV}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "苏州市公共资源交易中心 - 中标成交",
    region: "江苏省/苏州市",
    type: "json_api",
    listUrl: `suzhou:003004006:${SEARCH_TERMS_CSV}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },

  // ── 上海（政采云全流程）──
  {
    name: "上海市政府采购网 - 采购公告",
    region: "上海市",
    type: "json_api",
    listUrl: `zcygov:https://www.zfcg.sh.gov.cn|ZcyAnnouncement3001|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "上海市政府采购网 - 中标成交",
    region: "上海市",
    type: "json_api",
    listUrl: `zcygov:https://www.zfcg.sh.gov.cn|ZcyAnnouncement3004|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "上海市政府采购网 - 竞争性磋商",
    region: "上海市",
    type: "json_api",
    listUrl: `zcygov:https://www.zfcg.sh.gov.cn|ZcyAnnouncement3011|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "上海市政府采购网 - 单一来源",
    region: "上海市",
    type: "json_api",
    listUrl: `zcygov:https://www.zfcg.sh.gov.cn|ZcyAnnouncement3012|养老,照护,适老化,护理院`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "上海市政府采购网 - 采购合同（含中标供应商）",
    region: "上海市",
    type: "json_api",
    listUrl: `zcygov:https://www.zfcg.sh.gov.cn|ZcyAnnouncement3010|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "上海市政府采购网 - 采购意向（早期商机）",
    region: "上海市",
    type: "json_api",
    listUrl: `zcygov:https://www.zfcg.sh.gov.cn|ZcyAnnouncement10016|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },

  // ── 浙江（政采云全流程：意向 → 招标/磋商 → 中标 → 合同）──
  {
    name: "浙江省政府采购网 - 招标公告",
    region: "浙江省",
    type: "json_api",
    listUrl: `zcygov:https://zfcg.czt.zj.gov.cn|110-606633|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "浙江省政府采购网 - 中标成交",
    region: "浙江省",
    type: "json_api",
    listUrl: `zcygov:https://zfcg.czt.zj.gov.cn|110-188043|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "浙江省政府采购网 - 采购合同",
    region: "浙江省",
    type: "json_api",
    listUrl: `zcygov:https://zfcg.czt.zj.gov.cn|110-220627|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "浙江省政府采购网 - 非招标（磋商/谈判）",
    region: "浙江省",
    type: "json_api",
    listUrl: `zcygov:https://zfcg.czt.zj.gov.cn|110-511933|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "浙江省政府采购网 - 政府采购",
    region: "浙江省",
    type: "json_api",
    listUrl: `zcygov:https://zfcg.czt.zj.gov.cn|110-175885|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },

  // ── 安徽（政采云多栏目）──
  {
    name: "安徽省政府采购网 - 采购公告",
    region: "安徽省",
    type: "json_api",
    listUrl: `zcygov:https://www.ccgp-anhui.gov.cn|ZcyAnnouncement3001|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "安徽省政府采购网 - 竞争性磋商",
    region: "安徽省",
    type: "json_api",
    listUrl: `zcygov:https://www.ccgp-anhui.gov.cn|ZcyAnnouncement3011|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "安徽省政府采购网 - 竞争性谈判",
    region: "安徽省",
    type: "json_api",
    listUrl: `zcygov:https://www.ccgp-anhui.gov.cn|ZcyAnnouncement3002|养老,照护,适老化,护理院`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "安徽省政府采购网 - 采购合同（含中标供应商）",
    region: "安徽省",
    type: "json_api",
    listUrl: `zcygov:https://www.ccgp-anhui.gov.cn|ZcyAnnouncement3010|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "安徽省政府采购网 - 采购意向（早期商机）",
    region: "安徽省",
    type: "json_api",
    listUrl: `zcygov:https://www.ccgp-anhui.gov.cn|ZcyAnnouncement10016|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "安徽省政府采购网 - 更正与询价公告",
    region: "安徽省",
    type: "json_api",
    listUrl: `zcygov:https://www.ccgp-anhui.gov.cn|ZcyAnnouncement3005|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },

  // ── 重庆（结构化 JSON API）──
  {
    name: "重庆市政府采购网 - 采购公告",
    region: "重庆市",
    type: "json_api",
    listUrl: `chongqing:200:${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "重庆市政府采购网 - 中标成交",
    region: "重庆市",
    type: "json_api",
    listUrl: `chongqing:300:${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },

  // ── 广西（政采云）──
  {
    name: "广西政府采购网 - 采购公告",
    region: "广西壮族自治区",
    type: "json_api",
    listUrl: `zcygov:https://zfcg.gxzf.gov.cn|ZcyAnnouncement3001|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "广西政府采购网 - 中标成交",
    region: "广西壮族自治区",
    type: "json_api",
    listUrl: `zcygov:https://zfcg.gxzf.gov.cn|ZcyAnnouncement3004|${ZCY_TERMS}`,
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },

  // ── 全国 & 重点区域官方政务网检索（已自动过滤千里马等商业风控站，优先 *.gov.cn）──
  {
    name: "全国政务网招投标检索（自动去商业站）",
    region: "全国",
    type: "json_api",
    listUrl:
      "bing:智慧养老 招标公告,适老化改造 中标公告,养老院 健康监测 招标,跌倒监测 养老 采购,毫米波雷达 养老 招标,长期护理险 招标 中标,长护险 招标 中标",
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "江苏重点城市招投标检索（南京/无锡/常州/南通/扬州）",
    region: "江苏省",
    type: "json_api",
    listUrl:
      "bing:南京 养老 招标 中标,无锡 智慧养老 招标 中标,常州 养老 护理院 招标 中标,南通 适老化 养老 招标 中标,扬州 养老 招标 中标",
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "粤闽川鲁重点省市招投标检索",
    region: "全国/重点省市",
    type: "json_api",
    listUrl:
      "bing:广东 智慧养老 招标 中标,深圳 养老 适老化 招标 中标,福建 智慧养老 招标 中标,四川 养老 健康监测 招标 中标,山东 智慧养老 招标 中标",
    fields: { title: "a", url: "a", keywords: KEYWORDS },
    enabled: true,
  },

  // ── 全国政策与行业站（HTML）──
  {
    name: "民政部 - 通知公告",
    region: "全国/政策",
    type: "html",
    listUrl: "https://www.mca.gov.cn/n152/n165/index.html",
    fields: { title: "a.artitlelist", url: "a.artitlelist", keywords: KEYWORDS },
    enabled: true,
  },
  {
    name: "中国养老网 - 智慧养老专栏",
    region: "全国/行业",
    type: "html",
    listUrl: "http://www.cnsf99.com/News/index.html?id=527",
    fields: {
      title: 'a[href*="/Detail/index.html"]',
      url: 'a[href*="/Detail/index.html"]',
      keywords: KEYWORDS,
    },
    enabled: true,
  },
  {
    name: "养老网 - 行业资讯",
    region: "全国/行业",
    type: "html",
    listUrl: "http://www.yanglao.com/article",
    fields: {
      title: ".article_list_card a",
      url: ".article_list_card a",
      keywords: KEYWORDS,
    },
    enabled: true,
  },
];
