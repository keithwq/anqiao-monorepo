import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSourceAdapter } from "@/adapters/registry";
import { generateCustomerBrief } from "@/lib/ai/briefing";
import { ingestRawTender, loadKeywordConfig } from "./ingest";

/**
 * 引擎 A：客户定向反查 + 本地归集 + AI 客户画像简报生成
 */
export async function handleCustomerScan(payload: Record<string, unknown>) {
  const customerId = String(payload.customerId || "");
  if (!customerId) throw new Error("缺少 customerId");

  const customer = await db.customer.findUnique({
    where: { id: customerId },
    include: { aliases: true },
  });
  if (!customer) throw new Error(`客户不存在: ${customerId}`);

  await db.customer.update({
    where: { id: customer.id },
    data: { scanStatus: "SCANNING", lastScanMessage: "正在匹配本地库并定向反查官方源..." },
  });

  try {
    const keywordConfig = await loadKeywordConfig();

    // 1. 先做一次本地库深度模糊补齐（按全称与别名在标题/甲方/乙方/正文中查）
    const searchNames = Array.from(
      new Set([customer.name, customer.normalizedName, ...customer.aliases.map((a) => a.rawName)]),
    ).filter((n) => n.length >= 3);

    const localMatches = await db.tenderNotice.findMany({
      where: {
        OR: searchNames.flatMap((name) => [
          { purchaser: { contains: name } },
          { winner: { contains: name } },
          { title: { contains: name } },
        ]),
      },
      orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
      take: 40,
    });

    let localLinked = 0;
    for (const t of localMatches) {
      const role =
        t.winner && searchNames.some((n) => t.winner!.includes(n))
          ? "WINNER"
          : t.purchaser && searchNames.some((n) => t.purchaser!.includes(n))
            ? "PURCHASER"
            : "MENTIONED";
      await db.customerTenderLink
        .upsert({
          where: {
            customerId_tenderId_relationRole: {
              customerId: customer.id,
              tenderId: t.id,
              relationRole: role,
            },
          },
          update: {},
          create: {
            customerId: customer.id,
            tenderId: t.id,
            relationRole: role,
          },
        })
        .catch(() => {});
      localLinked++;
    }

    // 2. 调用政务定向反查适配器补全外网历史标讯（如开启 websearch 源）
    let webCreated = 0;
    const webSource = await db.dataSource.findFirst({
      where: { adapterType: "WEBSEARCH", enabled: true },
    });
    if (webSource) {
      const adapter = getSourceAdapter("WEBSEARCH");
      if (adapter?.reverseLookup) {
        const remoteItems = await adapter.reverseLookup({
          companyName: customer.name,
          extraTerms: keywordConfig.groupD_reverseLookup,
          maxResults: 8,
        });
        for (const item of remoteItems) {
          const res = await ingestRawTender(item, {
            sourceId: webSource.code,
            sourceName: "政务官网定向反查",
            forceCustomerId: customer.id,
            forceRelationRole:
              customer.role === "BUYER" ? "PURCHASER" : "WINNER",
            keywordConfig,
          });
          if (res.created) webCreated++;
        }
      }
    }

    // 3. 聚合该客户全部关联标讯，生成/刷新「AI 客户画像简报」
    const links = await db.customerTenderLink.findMany({
      where: { customerId: customer.id },
      include: { tender: true },
      orderBy: { tender: { publishDate: "desc" } },
      take: 30,
    });

    const regions = Array.from(
      new Set(
        links
          .map((l) => l.tender.region)
          .filter((r): r is string => Boolean(r)),
      ),
    ).slice(0, 8);

    const brief = await generateCustomerBrief({
      name: customer.name,
      role: customer.role,
      stage: customer.stage,
      region: customer.region || regions[0] || null,
      notes: customer.notes,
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
      where: { id: customer.id },
      data: {
        scanStatus: "DONE",
        lastScannedAt: new Date(),
        lastScanMessage: `本地命中 ${localLinked} 条，外网补全 ${webCreated} 条，共关联 ${links.length} 条标讯`,
        region: customer.region || regions[0] || null,
        regions: regions.length > 0 ? regions : (customer.regions as Prisma.InputJsonValue),
        aiBrief: brief as unknown as Prisma.InputJsonValue,
        aiBriefUpdatedAt: new Date(),
        hasUnreadAlert: webCreated > 0 ? true : customer.hasUnreadAlert,
      },
    });

    return {
      customerId: customer.id,
      localLinked,
      webCreated,
      totalTenders: links.length,
      briefBy: brief.generatedBy,
    };
  } catch (err) {
    await db.customer.update({
      where: { id: customer.id },
      data: {
        scanStatus: "FAILED",
        lastScanMessage: `反查失败: ${(err as Error).message.slice(0, 180)}`,
      },
    });
    throw err;
  }
}
