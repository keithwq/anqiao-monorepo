import "dotenv/config";
import { Prisma } from "@prisma/client";
import { db } from "../src/lib/db";
import {
  DEFAULT_KEYWORD_CONFIG,
  evaluateTenderMatch,
} from "../src/lib/keywords";
import { buildRuleTenderBrief } from "../src/lib/ai/briefing";
import { handleDailyBriefing } from "../src/worker/handlers/daily-briefing";

interface LightTenderRow {
  id: string;
  title: string;
  noticeType: string;
  content: string | null;
  attachmentText: string | null;
  region: string | null;
  amount: string | null;
  amountWan: number | null;
  purchaser: string | null;
  winner: string | null;
}

async function main() {
  console.log("[rescore] 写入「硬件为主 + 系统集成」精准词表...");
  await db.systemSetting.upsert({
    where: { key: "keywords_config" },
    update: { value: DEFAULT_KEYWORD_CONFIG as unknown as Prisma.InputJsonValue },
    create: {
      key: "keywords_config",
      value: DEFAULT_KEYWORD_CONFIG as unknown as Prisma.InputJsonValue,
    },
  });

  let lastId = "";
  let scanned = 0;
  let totalValid = 0;
  let totalNoise = 0;
  const BATCH = 50;

  while (true) {
    const rows = await db.$queryRawUnsafe<LightTenderRow[]>(
      `SELECT id, title, noticeType, LEFT(content, 2000) AS content, LEFT(attachmentText, 1500) AS attachmentText, region, amount, amountWan, purchaser, winner FROM aq_tender_notices WHERE id > ? ORDER BY id ASC LIMIT ${BATCH}`,
      lastId,
    );
    if (rows.length === 0) break;
    lastId = rows[rows.length - 1].id;

    const noiseIds: string[] = [];
    for (const r of rows) {
      const ev = evaluateTenderMatch(
        {
          title: r.title,
          content: r.content,
          attachmentText: r.attachmentText,
          region: r.region,
          amountWan: r.amountWan,
        },
        DEFAULT_KEYWORD_CONFIG,
      );
      if (ev.isNoise) {
        noiseIds.push(r.id);
        totalNoise++;
      } else {
        totalValid++;
        const ruleBrief = buildRuleTenderBrief({
          title: r.title,
          noticeType: r.noticeType,
          purchaser: r.purchaser,
          winner: r.winner,
          amount: r.amount,
          region: r.region,
          matchedKeywords: ev.matchedKeywords,
          matchStars: ev.stars,
          content: r.content,
          attachmentText: r.attachmentText,
        });
        await db.tenderNotice.update({
          where: { id: r.id },
          data: {
            isNoise: false,
            matchedKeywords: ev.matchedKeywords,
            matchScore: ev.score,
            matchStars: ev.stars,
            aiBrief: ruleBrief as unknown as Prisma.InputJsonValue,
          },
        });
      }
    }

    if (noiseIds.length > 0) {
      await db.tenderNotice.updateMany({
        where: { id: { in: noiseIds } },
        data: {
          isNoise: true,
          matchScore: 0,
          matchStars: 1,
          matchedKeywords: [],
        },
      });
    }

    scanned += rows.length;
    console.log(
      `[rescore] 已重算 ${scanned} 条（有效硬件/集成 ${totalValid}，过滤纯服务/后勤噪音 ${totalNoise}）`,
    );
    if (rows.length < BATCH) break;
  }

  const briefRes = await handleDailyBriefing();
  console.log("[rescore] 今日商机早报已按精准硬件/集成规则重编:", briefRes);

  const sampleTop = await db.tenderNotice.findMany({
    where: { isNoise: false },
    orderBy: [{ publishDate: "desc" }, { matchStars: "desc" }],
    take: 10,
    select: {
      title: true,
      publishDate: true,
      matchStars: true,
      matchedKeywords: true,
    },
  });
  console.log(
    "[rescore] 最新有效硬件/集成标讯 Top 10:",
    sampleTop.map((s) => ({
      date: s.publishDate?.toISOString().slice(0, 10),
      stars: s.matchStars,
      kws: s.matchedKeywords,
      title: s.title,
    })),
  );
}

main()
  .catch((err) => {
    console.error("[rescore] 失败:", err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
