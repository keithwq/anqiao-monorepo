import axios from "axios";
import pLimit from "p-limit";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { normalizeUnitName } from "./normalize";
import { extractAnnouncement } from "./ai";
import { matchKeywords } from "./match";
import { KEYWORDS } from "./crawler/keywords";
import { fetchHtml, throttleHost } from "./crawler/fetcher";
import { fetchBingSearch } from "./crawler/bing";
import { fetchZcyProcurement, fetchZcyDetailText } from "./crawler/zcygov";
import {
  fetchChongqingProcurement,
  fetchChongqingDetailText,
} from "./crawler/chongqing";
import { runSource } from "./crawler/runner";
import type { ParsedItem } from "./crawler/parser";
import {
  classifySourceUrl,
  isCommercialAggregatorUrl,
  isGovOfficialUrl,
} from "./source-policy";

export interface DiscoveredUnit {
  name: string;
  count: number;
  role: "purchaser" | "winner";
  regions: string[];
  sampleTitle: string;
  sampleUrl: string;
  sampleAmount: string | null;
}

export interface DiscoveredSite {
  host: string;
  origin: string;
  count: number;
  sourceKind: "gov" | "other";
  alreadyConfigured: boolean;
  sampleTitle: string;
  sampleUrl: string;
  discoveredBy?: string[];
  adoptedProtocol?: "zcygov" | "gov_search";
}

export interface FlywheelAnnouncement {
  id: string;
  title: string;
  url: string;
  siteHost: string;
  purchaser: string | null;
  winner: string | null;
  amount: string | null;
  publishDate: string | null;
  region: string | null;
  opportunityType: string;
  basis: string;
  isLiveNew: boolean;
}

export interface FlywheelResult {
  seedUnitName: string;
  normalizedSeed: string;
  mode: "live" | "local";
  liveFoundCount: number;
  liveSavedCount: number;
  totalAnnouncements: number;
  discoveredPurchasers: DiscoveredUnit[];
  discoveredWinners: DiscoveredUnit[];
  discoveredSites: DiscoveredSite[];
  announcements: FlywheelAnnouncement[];
  opportunitiesCreated: number;
}

export interface SeedSuggestion {
  name: string;
  count: number;
}

export function classifyUnitRole(
  role: "purchaser" | "winner",
  keywords: string[],
): string {
  if (role === "winner") return "渠道合作";
  const ourProducts = [
    "养老",
    "健康监测",
    "跌倒",
    "睡眠监测",
    "守护仪",
    "跌倒仪",
    "一体机",
    "安樵云",
  ];
  const hitsOurProduct = keywords.some((k) => ourProducts.includes(k));
  return hitsOurProduct ? "存量扩项" : "增购信号";
}

function parseKeywords(raw: unknown): string[] {
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(raw) ? raw.map(String) : [];
}

function safeUrlParts(rawUrl: string): { host: string; origin: string } | null {
  try {
    const u = new URL(rawUrl);
    if (!u.hostname) return null;
    return { host: u.hostname.toLowerCase(), origin: u.origin };
  } catch {
    return null;
  }
}

function splitUnits(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[、,，;；/]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s !== "null" && s !== "无");
}

const IGNORED_SITE_HOSTS = new Set([
  "cn.bing.com",
  "www.bing.com",
  "bing.com",
  "www.baidu.com",
  "baidu.com",
  "www.zhaopin.com",
  "zhaopin.com",
  "www.zhipin.com",
  "www.51job.com",
]);

function shortenCompanyName(norm: string): string {
  return norm.replace(
    /(有限责任公司|股份有限公司|集团有限公司|科技有限公司|健康产业有限公司|有限公司|公司)$/,
    "",
  );
}

/**
 * 实时全网反查指定单位（中标方或采购方）的其他中标/招标公告：
 * 1. 360 全网招投标定向检索（带 data-mdurl 真实目标网站域名，能挖出全国任意招标网站）
 * 2. 政采云多省接口（上海/浙江/安徽）+ 重庆政府采购网直查
 * 新发现的公告自动抽取招标方/中标方/金额并入库 crm_announcements。
 */
