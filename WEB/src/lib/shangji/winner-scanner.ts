import { Prisma } from "@prisma/client";
import { db } from "./db";
import { normalizeUnitName } from "./normalize";
import { runFlywheel } from "./flywheel";
import {
  collectWinnerContacts,
  mergeContacts,
  parseJsonArray,
  type WinnerContact,
} from "./contacts";

function splitUnits(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[、,，;；/]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s !== "null" && s !== "无");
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
          autoScan: false, // 同步来的默认不自动扫描，打上标签或手动开启后纳入定期扫描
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
        winCount: fw.totalAnnouncements,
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
 * dueOnly=true 时仅扫描到期（从未扫描或超过 scanIntervalDays 天）的单位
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
