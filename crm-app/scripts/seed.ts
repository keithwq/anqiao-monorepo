import "dotenv/config";
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";
import { DEFAULT_KEYWORD_CONFIG } from "../src/lib/keywords";

const PRESET_SOURCES = [
  // ── 第一梯队：长三角高频全覆盖（苏州 / 上海 / 浙江） ──
  {
    code: "suzhou-ggzy-bid",
    name: "苏州市公共资源交易中心 · 政府采购公告",
    adapterType: "SUZHOU",
    region: "江苏省/苏州市",
    tier: 1,
    enabled: true,
    config: { categorynum: "003004", noticeType: "BIDDING", pageSize: 20 },
  },
  {
    code: "suzhou-ggzy-award",
    name: "苏州市公共资源交易中心 · 中标成交公告",
    adapterType: "SUZHOU",
    region: "江苏省/苏州市",
    tier: 1,
    enabled: true,
    config: { categorynum: "003004006", noticeType: "AWARD", pageSize: 20 },
  },
  {
    code: "shanghai-zcy-bid",
    name: "上海市政府采购网 · 采购公告",
    adapterType: "ZCYGOV",
    region: "上海市",
    tier: 1,
    enabled: true,
    config: {
      host: "https://www.zfcg.sh.gov.cn",
      categoryCode: "ZcyAnnouncement3001",
      noticeType: "BIDDING",
      pageSize: 15,
    },
  },
  {
    code: "shanghai-zcy-award",
    name: "上海市政府采购网 · 中标成交公告",
    adapterType: "ZCYGOV",
    region: "上海市",
    tier: 1,
    enabled: true,
    config: {
      host: "https://www.zfcg.sh.gov.cn",
      categoryCode: "ZcyAnnouncement3004",
      noticeType: "AWARD",
      pageSize: 15,
    },
  },
  {
    code: "shanghai-zcy-consult",
    name: "上海市政府采购网 · 竞争性磋商",
    adapterType: "ZCYGOV",
    region: "上海市",
    tier: 1,
    enabled: true,
    config: {
      host: "https://www.zfcg.sh.gov.cn",
      categoryCode: "ZcyAnnouncement3011",
      noticeType: "BIDDING",
      pageSize: 15,
    },
  },
  {
    code: "shanghai-zcy-contract",
    name: "上海市政府采购网 · 采购合同（含中标商）",
    adapterType: "ZCYGOV",
    region: "上海市",
    tier: 1,
    enabled: true,
    config: {
      host: "https://www.zfcg.sh.gov.cn",
      categoryCode: "ZcyAnnouncement3010",
      noticeType: "CONTRACT",
      pageSize: 15,
    },
  },
  {
    code: "shanghai-zcy-intent",
    name: "上海市政府采购网 · 采购意向公开（早期商机）",
    adapterType: "ZCYGOV",
    region: "上海市",
    tier: 1,
    enabled: true,
    config: {
      host: "https://www.zfcg.sh.gov.cn",
      categoryCode: "ZcyAnnouncement10016",
      noticeType: "INTENT",
      pageSize: 15,
    },
  },
  {
    code: "zhejiang-zcy-bid",
    name: "浙江省政府采购网 · 招标公告",
    adapterType: "ZCYGOV",
    region: "浙江省",
    tier: 1,
    enabled: true,
    config: {
      host: "https://zfcg.czt.zj.gov.cn",
      categoryCode: "110-606633",
      noticeType: "BIDDING",
      pageSize: 15,
    },
  },
  {
    code: "zhejiang-zcy-award",
    name: "浙江省政府采购网 · 中标成交公告",
    adapterType: "ZCYGOV",
    region: "浙江省",
    tier: 1,
    enabled: true,
    config: {
      host: "https://zfcg.czt.zj.gov.cn",
      categoryCode: "110-188043",
      noticeType: "AWARD",
      pageSize: 15,
    },
  },
  {
    code: "zhejiang-zcy-contract",
    name: "浙江省政府采购网 · 采购合同",
    adapterType: "ZCYGOV",
    region: "浙江省",
    tier: 1,
    enabled: true,
    config: {
      host: "https://zfcg.czt.zj.gov.cn",
      categoryCode: "110-220627",
      noticeType: "CONTRACT",
      pageSize: 15,
    },
  },
  {
    code: "zhejiang-zcy-consult",
    name: "浙江省政府采购网 · 非招标（磋商/谈判）",
    adapterType: "ZCYGOV",
    region: "浙江省",
    tier: 1,
    enabled: true,
    config: {
      host: "https://zfcg.czt.zj.gov.cn",
      categoryCode: "110-511933",
      noticeType: "BIDDING",
      pageSize: 15,
    },
  },

  // ── 第二梯队：重点省市扩面（安徽 / 重庆 / 广西） ──
  {
    code: "anhui-zcy-bid",
    name: "安徽省政府采购网 · 采购公告",
    adapterType: "ZCYGOV",
    region: "安徽省",
    tier: 2,
    enabled: true,
    config: {
      host: "https://www.ccgp-anhui.gov.cn",
      categoryCode: "ZcyAnnouncement3001",
      noticeType: "BIDDING",
      pageSize: 15,
    },
  },
  {
    code: "anhui-zcy-award",
    name: "安徽省政府采购网 · 中标成交公告",
    adapterType: "ZCYGOV",
    region: "安徽省",
    tier: 2,
    enabled: true,
    config: {
      host: "https://www.ccgp-anhui.gov.cn",
      categoryCode: "ZcyAnnouncement3004",
      noticeType: "AWARD",
      pageSize: 15,
    },
  },
  {
    code: "anhui-zcy-contract",
    name: "安徽省政府采购网 · 采购合同（含中标商）",
    adapterType: "ZCYGOV",
    region: "安徽省",
    tier: 2,
    enabled: true,
    config: {
      host: "https://www.ccgp-anhui.gov.cn",
      categoryCode: "ZcyAnnouncement3010",
      noticeType: "CONTRACT",
      pageSize: 15,
    },
  },
  {
    code: "chongqing-ccgp-bid",
    name: "重庆市政府采购网 · 采购公告",
    adapterType: "CHONGQING",
    region: "重庆市",
    tier: 2,
    enabled: true,
    config: { noticeType: "200", mappedType: "BIDDING", pageSize: 15 },
  },
  {
    code: "chongqing-ccgp-award",
    name: "重庆市政府采购网 · 中标成交公告",
    adapterType: "CHONGQING",
    region: "重庆市",
    tier: 2,
    enabled: true,
    config: { noticeType: "300", mappedType: "AWARD", pageSize: 15 },
  },
  {
    code: "guangxi-zcy-bid",
    name: "广西政府采购网 · 采购公告",
    adapterType: "ZCYGOV",
    region: "广西壮族自治区",
    tier: 2,
    enabled: true,
    config: {
      host: "https://zfcg.gxzf.gov.cn",
      categoryCode: "ZcyAnnouncement3001",
      noticeType: "BIDDING",
      pageSize: 15,
    },
  },
  {
    code: "guangxi-zcy-award",
    name: "广西政府采购网 · 中标成交公告",
    adapterType: "ZCYGOV",
    region: "广西壮族自治区",
    tier: 2,
    enabled: true,
    config: {
      host: "https://zfcg.gxzf.gov.cn",
      categoryCode: "ZcyAnnouncement3004",
      noticeType: "AWARD",
      pageSize: 15,
    },
  },

  // ── 第三梯队：定向反查与商业 API 插件插槽 ──
  {
    code: "gov-websearch-reverse",
    name: "政务官网定向反查引擎（客户历史补全）",
    adapterType: "WEBSEARCH",
    region: "全国",
    tier: 3,
    enabled: true,
    config: { govOnly: true, purpose: "reverse_lookup" },
  },
  {
    code: "commercial-api-slot",
    name: "第三方商业标讯 / 工商 API（预留插件插槽）",
    adapterType: "COMMERCIAL",
    region: "全国",
    tier: 3,
    enabled: false,
    config: {
      provider: "unconfigured",
      endpoint: "",
      apiKeyEnv: "COMMERCIAL_BID_API_KEY",
    },
  },
];

async function main() {
  console.log("[seed] 开始初始化/升级安樵 CRM 基础配置与官方信源...");

  const adminHash = await bcrypt.hash("anqiao2026", 10);
  await db.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      displayName: "安樵管理员",
      passwordHash: adminHash,
      role: "ADMIN",
      active: true,
    },
  });

  await db.systemSetting.upsert({
    where: { key: "keywords_config" },
    update: {},
    create: {
      key: "keywords_config",
      value: DEFAULT_KEYWORD_CONFIG as unknown as object,
    },
  });

  for (const src of PRESET_SOURCES) {
    await db.dataSource.upsert({
      where: { code: src.code },
      update: {
        name: src.name,
        adapterType: src.adapterType,
        region: src.region,
        tier: src.tier,
        config: src.config,
      },
      create: src,
    });
  }

  console.log(`[seed] 完成：已同步 ${PRESET_SOURCES.length} 个分级插件信源。`);
}

main()
  .catch((err) => {
    console.error("[seed] 失败:", err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
