import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { buildRuleTenderBrief, type TenderAIBrief } from "@/lib/ai/briefing";
import { enqueueJob } from "../queue";

export interface DailyBriefingAlert {
  customerId: string;
  customerName: string;
  customerRole: string;
  customerStage: string;
  latestTenderId: string;
  latestTenderTitle: string;
  latestTenderDate: string | null;
  summary: string;
}

/**
 * 每日商机早报编译器（严格遵守时效性契约）：
 * 1. 严禁超过 30 天的陈年旧标进入「今日商机早报」（历史旧标仅用于全量库与客户历史反查）
 * 2. 优先从近 7 天内精选非噪音标讯，不足 12 条时仅从近 30 天内补齐，并按星级与发布时间排序
 * 3. 自动将高星新鲜标讯入队深度 AI 简报蒸馏，确保早报越看越准
 */
export async function handleDailyBriefing(payload: Record<string, unknown> = {}) {
  const briefDate =
    typeof payload.briefDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(payload.briefDate)
      ? payload.briefDate
      : new Date().toISOString().slice(0, 10);

  const anchor = new Date(`${briefDate}T23:59:59.999Z`);
  const cutoff7d = new Date(anchor.getTime() - 7 * 24 * 60 * 60 * 1000);
  const cutoff30d = new Date(anchor.getTime() - 30 * 24 * 60 * 60 * 1000);

  // 第 1 优先级：近 7 天内新鲜非噪音标讯
  const fresh7d = await db.tenderNotice.findMany({
    where: {
      isNoise: false,
      salesStatus: { not: "IGNORED" },
      publishDate: { gte: cutoff7d },
      matchStars: { gte: 1 },
    },
    orderBy: [
      { matchStars: "desc" },
      { publishDate: "desc" },
      { matchScore: "desc" },
    ],
    take: 12,
  });

  const pickedIds = new Set(fresh7d.map((t) => t.id));
  const topTenders = [...fresh7d];

  // 若近 7 天不足 12 条，仅从近 30 天内高匹配标讯补齐（绝对不越过 30 天红线）
  if (topTenders.length < 12) {
    const need = 12 - topTenders.length;
    const fresh30d = await db.tenderNotice.findMany({
      where: {
        isNoise: false,
        salesStatus: { not: "IGNORED" },
        publishDate: { gte: cutoff30d, lt: cutoff7d },
        matchStars: { gte: 2 },
        ...(pickedIds.size > 0 ? { id: { notIn: Array.from(pickedIds) } } : {}),
      },
      orderBy: [
        { matchStars: "desc" },
        { publishDate: "desc" },
        { matchScore: "desc" },
      ],
      take: need,
    });
    topTenders.push(...fresh30d);
  }

  // 对尚未生成简报的新鲜 Top 标讯，立刻写入规则兜底并投递后台 AI 深度简报任务
  for (let i = 0; i < topTenders.length; i++) {
    const t = topTenders[i];
    if (!t.aiBrief) {
      const ruleBrief: TenderAIBrief = buildRuleTenderBrief({
        title: t.title,
        noticeType: t.noticeType,
        purchaser: t.purchaser,
        winner: t.winner,
        amount: t.amount,
        region: t.region,
        matchedKeywords: Array.isArray(t.matchedKeywords)
          ? (t.matchedKeywords as string[])
          : [],
        matchStars: t.matchStars,
        content: t.content,
        attachmentText: t.attachmentText,
      });
      await db.tenderNotice.update({
        where: { id: t.id },
        data: { aiBrief: ruleBrief as unknown as Prisma.InputJsonValue },
      });
    }
    if (i < 6 && t.aiBriefStatus !== "DONE") {
      await enqueueJob({
        type: "BRIEF_GEN",
        priority: 22,
        dedupeKey: `brief:${t.id}`,
        payload: { tenderId: t.id },
      }).catch(() => {});
    }
  }

  // 重点客户与竞品异动：同样限定近 30 天内的新标讯异动，并严格区分客户 vs 竞品文案
  const watchedCustomers = await db.customer.findMany({
    where: {
      stage: { in: ["POTENTIAL", "EXISTING", "COMPETITOR"] },
      watchEnabled: true,
    },
    include: {
      tenderLinks: {
        where: { tender: { publishDate: { gte: cutoff30d }, isNoise: false } },
        include: { tender: true },
        orderBy: { tender: { publishDate: "desc" } },
        take: 1,
      },
    },
    orderBy: [{ hasUnreadAlert: "desc" }, { updatedAt: "desc" }],
    take: 12,
  });

  const customerAlerts: DailyBriefingAlert[] = [];
  for (const c of watchedCustomers) {
    const latest = c.tenderLinks[0]?.tender;
    if (!latest) continue;
    const isComp = c.role === "COMPETITOR" || c.stage === "COMPETITOR";
    customerAlerts.push({
      customerId: c.id,
      customerName: c.name,
      customerRole: isComp ? "COMPETITOR" : c.role,
      customerStage: isComp ? "COMPETITOR" : c.stage,
      latestTenderId: latest.id,
      latestTenderTitle: latest.title,
      latestTenderDate: latest.publishDate
        ? latest.publishDate.toISOString().slice(0, 10)
        : null,
      summary: isComp
        ? `竞品动向：参与「${latest.title.slice(0, 42)}」，建议反挖其采购甲方或关注区域替代机会`
        : c.stage === "EXISTING"
          ? `现有客户近期关联新项目：${latest.title.slice(0, 46)}，建议排查二次配套/扩建机会`
          : `潜在客户近期新标讯动态：${latest.title.slice(0, 46)}`,
    });
  }

  const recent7dCount = await db.tenderNotice.count({
    where: { isNoise: false, publishDate: { gte: cutoff7d } },
  });
  const recent30dCount = await db.tenderNotice.count({
    where: { isNoise: false, publishDate: { gte: cutoff30d } },
  });
  const highValue30dCount = await db.tenderNotice.count({
    where: {
      isNoise: false,
      publishDate: { gte: cutoff30d },
      matchStars: { gte: 4 },
    },
  });
  const watchedCount = await db.customer.count({
    where: { stage: { in: ["POTENTIAL", "EXISTING"] } },
  });

  const mustSeeCount = topTenders.filter((t) => t.matchStars >= 4).length;
  const headline = `${briefDate} 商机早报：近 7 天新标 ${recent7dCount} 条 · 精选 ${topTenders.length} 条近期商机（${mustSeeCount} 条必看）`;
  const summaryText = `已严格过滤超过 30 天的历史旧标及后勤噪音：近 30 天有效标讯 ${recent30dCount} 条（4~5 星必看 ${highValue30dCount} 条），追踪重点客户 ${watchedCount} 家、近期异动 ${customerAlerts.length} 条。`;

  const briefing = await db.dailyBriefing.upsert({
    where: { briefDate },
    update: {
      headline,
      summaryText,
      stats: {
        totalValid: recent30dCount,
        recent7dCount,
        highValueCount: highValue30dCount,
        watchedCount,
        alertCount: customerAlerts.length,
      } as Prisma.InputJsonValue,
      topTenderIds: topTenders.map((t) => t.id) as Prisma.InputJsonValue,
      customerAlerts: customerAlerts as unknown as Prisma.InputJsonValue,
      generatedAt: new Date(),
    },
    create: {
      briefDate,
      headline,
      summaryText,
      stats: {
        totalValid: recent30dCount,
        recent7dCount,
        highValueCount: highValue30dCount,
        watchedCount,
        alertCount: customerAlerts.length,
      } as Prisma.InputJsonValue,
      topTenderIds: topTenders.map((t) => t.id) as Prisma.InputJsonValue,
      customerAlerts: customerAlerts as unknown as Prisma.InputJsonValue,
    },
  });

  return {
    briefDate: briefing.briefDate,
    recent7dCount,
    recent30dCount,
    topCount: topTenders.length,
    alertCount: customerAlerts.length,
  };
}