async function liveReverseSearchUnit(
  seedName: string,
): Promise<{ found: number; savedUrls: Set<string> }> {
  const clean = seedName.trim();
  const norm = normalizeUnitName(clean);
  const queryName = norm.length >= 2 ? norm : clean;
  const shortName = shortenCompanyName(queryName);
  const matchToken = shortName.length >= 3 ? shortName : queryName;

  const tasks: Promise<ParsedItem[]>[] = [
    fetchBingSearch(
      `${queryName} 中标公告,${queryName} 成交公告,${queryName} 招标 采购`,
    ),
    fetchZcyProcurement(
      "https://www.zfcg.sh.gov.cn",
      "ZcyAnnouncement3004",
      matchToken,
      8,
    ),
    fetchZcyProcurement(
      "https://www.zfcg.sh.gov.cn",
      "ZcyAnnouncement3001",
      matchToken,
      5,
    ),
    fetchZcyProcurement(
      "https://zfcg.czt.zj.gov.cn",
      "110-188043",
      matchToken,
      8,
    ),
    fetchZcyProcurement(
      "https://zfcg.czt.zj.gov.cn",
      "110-606633",
      matchToken,
      5,
    ),
    fetchZcyProcurement(
      "https://www.ccgp-anhui.gov.cn",
      "ZcyAnnouncement3001",
      matchToken,
      5,
    ),
    fetchChongqingProcurement("all", matchToken, 6),
  ];

  const settled = await Promise.allSettled(tasks);
  const merged = new Map<string, ParsedItem>();
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      if (!item.url || merged.has(item.url)) continue;
      merged.set(item.url, item);
    }
  }

  const candidates = Array.from(merged.values());
  if (candidates.length === 0) {
    return { found: 0, savedUrls: new Set() };
  }

  // 跳过已存在于本地库且已有单位抽取的公告
  const existing = await db.announcement.findMany({
    where: { url: { in: candidates.map((c) => c.url) } },
    select: { url: true, purchaser: true, winner: true },
  });
  const existingDone = new Set(
    existing.filter((e) => e.purchaser || e.winner).map((e) => e.url),
  );

  const toIngest = candidates
    .filter((c) => !existingDone.has(c.url))
    .slice(0, 12);

  const savedUrls = new Set<string>();
  const limit = pLimit(4);

  await Promise.all(
    toIngest.map((item) =>
      limit(async () => {
        try {
          let text = "";
          if (item.detailApiUrl) {
            text = item.detailApiUrl.includes("ccgp-chongqing.gov.cn")
              ? await fetchChongqingDetailText(item.detailApiUrl)
              : await fetchZcyDetailText(item.detailApiUrl);
          } else {
            try {
              const html = await fetchHtml(item.url);
              const fetchedText = html
                .replace(/<[^>]+>/g, " ")
                .replace(/\s+/g, " ")
                .trim();
              text = `${item.title}\n${item.snippet ?? ""}\n${fetchedText}`.trim();
            } catch {
              text = `${item.title}\n${item.snippet ?? ""}`.trim();
            }
          }

          // 确保这条结果确实与目标单位相关
          const combined = `${item.title} ${item.snippet ?? ""} ${item.purchaser ?? ""} ${text}`;
          if (
            !combined.includes(matchToken) &&
            !combined.includes(queryName) &&
            !combined.includes(clean)
          ) {
            return;
          }

          const extracted = await extractAnnouncement(
            text.length >= 20 ? text : `${item.title}\n${item.snippet ?? ""}`,
          );
          const kws = matchKeywords(
            `${item.title} ${text.slice(0, 500)}`,
            KEYWORDS,
          );

          const rawPurchaser = extracted.purchaser || item.purchaser || null;
          const purchaser = rawPurchaser
            ? normalizeUnitName(rawPurchaser).slice(0, 185)
            : null;
          const winner = extracted.winner
            ? normalizeUnitName(extracted.winner).slice(0, 185)
            : null;
          const rawAmount = extracted.amount ?? item.amount ?? null;
          const amount =
            rawAmount !== null && rawAmount !== undefined
              ? String(rawAmount).trim().slice(0, 120) || null
              : null;
          const region =
            String(extracted.region || item.region || "")
              .trim()
              .slice(0, 80) || null;

          let publishDate: Date | null = null;
          const dateStr = extracted.publishDate || item.date;
          if (dateStr) {
            const d = new Date(dateStr);
            if (!Number.isNaN(d.getTime())) publishDate = d;
          }

          await db.announcement.upsert({
            where: { url: item.url },
            create: {
              title: item.title.slice(0, 190),
              url: item.url,
              sourceId: "flywheel-live",
              region,
              publishDate,
              content: text.slice(0, 10000),
              purchaser,
              winner,
              amount,
              keywords: JSON.stringify(kws),
            },
            update: {
              purchaser,
              winner,
              amount,
              keywords: JSON.stringify(kws),
            },
          });

          savedUrls.add(item.url);
        } catch (err) {
          console.warn(
            `[flywheel] 跳过条目 ${item.url}: ${(err as Error).message}`,
          );
        }
      }),
    ),
  );

  return { found: candidates.length, savedUrls };
}

