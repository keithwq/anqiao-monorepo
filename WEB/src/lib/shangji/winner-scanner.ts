import pLimit from "p-limit";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { normalizeUnitName } from "./normalize";
import {
  extractAnnouncement,
  summarizeWinnerProfile,
  type WinnerAIProfile,
} from "./ai";
import { runFlywheel } from "./flywheel";
import {
  collectWinnerContacts,
  mergeContacts,
  parseJsonArray,
  type WinnerContact,
} from "./contacts";
import {
  buildOfficialSearchUrl,
  classifySourceUrl,
} from "./source-policy";

export interface WinnerProjectItem {
  id: string;
  title: string;
  purchaser: string | null;
  amount: string | null;
  publishDate: string | null;
  region: string | null;
  url: string;
  sourceKind: "gov" | "commercial" | "other";
  sourceLabel: string;
  officialSearchUrl: string;
}

function splitUnits(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[、,，;；/]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s !== "null" && s !== "无");
}

export function hasPhoneContact(contacts: WinnerContact[]): boolean {
  return contacts.some((c) => c.type === "mobile" || c.type === "phone");
}

/**
 * 批量为中标单位列表挂载关联的【中标项目清单】（单次查库映射，无 N+1）
 */
export async function attachProjectsToWinners<
  T extends { normalizedName: string; name: string },
>(
  winners: T[],
): Promise<Map<string, WinnerProjectItem[]>> {
  const result = new Map<string, WinnerProjectItem[]>();
  if (winners.length === 0) return result;

  const normSet = new Set(winners.map((w) => w.normalizedName));
  const winRows = await db.announcement.findMany({
    where: {
      AND: [{ winner: { not: null } }, { winner: { not: "" } }],
    },
    orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      url: true,
      purchaser: true,
      winner: true,
      amount: true,
      publishDate: true,
      region: true,
    },
    take: 2500,
  });

  for (const row of winRows) {
    const units = splitUnits(row.winner);
    if (units.length === 0) continue;
    const src = classifySourceUrl(row.url);
    const project: WinnerProjectItem = {
      id: row.id,
      title: row.title,
      purchaser: row.purchaser,
      amount: row.amount,
      publishDate: row.publishDate
        ? row.publishDate.toISOString().slice(0, 10)
        : null,
      region: row.region,
      url: row.url,
      sourceKind: src.kind,
      sourceLabel: src.label,
      officialSearchUrl: buildOfficialSearchUrl(row.title),
    };

    for (const u of units) {
      const uNorm = normalizeUnitName(u);
      if (!normSet.has(uNorm)) continue;
      const list = result.get(uNorm) ?? [];
      if (list.length < 15 && !list.some((p) => p.id === project.id)) {
        list.push(project);
        result.set(uNorm, list);
      }
    }
  }

  return result;
}

/**
 * 按指定关键词一键构建/更新「中标单位库」：
 * 1) 检索标题+正文+PDF/Word/Excel附件命中关键词的全部中标/合同公告；
 * 2) 对命中关键词但尚未抽取 winner 的中标/合同公告，实时补抽中标方；
 * 3) 自动去重入库至 crm_tracked_winners，打上对应关键词标签并开启定期扫描；
 * 4) 自动深采中标单位联系电话/联系人/官网（前 6 家同步完成立即呈现，其余后台自动补齐）。
 */
