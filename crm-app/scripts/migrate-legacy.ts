import "dotenv/config";
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "../src/lib/db";
import {
  hashUrl,
  inferNoticeType,
  normalizeOrgName,
  parseAmountWan,
  splitOrgNames,
} from "../src/lib/normalize";
import { DEFAULT_KEYWORD_CONFIG, evaluateTenderMatch } from "../src/lib/keywords";

interface LegacyAnnouncementRow {
  id: string;
  title: string;
  url: string;
  sourceId: string;
  region: string | null;
  category: string | null;
  publishDate: Date | null;
  content: string | null;
  attachments: unknown;
  attachmentText: string | null;
  purchaser: string | null;
  winner: string | null;
  amount: string | null;
  createdAt: Date;
}

interface LegacyWinnerRow {
  id: string;
  name: string;
  normalizedName: string;
  tags: unknown;
  autoScan: number | boolean;
  scanIntervalDays: number;
  contacts: unknown;
  notes: string | null;
  regions: unknown;
  lastScannedAt: Date | null;
  lastScanStatus: string | null;
  createdAt: Date;
}

interface LegacyUserRow {
  username: string;
  passwordHash: string;
  role: string;
}

function parseJsonArray<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function detectContactInText(text: string): boolean {
  return /1[3-9]\d{9}|0\d{2,3}-?\d{7,8}|联系人[：:]/.test(text);
}

function cuidLike(): string {
  return `aq${Date.now().toString(36)}${crypto.randomBytes(6).toString("hex")}`;
}

async function chunkRun<T>(
  list: T[],
  size: number,
  fn: (chunk: T[]) => Promise<void>,
) {
  for (let i = 0; i < list.length; i += size) {
    await fn(list.slice(i, i + size));
  }
}

/**
 * 批量无损迁移脚本：从旧表 crm_* 平滑迁入新表 aq_*，绝不修改或删除旧表数据。
 */