/**
 * 获取库内高频中标单位与采购单位，供飞轮反查页一键点选开转
 */
export async function getSeedSuggestions(): Promise<{
  winners: SeedSuggestion[];
  purchasers: SeedSuggestion[];
  totalAnnouncements: number;
  configuredSourceCount: number;
  configuredGovHostCount: number;
}> {
  const [totalAnnouncements, rows, sources] = await Promise.all([
    db.announcement.count(),
    db.announcement.findMany({
      select: { purchaser: true, winner: true },
      orderBy: { createdAt: "desc" },
      take: 800,
    }),
    db.crawlerSource.findMany({
      select: { listUrl: true },
    }),
  ]);

  const configuredHosts = collectConfiguredHosts(sources);

  const winnerMap = new Map<string, number>();
  const purchaserMap = new Map<string, number>();

  for (const r of rows) {
    for (const w of splitUnits(r.winner)) {
      winnerMap.set(w, (winnerMap.get(w) ?? 0) + 1);
    }
    for (const p of splitUnits(r.purchaser)) {
      purchaserMap.set(p, (purchaserMap.get(p) ?? 0) + 1);
    }
  }

  const sortTop = (m: Map<string, number>): SeedSuggestion[] =>
    Array.from(m.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 18);

  return {
    winners: sortTop(winnerMap),
    purchasers: sortTop(purchaserMap),
    totalAnnouncements,
    configuredSourceCount: sources.length,
    configuredGovHostCount: configuredHosts.size,
  };
}

function collectConfiguredHosts(
  configuredSources: Array<{ listUrl: string }>,
): Set<string> {
  const configuredHosts = new Set<string>();
  for (const s of configuredSources) {
    if (s.listUrl.startsWith("suzhou:")) {
      configuredHosts.add("ggzy.suzhou.gov.cn");
    } else if (s.listUrl.startsWith("chongqing:")) {
      configuredHosts.add("www.ccgp-chongqing.gov.cn");
    } else if (s.listUrl.startsWith("zcygov:")) {
      const hostStr = s.listUrl.slice("zcygov:".length).split("|")[0];
      const p = safeUrlParts(hostStr);
      if (p) configuredHosts.add(p.host);
    } else if (s.listUrl.startsWith("bing:")) {
      const matches = s.listUrl.match(/site:([a-zA-Z0-9.-]+)/g) ?? [];
      for (const m of matches) {
        configuredHosts.add(m.slice("site:".length).toLowerCase());
      }
    } else {
      const p = safeUrlParts(s.listUrl);
      if (p) configuredHosts.add(p.host);
    }
  }
  return configuredHosts;
}

/**
 * 完整飞轮反查：
 * 输入种子单位（如中标方）→ 全网+本地反查其全部中标/招标公告
 * → 提炼关联【招标单位】、【其他中标单位】、【新发现的招标网站】→ 去重入库商机
 */