export async function buildWinnerDbByKeywords(
  keywords: string[],
  options?: {
    tagName?: string;
    autoCollectContacts?: boolean;
  },
): Promise<{
  keywords: string[];
  tag: string;
  matchedAnnouncements: number;
  rescuedWinners: number;
  winnersFound: number;
  added: number;
  updated: number;
  contactsUpdatedNow: number;
  backgroundContactsQueued: number;
  sampleWinners: string[];
}> {
  const cleanKws = Array.from(
    new Set(keywords.map((k) => k.trim()).filter(Boolean)),
  ).slice(0, 12);
  if (cleanKws.length === 0) {
    throw new Error("请至少指定一个关键词（如：长期护理险、长护险）");
  }
  const tag = options?.tagName?.trim() || cleanKws[0];
  const autoCollectContacts = options?.autoCollectContacts ?? true;

  const kwOr: Prisma.AnnouncementWhereInput[] = cleanKws.flatMap((kw) => [
    { title: { contains: kw } },
    { content: { contains: kw } },
    { attachmentText: { contains: kw } },
  ]);

  // 1) 找出命中关键词且已有中标方的公告
  const withWinner = await db.announcement.findMany({
    where: {
      AND: [
        { OR: kwOr },
        { winner: { not: null } },
        { winner: { not: "" } },
      ],
    },
    orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
    select: { id: true, winner: true, region: true },
    take: 500,
  });

  // 2) 对命中关键词、标题含中标/成交/合同但 winner 仍为空的公告，快速抢救抽取最多 3 条（避免阻塞响应）
  const missingWinner = await db.announcement.findMany({
    where: {
      AND: [
        { OR: kwOr },
        { OR: [{ winner: null }, { winner: "" }] },
        {
          OR: [
            { title: { contains: "中标" } },
            { title: { contains: "成交" } },
            { title: { contains: "合同" } },
            { title: { contains: "入围" } },
          ],
        },
      ],
    },
    orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
    select: { id: true, title: true, content: true, attachmentText: true, region: true },
    take: 3,
  });

  let rescuedWinners = 0;
  const rescuedRows: Array<{ winner: string; region: string | null }> = [];
  const aiLimit = pLimit(3);
  await Promise.all(
    missingWinner.map((row) =>
      aiLimit(async () => {
        const corpus = `${row.title}\n${row.content ?? ""}\n${(row.attachmentText ?? "").slice(0, 3000)}`;
        if (corpus.trim().length < 25) return;
        try {
          const ex = await extractAnnouncement(corpus);
          if (ex.winner) {
            const cleanWinner = normalizeUnitName(ex.winner).slice(0, 185);
            if (cleanWinner.length >= 2) {
              await db.announcement.update({
                where: { id: row.id },
                data: {
                  winner: cleanWinner,
                  ...(ex.purchaser
                    ? { purchaser: normalizeUnitName(ex.purchaser).slice(0, 185) }
                    : {}),
                  ...(ex.amount ? { amount: String(ex.amount).slice(0, 120) } : {}),
                },
              });
              rescuedRows.push({ winner: cleanWinner, region: row.region });
              rescuedWinners++;
            }
          }
        } catch {
          // 跳过单条抽取异常
        }
      }),
    ),
  );

  const allWinRows = [
    ...withWinner.map((r) => ({ winner: r.winner ?? "", region: r.region })),
    ...rescuedRows,
  ];

  // 3) 聚合中标单位并写入 crm_tracked_winners
  const agg = new Map<
    string,
    { name: string; count: number; regions: Set<string> }
  >();
  for (const row of allWinRows) {
    for (const rawName of splitUnits(row.winner)) {
      const norm = normalizeUnitName(rawName);
      if (norm.length < 2) continue;
      const prev = agg.get(norm);
      if (prev) {
        prev.count++;
        if (row.region) prev.regions.add(row.region);
      } else {
        agg.set(norm, {
          name: rawName,
          count: 1,
          regions: new Set(row.region ? [row.region] : []),
        });
      }
    }
  }

  const existing = await db.trackedWinner.findMany({
    where: { normalizedName: { in: Array.from(agg.keys()) } },
    select: {
      id: true,
      normalizedName: true,
      tags: true,
      regions: true,
      contacts: true,
      winCount: true,
    },
  });
  const byNorm = new Map(existing.map((e) => [e.normalizedName, e]));

  let added = 0;
  let updated = 0;
  const needContactsIds: string[] = [];
  const sampleWinners: string[] = [];

  for (const [norm, info] of agg.entries()) {
    sampleWinners.push(info.name);
    const hit = byNorm.get(norm);
    if (hit) {
      const mergedTags = Array.from(
        new Set([...parseJsonArray<string>(hit.tags), tag]),
      );
      const mergedRegions = Array.from(
        new Set([...parseJsonArray<string>(hit.regions), ...info.regions]),
      );
      const prevContacts = parseJsonArray<WinnerContact>(hit.contacts);
      await db.trackedWinner.update({
        where: { id: hit.id },
        data: {
          tags: mergedTags as Prisma.InputJsonValue,
          regions: mergedRegions as Prisma.InputJsonValue,
          winCount: Math.max(hit.winCount, info.count),
          autoScan: true,
        },
      });
      updated++;
      if (!hasPhoneContact(prevContacts)) {
        needContactsIds.push(hit.id);
      }
    } else {
      const created = await db.trackedWinner.create({
        data: {
          name: info.name,
          normalizedName: norm,
          tags: [tag] as Prisma.InputJsonValue,
          autoScan: true,
          scanIntervalDays: 3,
          contacts: [] as Prisma.InputJsonValue,
          regions: Array.from(info.regions) as Prisma.InputJsonValue,
          winCount: info.count,
        },
      });
      added++;
      needContactsIds.push(created.id);
    }
  }

  // 4) 自动深采联系方式与 AI 画像：立即返回建库结果不卡顿，后台并发补齐电话与 AI 画像
  let contactsUpdatedNow = 0;
  let backgroundContactsQueued = 0;
  if (autoCollectContacts && needContactsIds.length > 0) {
    const syncIds = needContactsIds.slice(0, 2);
    const asyncIds = needContactsIds.slice(2, 50);
    await Promise.all(
      syncIds.map(async (wid) => {
        try {
          const [res] = await Promise.all([
            refreshWinnerContacts(wid),
            generateWinnerAIProfile(wid).catch(() => null),
          ]);
          if (res.contacts.length > 0) contactsUpdatedNow++;
        } catch {
          // ignore
        }
      }),
    );
    if (asyncIds.length > 0) {
      backgroundContactsQueued = asyncIds.length;
      void collectContactsBatchByIds(asyncIds);
    }
  }

  return {
    keywords: cleanKws,
    tag,
    matchedAnnouncements: allWinRows.length,
    rescuedWinners,
    winnersFound: agg.size,
    added,
    updated,
    contactsUpdatedNow,
    backgroundContactsQueued,
    sampleWinners: sampleWinners.slice(0, 12),
  };
}