async function main() {
  console.log("[migrate-legacy] 开始批量无损迁移旧 MySQL 数据 -> aq_* ...");

  // 1. 迁移旧账号（若 admin 已存在则跳过，保留 seed 的 admin/anqiao2026）
  try {
    const legacyUsers = await db.$queryRawUnsafe<LegacyUserRow[]>(
      `SELECT username, passwordHash, role FROM crm_users`,
    );
    for (const u of legacyUsers) {
      await db.user.upsert({
        where: { username: u.username },
        update: {},
        create: {
          username: u.username,
          displayName: u.username === "admin" ? "安樵管理员" : u.username,
          passwordHash: u.passwordHash,
          role: (u.role || "ADMIN").toUpperCase(),
          active: true,
        },
      });
    }
    console.log(`[migrate-legacy] 账号同步完成：${legacyUsers.length} 条`);
  } catch (e) {
    console.warn("[migrate-legacy] 跳过 crm_users:", (e as Error).message);
  }

  // 2. 批量迁移旧中标商追踪库 -> aq_customers + aq_contacts
  const existingCustomers = await db.customer.findMany({
    select: { id: true, normalizedName: true },
  });
  const customerIdByNorm = new Map<string, string>(
    existingCustomers.map((c) => [c.normalizedName, c.id]),
  );

  try {
    const winners = await db.$queryRawUnsafe<LegacyWinnerRow[]>(
      `SELECT id, name, normalizedName, tags, autoScan, scanIntervalDays, contacts, notes, regions, lastScannedAt, lastScanStatus, createdAt FROM crm_tracked_winners`,
    );

    const newCustomerRows: Prisma.CustomerCreateManyInput[] = [];
    const newContactRows: Prisma.ContactCreateManyInput[] = [];

    for (const w of winners) {
      const norm = normalizeOrgName(w.normalizedName || w.name);
      if (!norm || norm.length < 3 || customerIdByNorm.has(norm)) continue;
      const cid = cuidLike();
      customerIdByNorm.set(norm, cid);
      const regions = parseJsonArray<string>(w.regions).slice(0, 12);
      const tags = parseJsonArray<string>(w.tags).slice(0, 12);
      newCustomerRows.push({
        id: cid,
        name: w.name.slice(0, 180),
        normalizedName: norm,
        role: "INTEGRATOR",
        stage: "POTENTIAL",
        source: "LEGACY_MIGRATION",
        region: regions[0] ?? null,
        regions,
        tags,
        notes: w.notes ?? null,
        watchEnabled: Boolean(w.autoScan),
        scanIntervalDays: w.scanIntervalDays || 3,
        scanStatus: w.lastScannedAt ? "DONE" : "IDLE",
        lastScannedAt: w.lastScannedAt,
        lastScanMessage: w.lastScanStatus,
        createdAt: w.createdAt,
      });

      const rawContacts = parseJsonArray<{
        type?: string;
        value?: string;
        label?: string;
      }>(w.contacts);
      const seenC = new Set<string>();
      for (const rc of rawContacts) {
        if (!rc?.value) continue;
        const t = String(rc.type || "PHONE").toUpperCase();
        const val = String(rc.value).trim().slice(0, 240);
        if (!val || seenC.has(`${t}::${val}`)) continue;
        seenC.add(`${t}::${val}`);
        newContactRows.push({
          customerId: cid,
          type: t,
          value: val,
          roleLabel: rc.label ? String(rc.label).slice(0, 110) : null,
          source: "LEGACY_MIGRATION",
        });
      }
    }

    await chunkRun(newCustomerRows, 100, async (batch) => {
      await db.customer.createMany({ data: batch, skipDuplicates: true });
    });
    await chunkRun(newContactRows, 200, async (batch) => {
      await db.contact.createMany({ data: batch, skipDuplicates: true });
    });
    console.log(
      `[migrate-legacy] 中标商迁入完成：新增客户 ${newCustomerRows.length} 家，联系人 ${newContactRows.length} 条`,
    );
  } catch (e) {
    console.warn("[migrate-legacy] 跳过 crm_tracked_winners:", (e as Error).message);
  }

  // 3. 分页流式迁移旧公告库（每批 150 条，避免单次拉取全部 MediumText 堵塞隧道）
  const existingHashes = new Set(
    (await db.tenderNotice.findMany({ select: { urlHash: true } })).map(
      (x) => x.urlHash,
    ),
  );

  let lastId = "";
  let processed = 0;
  const PAGE = 25;
  let totalTenders = 0;
  let totalAutoCustomers = 0;
  let totalLinks = 0;

  while (true) {
    const anns = await db.$queryRawUnsafe<LegacyAnnouncementRow[]>(
      `SELECT id, title, url, sourceId, region, category, publishDate, LEFT(content, 6000) AS content, attachments, LEFT(attachmentText, 6000) AS attachmentText, purchaser, winner, amount, createdAt FROM crm_announcements WHERE id > ? ORDER BY id ASC LIMIT ${PAGE}`,
      lastId,
    );
    if (anns.length === 0) break;
    lastId = anns[anns.length - 1].id;

    const tenderRows: Prisma.TenderNoticeCreateManyInput[] = [];
    const autoCustomerRows: Prisma.CustomerCreateManyInput[] = [];
    const linkRows: Prisma.CustomerTenderLinkCreateManyInput[] = [];
    const seenLinkKey = new Set<string>();

    const getOrQueueCustomer = (
      rawName: string,
      role: "BUYER" | "INTEGRATOR",
      region: string | null,
    ): string | null => {
      const norm = normalizeOrgName(rawName);
      if (!norm || norm.length < 4) return null;
      const existing = customerIdByNorm.get(norm);
      if (existing) return existing;
      const cid = cuidLike();
      customerIdByNorm.set(norm, cid);
      autoCustomerRows.push({
        id: cid,
        name: rawName.slice(0, 180),
        normalizedName: norm,
        role,
        stage: "DISCOVERED",
        source: "TENDER_AUTO",
        region: region ? region.slice(0, 80) : null,
        regions: region ? [region.slice(0, 80)] : [],
        watchEnabled: false,
      });
      return cid;
    };

    for (const a of anns) {
      if (!a.url || !a.title) continue;
      const uHash = hashUrl(a.url);
      if (existingHashes.has(uHash)) continue;
      existingHashes.add(uHash);

      const tid = cuidLike();
      const amountWan = parseAmountWan(a.amount);
      const evaluation = evaluateTenderMatch(
        {
          title: a.title,
          content: a.content,
          attachmentText: a.attachmentText,
          region: a.region,
          amountWan,
        },
        DEFAULT_KEYWORD_CONFIG,
      );
      const attachments = parseJsonArray<Record<string, unknown>>(a.attachments);
      const hasContact = detectContactInText(
        `${a.content ?? ""}\n${a.attachmentText ?? ""}`,
      );

      tenderRows.push({
        id: tid,
        urlHash: uHash,
        url: a.url,
        title: a.title.slice(0, 490),
        noticeType: inferNoticeType(a.title, a.category ?? undefined),
        sourceId: a.sourceId,
        sourceName: a.category ?? null,
        region: a.region ? a.region.slice(0, 120) : null,
        publishDate: a.publishDate,
        content: a.content ?? null,
        attachments: attachments as Prisma.InputJsonValue,
        attachmentText: a.attachmentText ?? null,
        attachStatus: a.attachmentText
          ? "DONE"
          : attachments.length > 0
            ? "PENDING"
            : "NONE",
        purchaser: a.purchaser ? a.purchaser.slice(0, 250) : null,
        winner: a.winner ? a.winner.slice(0, 250) : null,
        amount: a.amount ? a.amount.slice(0, 115) : null,
        amountWan,
        matchedKeywords: evaluation.matchedKeywords,
        matchScore: evaluation.score,
        matchStars: evaluation.stars,
        isNoise: evaluation.isNoise,
        hasContact,
        aiBriefStatus: evaluation.isNoise ? "DONE" : "PENDING",
        createdAt: a.createdAt,
      });

      if (!evaluation.isNoise && evaluation.stars >= 2) {
        for (const p of splitOrgNames(a.purchaser).slice(0, 2)) {
          const cid = getOrQueueCustomer(p, "BUYER", a.region);
          const key = `${cid}:${tid}:PURCHASER`;
          if (cid && !seenLinkKey.has(key)) {
            seenLinkKey.add(key);
            linkRows.push({ customerId: cid, tenderId: tid, relationRole: "PURCHASER" });
          }
        }
        for (const w of splitOrgNames(a.winner).slice(0, 3)) {
          const cid = getOrQueueCustomer(w, "INTEGRATOR", a.region);
          const key = `${cid}:${tid}:WINNER`;
          if (cid && !seenLinkKey.has(key)) {
            seenLinkKey.add(key);
            linkRows.push({ customerId: cid, tenderId: tid, relationRole: "WINNER" });
          }
        }
      }
    }

    if (tenderRows.length > 0) {
      await db.tenderNotice.createMany({ data: tenderRows, skipDuplicates: true });
    }
    if (autoCustomerRows.length > 0) {
      await db.customer.createMany({ data: autoCustomerRows, skipDuplicates: true });
    }
    if (linkRows.length > 0) {
      await db.customerTenderLink.createMany({ data: linkRows, skipDuplicates: true });
    }

    totalTenders += tenderRows.length;
    totalAutoCustomers += autoCustomerRows.length;
    totalLinks += linkRows.length;
    processed += anns.length;
    console.log(
      `[migrate-legacy] 已处理 ${processed} 条（本批新增标讯 ${tenderRows.length}，关联 ${linkRows.length}）`,
    );
    if (anns.length < PAGE) break;
  }

  console.log(
    `[migrate-legacy] 全部完成：迁入标讯 ${totalTenders} 条，新发现甲/乙方客户 ${totalAutoCustomers} 家，建立客户-标讯关联 ${totalLinks} 条！`,
  );
}

main()
  .catch((err) => {
    console.error("[migrate-legacy] 失败:", err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