export async function runFlywheel(
  seedName: string,
  options?: { mode?: "live" | "local"; persist?: boolean },
): Promise<FlywheelResult> {
  const mode = options?.mode ?? "live";
  const persist = options?.persist ?? true;
  const norm = normalizeUnitName(seedName);
  const queryKey = norm.length >= 2 ? norm : seedName.trim();

  let liveFoundCount = 0;
  let liveSavedUrls = new Set<string>();

  if (mode === "live") {
    const live = await liveReverseSearchUnit(seedName);
    liveFoundCount = live.found;
    liveSavedUrls = live.savedUrls;
  }

  const [matched, configuredSources] = await Promise.all([
    db.announcement.findMany({
      where: {
        OR: [
          { purchaser: { contains: queryKey } },
          { winner: { contains: queryKey } },
          { title: { contains: queryKey } },
          { content: { contains: queryKey } },
        ],
      },
      orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
      take: 150,
    }),
    db.crawlerSource.findMany({
      select: { listUrl: true },
    }),
  ]);

  const configuredHosts = collectConfiguredHosts(configuredSources);

  const purchaserAgg = new Map<string, DiscoveredUnit>();
  const winnerAgg = new Map<string, DiscoveredUnit>();
  const siteAgg = new Map<string, DiscoveredSite>();
  const announcements: FlywheelAnnouncement[] = [];
  const oppDrafts: Array<{
    title: string;
    type: string;
    seedUnitName: string;
    refAnnouncementId: string;
    basis: string;
  }> = [];

  for (const a of matched) {
    const kws = parseKeywords(a.keywords);
    const parts = safeUrlParts(a.url);
    const siteHost = parts?.host ?? "";

    // 聚合发现的招标源头网站（自动排除商业风控聚合站，只收录干净源头站点）
    if (
      parts &&
      !IGNORED_SITE_HOSTS.has(parts.host) &&
      !isCommercialAggregatorUrl(a.url)
    ) {
      const prev = siteAgg.get(parts.host);
      if (prev) {
        prev.count++;
      } else {
        const cls = classifySourceUrl(a.url);
        siteAgg.set(parts.host, {
          host: parts.host,
          origin: parts.origin,
          count: 1,
          sourceKind: cls.kind === "gov" ? "gov" : "other",
          alreadyConfigured: configuredHosts.has(parts.host),
          sampleTitle: a.title,
          sampleUrl: a.url,
        });
      }
    }

    // 聚合反查出来的招标/采购单位
    for (const pName of splitUnits(a.purchaser)) {
      const pNorm = normalizeUnitName(pName);
      if (pNorm === queryKey) continue;
      const prev = purchaserAgg.get(pName);
      if (prev) {
        prev.count++;
        if (a.region && !prev.regions.includes(a.region)) {
          prev.regions.push(a.region);
        }
      } else {
        purchaserAgg.set(pName, {
          name: pName,
          count: 1,
          role: "purchaser",
          regions: a.region ? [a.region] : [],
          sampleTitle: a.title,
          sampleUrl: a.url,
          sampleAmount: a.amount,
        });
      }
    }

    // 聚合反查出来的中标/合作单位
    for (const wName of splitUnits(a.winner)) {
      const wNorm = normalizeUnitName(wName);
      if (wNorm === queryKey) continue;
      const prev = winnerAgg.get(wName);
      if (prev) {
        prev.count++;
        if (a.region && !prev.regions.includes(a.region)) {
          prev.regions.push(a.region);
        }
      } else {
        winnerAgg.set(wName, {
          name: wName,
          count: 1,
          role: "winner",
          regions: a.region ? [a.region] : [],
          sampleTitle: a.title,
          sampleUrl: a.url,
          sampleAmount: a.amount,
        });
      }
    }

    const isPurchaser = a.purchaser?.includes(queryKey);
    const isWinner = a.winner?.includes(queryKey);
    const oppType = isWinner
      ? "渠道合作"
      : isPurchaser
        ? classifyUnitRole("purchaser", kws)
        : "线索关联";

    const basisParts: string[] = [];
    if (isWinner && a.purchaser) {
      basisParts.push(`种子单位中标了「${a.purchaser}」的项目`);
    } else if (isPurchaser && a.winner) {
      basisParts.push(`「${a.winner}」中标了种子单位的项目`);
    } else if (isWinner) {
      basisParts.push("种子单位为中标方（集成商/供应商）");
    } else if (isPurchaser) {
      basisParts.push("种子单位为采购/招标方");
    } else {
      basisParts.push("公告标题/正文关联提及种子单位");
    }
    if (siteHost) basisParts.push(`发布站点：${siteHost}`);
    if (a.amount) basisParts.push(`金额：${a.amount}`);

    const basis = basisParts.join(" · ");

    announcements.push({
      id: a.id,
      title: a.title,
      url: a.url,
      siteHost,
      purchaser: a.purchaser,
      winner: a.winner,
      amount: a.amount,
      publishDate: a.publishDate ? a.publishDate.toISOString().slice(0, 10) : null,
      region: a.region,
      opportunityType: oppType,
      basis,
      isLiveNew: liveSavedUrls.has(a.url),
    });

    oppDrafts.push({
      title: `【${oppType}】${a.title}`,
      type: oppType,
      seedUnitName: seedName.trim(),
      refAnnouncementId: a.id,
      basis,
    });
  }

  // 去重入库商机看板
  let opportunitiesCreated = 0;
  if (persist && oppDrafts.length > 0) {
    const existingOpps = await db.opportunity.findMany({
      where: {
        refAnnouncementId: { in: oppDrafts.map((d) => d.refAnnouncementId) },
      },
      select: { refAnnouncementId: true, type: true },
    });
    const existKeys = new Set(
      existingOpps.map((o) => `${o.refAnnouncementId}::${o.type}`),
    );
    const fresh = oppDrafts.filter(
      (d) => !existKeys.has(`${d.refAnnouncementId}::${d.type}`),
    );
    if (fresh.length > 0) {
      await db.opportunity.createMany({
        data: fresh.map((d) => ({
          title: d.title.slice(0, 250),
          type: d.type,
          seedUnitName: d.seedUnitName,
          refAnnouncementId: d.refAnnouncementId,
          basis: d.basis,
          status: "new",
        })),
      });
      opportunitiesCreated = fresh.length;
    }
  }

  return {
    seedUnitName: seedName.trim(),
    normalizedSeed: queryKey,
    mode,
    liveFoundCount,
    liveSavedCount: liveSavedUrls.size,
    totalAnnouncements: announcements.length,
    discoveredPurchasers: Array.from(purchaserAgg.values()).sort(
      (a, b) => b.count - a.count,
    ),
    discoveredWinners: Array.from(winnerAgg.values()).sort(
      (a, b) => b.count - a.count,
    ),
    discoveredSites: Array.from(siteAgg.values()).sort((a, b) => {
      if (a.alreadyConfigured !== b.alreadyConfigured) {
        return a.alreadyConfigured ? 1 : -1;
      }
      if (a.sourceKind !== b.sourceKind) {
        return a.sourceKind === "gov" ? -1 : 1;
      }
      return b.count - a.count;
    }),
    announcements,
    opportunitiesCreated,
  };
}