/**
 * 调用 AI 大模型为单个中标单位提炼【企业画像、典型甲方与安樵产品切入建议】并写入 notes
 */
export async function generateWinnerAIProfile(
  id: string,
): Promise<WinnerAIProfile> {
  const winner = await db.trackedWinner.findUnique({ where: { id } });
  if (!winner) throw new Error("中标单位不存在");

  const projectMap = await attachProjectsToWinners([winner]);
  const projects = projectMap.get(winner.normalizedName) ?? [];
  const profile = await summarizeWinnerProfile({
    name: winner.name,
    tags: parseJsonArray<string>(winner.tags),
    regions: parseJsonArray<string>(winner.regions),
    projects,
  });

  await db.trackedWinner.update({
    where: { id: winner.id },
    data: { notes: profile.formattedNotes },
  });

  return profile;
}

/**
 * 后台批量为缺电话的中标单位补采联系方式与 AI 画像
 */
export async function collectContactsBatchByIds(
  ids: string[],
): Promise<{ processed: number; enriched: number }> {
  let processed = 0;
  let enriched = 0;
  const limit = pLimit(2);
  await Promise.all(
    ids.map((id) =>
      limit(async () => {
        try {
          const r = await refreshWinnerContacts(id);
          await generateWinnerAIProfile(id).catch(() => {});
          processed++;
          if (r.added > 0) enriched++;
        } catch {
          processed++;
        }
      }),
    ),
  );
  return { processed, enriched };
}

/**
 * 从现有公告库一键同步提取所有中标单位入库（幂等去重，保留人工已打的标签/备注/联系方式）
 */
export async function syncWinnersFromAnnouncements(): Promise<{
  added: number;
  updated: number;
  total: number;
}> {
  const announcements = await db.announcement.findMany({
    where: { winner: { not: null } },
    select: { winner: true, region: true },
  });

  const agg = new Map<
    string,
    { name: string; count: number; regions: Set<string> }
  >();

  for (const a of announcements) {
    for (const rawName of splitUnits(a.winner)) {
      const norm = normalizeUnitName(rawName);
      if (norm.length < 2) continue;
      const prev = agg.get(norm);
      if (prev) {
        prev.count++;
        if (a.region) prev.regions.add(a.region);
      } else {
        agg.set(norm, {
          name: rawName,
          count: 1,
          regions: new Set(a.region ? [a.region] : []),
        });
      }
    }
  }

  const existing = await db.trackedWinner.findMany({
    select: { id: true, normalizedName: true, regions: true },
  });
  const byNorm = new Map(existing.map((e) => [e.normalizedName, e]));

  let added = 0;
  let updated = 0;

  for (const [norm, info] of agg.entries()) {
    const hit = byNorm.get(norm);
    if (hit) {
      const prevRegions = parseJsonArray<string>(hit.regions);
      const mergedRegions = Array.from(
        new Set([...prevRegions, ...info.regions]),
      );
      await db.trackedWinner.update({
        where: { id: hit.id },
        data: {
          winCount: info.count,
          regions: mergedRegions as Prisma.InputJsonValue,
        },
      });
      updated++;
    } else {
      await db.trackedWinner.create({
        data: {
          name: info.name,
          normalizedName: norm,
          tags: [] as Prisma.InputJsonValue,
          autoScan: false,
          scanIntervalDays: 3,
          contacts: [] as Prisma.InputJsonValue,
          regions: Array.from(info.regions) as Prisma.InputJsonValue,
          winCount: info.count,
        },
      });
      added++;
    }
  }

  const total = await db.trackedWinner.count();
  return { added, updated, total };
}

