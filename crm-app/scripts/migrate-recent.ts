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

/**
 * 优先迁移最近 90 天（2026-09 至今）的新鲜标讯：
 * 先走 publishDate 覆盖索引仅查 ID 列表（零 MediumText filesort），再按 25 条一批用主键 IN 迁入。
 */
async function main() {
  const since = process.argv[2] || "2026-09-01";
  console.log(`[migrate-recent] 拉取 ${since} 以来最新标讯 ID 列表（纯索引查询）...`);

  const idRows = await db.$queryRawUnsafe<Array<{ id: string }>>(
    `SELECT id FROM crm_announcements WHERE publishDate >= ? ORDER BY publishDate DESC`,
    since,
  );
  console.log(`[migrate-recent] 命中 ${idRows.length} 条近期标讯，开始分批迁入...`);

  const existingCustomers = await db.customer.findMany({
    select: { id: true, normalizedName: true },
  });
  const customerIdByNorm = new Map<string, string>(
    existingCustomers.map((c) => [c.normalizedName, c.id]),
  );

  const existingHashes = new Set(
    (await db.tenderNotice.findMany({ select: { urlHash: true } })).map(
      (x) => x.urlHash,
    ),
  );

  let inserted = 0;
  let totalCustomers = 0;
  let totalLinks = 0;
  const BATCH = 25;

  for (let i = 0; i < idRows.length; i += BATCH) {
    const batchIds = idRows.slice(i, i + BATCH).map((r) => r.id);
    const placeholders = batchIds.map(() => "?").join(",");
    const anns = await db.$queryRawUnsafe<LegacyAnnouncementRow[]>(
      `SELECT id, title, url, sourceId, region, category, publishDate, LEFT(content, 5000) AS content, attachments, LEFT(attachmentText, 5000) AS attachmentText, purchaser, winner, amount, createdAt FROM crm_announcements WHERE id IN (${placeholders})`,
      ...batchIds,
    );

    const tenderRows: Prisma.TenderNoticeCreateManyInput[] = [];
    const autoCustomerRows: Prisma.CustomerCreateManyInput[] = [];
    const linkRows: Prisma.CustomerTenderLinkCreateManyInput[] = [];
    const seenLink = new Set<string>();

    const getOrQueueCustomer = (
      rawName: string,
      role: "BUYER" | "INTEGRATOR",
      region: string | null,
    ): string | null => {
      const norm = normalizeOrgName(rawName);
      if (!norm || norm.length < 4) return null;
      const hit = customerIdByNorm.get(norm);
      if (hit) return hit;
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
          if (cid && !seenLink.has(key)) {
            seenLink.add(key);
            linkRows.push({
              customerId: cid,
              tenderId: tid,
              relationRole: "PURCHASER",
            });
          }
        }
        for (const w of splitOrgNames(a.winner).slice(0, 3)) {
          const cid = getOrQueueCustomer(w, "INTEGRATOR", a.region);
          const key = `${cid}:${tid}:WINNER`;
          if (cid && !seenLink.has(key)) {
            seenLink.add(key);
            linkRows.push({
              customerId: cid,
              tenderId: tid,
              relationRole: "WINNER",
            });
          }
        }
      }
    }

    if (tenderRows.length > 0) {
      await db.tenderNotice.createMany({ data: tenderRows, skipDuplicates: true });
    }
    if (autoCustomerRows.length > 0) {
      await db.customer.createMany({
        data: autoCustomerRows,
        skipDuplicates: true,
      });
    }
    if (linkRows.length > 0) {
      await db.customerTenderLink.createMany({
        data: linkRows,
        skipDuplicates: true,
      });
    }

    inserted += tenderRows.length;
    totalCustomers += autoCustomerRows.length;
    totalLinks += linkRows.length;
    if ((i + BATCH) % 100 === 0 || i + BATCH >= idRows.length) {
      console.log(
        `[migrate-recent] 进度 ${Math.min(i + BATCH, idRows.length)}/${idRows.length}（新增标讯 ${inserted}，新客户 ${totalCustomers}，关联 ${totalLinks}）`,
      );
    }
  }

  console.log(
    `[migrate-recent] 完成！新增近期标讯 ${inserted} 条，新发现客户 ${totalCustomers} 家，关联 ${totalLinks} 条。`,
  );
}

main()
  .catch((err) => {
    console.error("[migrate-recent] 失败:", err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