function inferRegionFromText(host: string, sampleTitle?: string): string {
  const text = `${sampleTitle ?? ""} ${host}`;
  const regions = [
    "北京", "上海", "天津", "重庆", "江苏", "浙江", "广东", "山东", "四川",
    "福建", "安徽", "湖北", "湖南", "河南", "河北", "江西", "广西", "云南",
    "贵州", "陕西", "山西", "辽宁", "吉林", "黑龙江", "海南", "甘肃", "青海",
    "宁夏", "新疆", "内蒙古", "西藏", "苏州", "南京", "无锡", "杭州", "宁波",
    "深圳", "广州", "成都", "武汉", "西安", "厦门", "青岛", "合肥", "长沙",
  ];
  for (const r of regions) {
    if (text.includes(r)) return r;
  }
  if (host.includes(".gd.")) return "广东";
  if (host.includes(".js.")) return "江苏";
  if (host.includes(".zj.")) return "浙江";
  if (host.includes(".sh.")) return "上海";
  if (host.includes(".sd.")) return "山东";
  if (host.includes(".sc.")) return "四川";
  if (host.includes(".fj.")) return "福建";
  if (host.includes(".hb.")) return "湖北";
  if (host.includes(".hn.")) return "湖南";
  if (host.includes(".ah.")) return "安徽";
  if (host.includes(".gx.")) return "广西";
  if (host.includes(".bj.")) return "北京";
  return "全国/飞轮发现";
}