/**
 * 扫描单个中标单位：
 * 1) 全网飞轮反查最新中标/招标公告并入库生成商机
 * 2) 自动从公告与全网公开渠道搜集并合并联系方式
 */
export async function scanTrackedWinner(id: string): Promise<{
  id: string;
  name: string;
  liveSaved: number;
  totalAnnouncements: number;
  contactsTotal: number;
  contactsAdded: number;
  status: string;
}> {
  const winner = await db.trackedWinner.findUnique({ where: { id } });
  if (!winner) throw new Error("中标单位不存在");

  try {
    const fw = await runFlywheel(winner.name, { mode: "live", persist: true });
    const newContacts = await collectWinnerContacts(winner.name);
    const oldContacts = parseJsonArray<WinnerContact>(winner.contacts);
    const mergedContacts = mergeContacts(oldContacts, newContacts);
    const contactsAdded = Math.max(0, mergedContacts.length - oldContacts.length);

    const oldRegions = parseJsonArray<string>(winner.regions);
    const foundRegions = fw.announcements
      .map((a) => a.region)
      .filter((r): r is string => Boolean(r));
    const mergedRegions = Array.from(new Set([...oldRegions, ...foundRegions]));

    const status = `成功：关联 ${fw.totalAnnouncements} 条公告（新挖 +${fw.liveSavedCount}），联系方式 ${mergedContacts.length} 条（新增 +${contactsAdded}）`;

    await db.trackedWinner.update({
      where: { id: winner.id },
      data: {
        winCount: Math.max(winner.winCount, fw.totalAnnouncements),
        regions: mergedRegions as unknown as Prisma.InputJsonValue,
        contacts: mergedContacts as unknown as Prisma.InputJsonValue,
        lastScannedAt: new Date(),
        lastScanStatus: status,
      },
    });

    return {
      id: winner.id,
      name: winner.name,
      liveSaved: fw.liveSavedCount,
      totalAnnouncements: fw.totalAnnouncements,
      contactsTotal: mergedContacts.length,
      contactsAdded,
      status,
    };
  } catch (err) {
    const msg = `失败：${(err as Error).message}`;
    await db.trackedWinner.update({
      where: { id: winner.id },
      data: {
        lastScannedAt: new Date(),
        lastScanStatus: msg,
      },
    });
    throw err;
  }
}

/**
 * 仅刷新/搜集单个中标单位的联系方式
 */
export async function refreshWinnerContacts(id: string): Promise<{
  contacts: WinnerContact[];
  added: number;
}> {
  const winner = await db.trackedWinner.findUnique({ where: { id } });
  if (!winner) throw new Error("中标单位不存在");

  const found = await collectWinnerContacts(winner.name);
  const old = parseJsonArray<WinnerContact>(winner.contacts);
  const merged = mergeContacts(old, found);
  const added = Math.max(0, merged.length - old.length);

  await db.trackedWinner.update({
    where: { id: winner.id },
    data: {
      contacts: merged as unknown as Prisma.InputJsonValue,
      lastScanStatus: `联系方式已更新：共 ${merged.length} 条（新增 +${added}）`,
    },
  });

  return { contacts: merged, added };
}

/**
 * 扫描所有开启定期扫描（autoScan=true）的中标单位
 */
export async function scanTrackedWinnersBatch(dueOnly = true): Promise<{
  totalTargets: number;
  scanned: number;
  failed: number;
}> {
  const candidates = await db.trackedWinner.findMany({
    where: { autoScan: true },
    orderBy: [{ lastScannedAt: "asc" }, { createdAt: "asc" }],
  });

  const now = Date.now();
  const targets = dueOnly
    ? candidates.filter((w) => {
        if (!w.lastScannedAt) return true;
        const elapsedMs = now - w.lastScannedAt.getTime();
        return elapsedMs >= w.scanIntervalDays * 24 * 60 * 60 * 1000;
      })
    : candidates;

  let scanned = 0;
  let failed = 0;

  for (const w of targets) {
    try {
      await scanTrackedWinner(w.id);
      scanned++;
    } catch {
      failed++;
    }
  }

  return { totalTargets: targets.length, scanned, failed };
}
