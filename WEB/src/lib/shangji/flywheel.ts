import pLimit from "p-limit";
import { db } from "./db";
import { normalizeUnitName } from "./normalize";
import { extractAnnouncement } from "./ai";
import { matchKeywords } from "./match";
import { KEYWORDS } from "./crawler/keywords";
import { fetchHtml } from "./crawler/fetcher";
import { fetchBingSearch } from "./crawler/bing";
import { fetchZcyProcurement, fetchZcyDetailText } from "./crawler/zcygov";
import {
  fetchChongqingProcurement,
  fetchChongqingDetailText,
} from "./crawler/chongqing";
import type { ParsedItem } from "./crawler/parser";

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
  alreadyConfigured: boolean;
  sampleTitle: string;
  sampleUrl: string;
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
}> {
  const [totalAnnouncements, rows] = await Promise.all([
    db.announcement.count(),
    db.announcement.findMany({
      select: { purchaser: true, winner: true },
      orderBy: { createdAt: "desc" },
      take: 600,
    }),
  ]);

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
  };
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
    } else {
      const p = safeUrlParts(s.listUrl);
      if (p) configuredHosts.add(p.host);
    }
  }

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

    // 聚合发现的招标网站
    if (parts && !IGNORED_SITE_HOSTS.has(parts.host)) {
      const prev = siteAgg.get(parts.host);
      if (prev) {
        prev.count++;
      } else {
        siteAgg.set(parts.host, {
          host: parts.host,
          origin: parts.origin,
          count: 1,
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
        return a.alreadyConfigured ? 1 : -1; // 新发现的招标网站排前面
      }
      return b.count - a.count;
    }),
    announcements,
    opportunitiesCreated,
  };
}