async function probeZcyGovProtocol(
  origin: string,
): Promise<string[]> {
  const workingCodes: string[] = [];
  for (const code of ["ZcyAnnouncement3001", "ZcyAnnouncement3004"]) {
    try {
      await throttleHost(origin, 200, 150);
      const res = await axios.post(
        `${origin.replace(/\/+$/, "")}/portal/category`,
        { pageNo: 1, pageSize: 3, categoryCode: code, keyword: "养老", _t: Date.now() },
        {
          timeout: 5000,
          headers: {
            "Content-Type": "application/json",
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0",
          },
        },
      );
      const list = res.data?.result?.data?.data;
      if (Array.isArray(list) && list.length > 0 && list[0]?.articleId) {
        workingCodes.push(code);
      }
    } catch {
      // 非政采云接口
    }
  }
  return workingCodes;
}

/**
 * 自动探测新发现的招投标源头网站协议（优先识别政采云原生 JSON API，否则建立政务站点定向监控），
 * 幂等写入 crm_crawler_sources，并可选立即触发后台首抓反哺公告库。
 */
export async function probeAndAdoptSourceSite(input: {
  host: string;
  origin?: string;
  sampleTitle?: string;
  crawlNow?: boolean;
}): Promise<{
  ok: boolean;
  host: string;
  protocol: "zcygov" | "gov_search";
  createdCount: number;
  sourceNames: string[];
  crawlTriggered: boolean;
}> {
  const cleanHost = input.host.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
  const origin = (input.origin || `https://${cleanHost}`).replace(/\/+$/, "");

  if (!cleanHost || isCommercialAggregatorUrl(origin)) {
    throw new Error("跳过商业聚合站或无效域名，仅收录干净的招投标源头网站");
  }

  const region = inferRegionFromText(cleanHost, input.sampleTitle);
  const zcyCodes = await probeZcyGovProtocol(origin);
  const zcyTerms = "养老,长护险,照护,跌倒,适老化,护理院,敬老院,居家养老";

  const drafts: Array<{
    name: string;
    region: string;
    type: string;
    listUrl: string;
  }> = [];

  if (zcyCodes.length > 0) {
    for (const code of zcyCodes) {
      const label = code === "ZcyAnnouncement3004" ? "中标成交" : "采购公告";
      drafts.push({
        name: `飞轮自动发现(政采云原生) - ${region} ${cleanHost} - ${label}`,
        region,
        type: "json_api",
        listUrl: `zcygov:${origin}|${code}|${zcyTerms}`,
      });
    }
  } else {
    drafts.push({
      name: `飞轮发现源头站 - ${region} (${cleanHost})`,
      region,
      type: "json_api",
      listUrl: `bing:site:${cleanHost} 养老 招标 中标,site:${cleanHost} 长护险 适老化 采购,site:${cleanHost} 护理院 跌倒 招标`,
    });
  }

  const existing = await db.crawlerSource.findMany({
    select: { listUrl: true },
  });
  const existSet = new Set(existing.map((e) => e.listUrl));

  const createdSources: Array<{
    id: string;
    name: string;
    region: string;
    type: string;
    listUrl: string;
  }> = [];

  for (const d of drafts) {
    if (existSet.has(d.listUrl)) continue;
    const row = await db.crawlerSource.create({
      data: {
        name: d.name.slice(0, 180),
        region: d.region.slice(0, 80),
        type: d.type,
        listUrl: d.listUrl,
        enabled: true,
        fields: { title: "a", url: "a", keywords: KEYWORDS } as Prisma.InputJsonValue,
      },
    });
    createdSources.push(row);
    existSet.add(d.listUrl);
  }

  let crawlTriggered = false;
  if (input.crawlNow && createdSources.length > 0) {
    crawlTriggered = true;
    void Promise.all(
      createdSources.map((s) =>
        runSource({
          id: s.id,
          name: s.name,
          region: s.region,
          listUrl: s.listUrl,
          enabled: true,
          type: s.type,
          fields: { title: "a", url: "a" },
          keywords: KEYWORDS,
        }).catch(() => {}),
      ),
    );
  }

  return {
    ok: true,
    host: cleanHost,
    protocol: zcyCodes.length > 0 ? "zcygov" : "gov_search",
    createdCount: createdSources.length,
    sourceNames: createdSources.map((s) => s.name),
    crawlTriggered,
  };
}

