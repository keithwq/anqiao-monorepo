import "dotenv/config";
import { Prisma } from "@prisma/client";
import { db } from "../src/lib/db";
import { DEFAULT_KEYWORD_CONFIG, isKnownCompetitorName } from "../src/lib/keywords";
import { generateCustomerBrief } from "../src/lib/ai/briefing";
import { loadKeywordConfig } from "../src/worker/handlers/ingest";
import { handleDailyBriefing } from "../src/worker/handlers/daily-briefing";

async function main() {
  const cfg = await loadKeywordConfig();
  if (!cfg.competitorNames || cfg.competitorNames.length === 0) {
    cfg.competitorNames = DEFAULT_KEYWORD_CONFIG.competitorNames;
  }

  // 持久化最新含 competitorNames 的关键词配置
  await db.systemSetting.upsert({
    where: { key: "keywords_config" },
    update: { value: cfg as unknown as Prisma.InputJsonValue },
    create: {
      key: "keywords_config",
      value: cfg as unknown as Prisma.InputJsonValue,
    },
  });

  // 扫描并修正库中所有命中竞品名单的记录
  const all = await db.customer.findMany({
    select: { id: true, name: true, role: true, stage: true, region: true, notes: true },
  });

  let updatedCount = 0;
  for (const c of all) {
    if (!isKnownCompetitorName(c.name, cfg)) continue;
    const links = await db.customerTenderLink.findMany({
      where: { customerId: c.id },
      include: { tender: true },
      orderBy: { tender: { publishDate: "desc" } },
      take: 20,
    });

    const brief = await generateCustomerBrief({
      name: c.name,
      role: "COMPETITOR",
      stage: "COMPETITOR",
      region: c.region,
      notes: c.notes,
      tenders: links.map((l) => ({
        title: l.tender.title,
        noticeType: l.tender.noticeType,
        relationRole: l.relationRole,
        publishDate: l.tender.publishDate
          ? l.tender.publishDate.toISOString().slice(0, 10)
          : null,
        amount: l.tender.amount,
        region: l.tender.region,
        matchedKeywords: Array.isArray(l.tender.matchedKeywords)
          ? (l.tender.matchedKeywords as string[])
          : [],
      })),
    });

    await db.customer.update({
      where: { id: c.id },
      data: {
        role: "COMPETITOR",
        stage: "COMPETITOR",
        watchEnabled: true,
        aiBrief: brief as unknown as Prisma.InputJsonValue,
        aiBriefUpdatedAt: new Date(),
      },
    });
    console.log(
      `[reclassify] 已将「${c.name}」归入竞品雷达并刷新竞品态势简报 (${brief.generatedBy})`,
    );
    updatedCount++;
  }

  const res = await handleDailyBriefing();
  console.log(
    `[reclassify] 完成：修正竞品 ${updatedCount} 家，今日早报已重编:`,
    res,
  );
}

main()
  .catch((err) => {
    console.error("[reclassify] 失败:", err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