export interface SourceDiscoveryFlywheelResult {
  seedsUsed: string[];
  totalSitesFound: number;
  newGovSitesCount: number;
  adoptedCount: number;
  adoptedSites: Array<{
    host: string;
    protocol: "zcygov" | "gov_search";
    sourceNames: string[];
  }>;
  discoveredSites: DiscoveredSite[];
  configuredSourceCount: number;
  configuredGovHostCount: number;
}

/**
 * 源头网站扩充飞轮（批量以“中标单位”反挖全国未收录的招投标官方源头网站，并可自动探测接入站点配置反哺采集）
 */
export async function runSourceDiscoveryFlywheel(options?: {
  seedNames?: string[];
  keywords?: string[];
  maxSeeds?: number;
  autoAdoptGov?: boolean;
}): Promise<SourceDiscoveryFlywheelResult> {
  const maxSeeds = Math.min(10, Math.max(1, options?.maxSeeds ?? 6));
  const autoAdoptGov = options?.autoAdoptGov ?? true;
  const seedList: string[] = [];
  const seenSeed = new Set<string>();

  const pushSeed = (name: string) => {
    const clean = name.trim();
    const norm = normalizeUnitName(clean);
    if (norm.length < 3 || seenSeed.has(norm) || seedList.length >= maxSeeds) {
      return;
    }
    seenSeed.add(norm);
    seedList.push(clean);
  };

  // 1) 优先使用用户指定种子单位
  for (const s of options?.seedNames ?? []) pushSeed(s);

  // 2) 若指定了关键词（如 长护险/毫米波雷达），优先取该关键词下的中标单位
  if (seedList.length < maxSeeds && options?.keywords?.length) {
    const kwOr: Prisma.AnnouncementWhereInput[] = options.keywords.flatMap((kw) => [
      { title: { contains: kw } },
      { content: { contains: kw } },
      { attachmentText: { contains: kw } },
    ]);
    const rows = await db.announcement.findMany({
      where: {
        AND: [{ OR: kwOr }, { winner: { not: null } }, { winner: { not: "" } }],
      },
      orderBy: [{ publishDate: "desc" }],
      select: { winner: true },
      take: 80,
    });
    for (const r of rows) {
      for (const u of splitUnits(r.winner)) pushSeed(u);
    }
  }

  // 3) 其次取中标单位库（重点跟踪单位）
  if (seedList.length < maxSeeds) {
    const tracked = await db.trackedWinner.findMany({
      orderBy: [{ autoScan: "desc" }, { winCount: "desc" }, { updatedAt: "desc" }],
      select: { name: true },
      take: 20,
    });
    for (const t of tracked) pushSeed(t.name);
  }

  // 4) 兜底取公告库高频中标单位
  if (seedList.length < maxSeeds) {
    const sugg = await getSeedSuggestions();
    for (const w of sugg.winners) pushSeed(w.name);
  }

  const configuredSources = await db.crawlerSource.findMany({
    select: { listUrl: true },
  });
  const configuredHosts = collectConfiguredHosts(configuredSources);

  const siteAgg = new Map<
    string,
    DiscoveredSite & { discoveredBySet: Set<string> }
  >();

  const recordCandidate = (
    rawUrl: string,
    title: string,
    byUnit: string,
  ) => {
    const parts = safeUrlParts(rawUrl);
    if (
      !parts ||
      IGNORED_SITE_HOSTS.has(parts.host) ||
      isCommercialAggregatorUrl(rawUrl)
    ) {
      return;
    }
    const prev = siteAgg.get(parts.host);
    if (prev) {
      prev.count++;
      if (byUnit) prev.discoveredBySet.add(byUnit);
    } else {
      siteAgg.set(parts.host, {
        host: parts.host,
        origin: parts.origin,
        count: 1,
        sourceKind: isGovOfficialUrl(rawUrl) ? "gov" : "other",
        alreadyConfigured: configuredHosts.has(parts.host),
        sampleTitle: title,
        sampleUrl: rawUrl,
        discoveredBySet: new Set(byUnit ? [byUnit] : []),
      });
    }
  };

  // 第 1 层（零延迟、不受搜索引擎限流）：从已入库公告与正文外链中深挖尚未收录的官方政务源头域名
  const localGovRows = await db.announcement.findMany({
    where: {
      OR: [
        { url: { contains: ".gov.cn" } },
        { url: { contains: "zfcg" } },
        { url: { contains: "ccgp" } },
        { url: { contains: "ggzy" } },
      ],
    },
    orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
    select: { title: true, url: true, winner: true, content: true },
    take: 600,
  });
  for (const row of localGovRows) {
    const byUnit = row.winner || "历史中标线索";
    recordCandidate(row.url, row.title, byUnit);
    // 也从公告正文中抽取被引用的其他政府采购/公共资源交易源头网址
    if (row.content) {
      const embedded =
        row.content.match(
          /https?:\/\/[a-zA-Z0-9.-]+(?:\.gov\.cn|ggzy[a-zA-Z0-9.-]*|zfcg[a-zA-Z0-9.-]*|ccgp[a-zA-Z0-9.-]*)(?:\/[^\s"'<>，。；）)]*)?/g,
        ) ?? [];
      for (const u of embedded.slice(0, 3)) {
        recordCandidate(u, row.title, byUnit);
      }
    }
  }

  // 第 2 层：串行礼貌全网反查种子中标单位在全国政府采购网/公共资源交易中心的新源头网站
  for (const unit of seedList) {
    const norm = normalizeUnitName(unit);
    const queryName = norm.length >= 2 ? norm : unit;
    try {
      const items = await fetchBingSearch(`${queryName} 中标公示 政府`, {
        excludeCommercial: true,
        preferGov: false,
      });
      for (const item of items) {
        recordCandidate(item.url, item.title, unit);
      }
    } catch {
      // ignore individual unit search failure
    }
  }

  const discoveredSites: DiscoveredSite[] = Array.from(siteAgg.values())
    .map(({ discoveredBySet, ...rest }) => ({
      ...rest,
      discoveredBy: Array.from(discoveredBySet).slice(0, 5),
    }))
    .sort((a, b) => {
      if (a.alreadyConfigured !== b.alreadyConfigured) {
        return a.alreadyConfigured ? 1 : -1;
      }
      if (a.sourceKind !== b.sourceKind) {
        return a.sourceKind === "gov" ? -1 : 1;
      }
      return b.count - a.count;
    });

  const newGovSites = discoveredSites.filter(
    (s) => !s.alreadyConfigured && s.sourceKind === "gov",
  );

  const adoptedSites: SourceDiscoveryFlywheelResult["adoptedSites"] = [];
  if (autoAdoptGov && newGovSites.length > 0) {
    const adoptLimit = pLimit(2);
    await Promise.all(
      newGovSites.slice(0, 8).map((site) =>
        adoptLimit(async () => {
          try {
            const res = await probeAndAdoptSourceSite({
              host: site.host,
              origin: site.origin,
              sampleTitle: site.sampleTitle,
              crawlNow: true,
            });
            if (res.createdCount > 0) {
              site.alreadyConfigured = true;
              site.adoptedProtocol = res.protocol;
              adoptedSites.push({
                host: site.host,
                protocol: res.protocol,
                sourceNames: res.sourceNames,
              });
            }
          } catch {
            // ignore
          }
        }),
      ),
    );
  }

  const latestSources = await db.crawlerSource.findMany({
    select: { listUrl: true },
  });

  return {
    seedsUsed: seedList,
    totalSitesFound: discoveredSites.length,
    newGovSitesCount: newGovSites.length,
    adoptedCount: adoptedSites.length,
    adoptedSites,
    discoveredSites,
    configuredSourceCount: latestSources.length,
    configuredGovHostCount: collectConfiguredHosts(latestSources).size,
  };
}
