import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  DEFAULT_KEYWORD_CONFIG,
  evaluateTenderMatch,
  isKnownCompetitorName,
  type KeywordConfig,
} from "@/lib/keywords";
import {
  hashUrl,
  inferNoticeType,
  normalizeOrgName,
  parseAmountWan,
  splitOrgNames,
} from "@/lib/normalize";
import type { RawTenderItem } from "@/adapters/types";
import { enqueueJob } from "../queue";

export async function loadKeywordConfig(): Promise<KeywordConfig> {
  const row = await db.systemSetting.findUnique({
    where: { key: "keywords_config" },
  });
  if (!row || !row.value || typeof row.value !== "object") {
    return DEFAULT_KEYWORD_CONFIG;
  }
  const val = row.value as Partial<KeywordConfig>;
  return {
    groupA_hardware:
      Array.isArray(val.groupA_hardware) && val.groupA_hardware.length > 0
        ? val.groupA_hardware
        : DEFAULT_KEYWORD_CONFIG.groupA_hardware,
    groupB_projects:
      Array.isArray(val.groupB_projects) && val.groupB_projects.length > 0
        ? val.groupB_projects
        : DEFAULT_KEYWORD_CONFIG.groupB_projects,
    groupC_scenarios:
      Array.isArray(val.groupC_scenarios) && val.groupC_scenarios.length > 0
        ? val.groupC_scenarios
        : DEFAULT_KEYWORD_CONFIG.groupC_scenarios,
    groupD_reverseLookup:
      Array.isArray(val.groupD_reverseLookup) && val.groupD_reverseLookup.length > 0
        ? val.groupD_reverseLookup
        : DEFAULT_KEYWORD_CONFIG.groupD_reverseLookup,
    negativeNoise: Array.isArray(val.negativeNoise)
      ? val.negativeNoise
      : DEFAULT_KEYWORD_CONFIG.negativeNoise,
    priorityRegions:
      Array.isArray(val.priorityRegions) && val.priorityRegions.length > 0
        ? val.priorityRegions
        : DEFAULT_KEYWORD_CONFIG.priorityRegions,
    competitorNames:
      Array.isArray(val.competitorNames) && val.competitorNames.length > 0
        ? val.competitorNames
        : DEFAULT_KEYWORD_CONFIG.competitorNames,
  };
}

function detectContact(text: string): boolean {
  return /1[3-9]\d{9}|0\d{2,3}-?\d{7,8}|联系人[：:]/.test(text);
}

/**
 * 统一将一条采集到的标讯入库、打分、抽取甲/乙方客户，并投递后续附件解析与 AI 简报任务
 */
export async function ingestRawTender(
  raw: RawTenderItem,
  meta: {
    sourceId?: string;
    sourceName?: string;
    defaultRegion?: string;
    forceCustomerId?: string;
    forceRelationRole?: "PURCHASER" | "WINNER" | "MENTIONED";
    keywordConfig: KeywordConfig;
  },
): Promise<{ tenderId: string; created: boolean; matchStars: number; isNoise: boolean }> {
  const urlHash = hashUrl(raw.url);
  const existing = await db.tenderNotice.findUnique({
    where: { urlHash },
    select: { id: true, matchStars: true, isNoise: true },
  });

  if (existing) {
    if (meta.forceCustomerId) {
      await db.customerTenderLink
        .upsert({
          where: {
            customerId_tenderId_relationRole: {
              customerId: meta.forceCustomerId,
              tenderId: existing.id,
              relationRole: meta.forceRelationRole ?? "MENTIONED",
            },
          },
          update: {},
          create: {
            customerId: meta.forceCustomerId,
            tenderId: existing.id,
            relationRole: meta.forceRelationRole ?? "MENTIONED",
          },
        })
        .catch(() => {});
    }
    return {
      tenderId: existing.id,
      created: false,
      matchStars: existing.matchStars,
      isNoise: existing.isNoise,
    };
  }

  const amountWan = parseAmountWan(raw.amount);
  const region = raw.region || meta.defaultRegion || null;
  const evaluation = evaluateTenderMatch(
    {
      title: raw.title,
      content: raw.content,
      region,
      amountWan,
    },
    meta.keywordConfig,
  );

  const pubDate = raw.publishDate ? new Date(raw.publishDate) : null;
  const validPubDate = pubDate && !Number.isNaN(pubDate.getTime()) ? pubDate : null;
  const attachments = raw.attachments ?? [];

  const created = await db.tenderNotice.create({
    data: {
      urlHash,
      url: raw.url,
      title: raw.title.slice(0, 490),
      noticeType: raw.noticeType || inferNoticeType(raw.title),
      sourceId: meta.sourceId ?? null,
      sourceName: meta.sourceName ?? null,
      region: region ? region.slice(0, 120) : null,
      publishDate: validPubDate,
      content: raw.content ?? null,
      attachments: attachments as unknown as Prisma.InputJsonValue,
      attachStatus: attachments.length > 0 ? "PENDING" : "NONE",
      purchaser: raw.purchaser ? raw.purchaser.slice(0, 250) : null,
      winner: raw.winner ? raw.winner.slice(0, 250) : null,
      amount: raw.amount ? raw.amount.slice(0, 115) : null,
      amountWan,
      matchedKeywords: evaluation.matchedKeywords,
      matchScore: evaluation.score,
      matchStars: evaluation.stars,
      isNoise: evaluation.isNoise,
      hasContact: detectContact(raw.content ?? ""),
      aiBriefStatus: evaluation.isNoise ? "DONE" : "PENDING",
    },
  });

  // 自动关联甲/乙方客户，同时检测是否命中「已巡检客户」并标记异动
  await linkAndAlertCustomers(created.id, {
    purchaser: raw.purchaser,
    winner: raw.winner,
    region,
    isNoise: evaluation.isNoise,
    matchStars: evaluation.stars,
    forceCustomerId: meta.forceCustomerId,
    forceRelationRole: meta.forceRelationRole,
  });

  // 高价值标讯投递附件解析与 AI 简报任务
  if (!evaluation.isNoise) {
    if (attachments.length > 0 && (evaluation.stars >= 3 || meta.forceCustomerId)) {
      await enqueueJob({
        type: "ATTACH_PARSE",
        priority: 30,
        dedupeKey: `attach:${created.id}`,
        payload: { tenderId: created.id },
      });
    }
    if (evaluation.stars >= 2 || meta.forceCustomerId) {
      await enqueueJob({
        type: "BRIEF_GEN",
        priority: evaluation.stars >= 4 ? 20 : 40,
        dedupeKey: `brief:${created.id}`,
        payload: { tenderId: created.id },
      });
    }
  }

  return {
    tenderId: created.id,
    created: true,
    matchStars: evaluation.stars,
    isNoise: evaluation.isNoise,
  };
}

export async function linkAndAlertCustomers(
  tenderId: string,
  opts: {
    purchaser?: string | null;
    winner?: string | null;
    region?: string | null;
    isNoise: boolean;
    matchStars: number;
    forceCustomerId?: string;
    forceRelationRole?: "PURCHASER" | "WINNER" | "MENTIONED";
  },
) {
  if (opts.forceCustomerId) {
    await db.customerTenderLink
      .upsert({
        where: {
          customerId_tenderId_relationRole: {
            customerId: opts.forceCustomerId,
            tenderId,
            relationRole: opts.forceRelationRole ?? "MENTIONED",
          },
        },
        update: {},
        create: {
          customerId: opts.forceCustomerId,
          tenderId,
          relationRole: opts.forceRelationRole ?? "MENTIONED",
        },
      })
      .catch(() => {});
  }

  if (opts.isNoise || opts.matchStars < 2) return;

  const upsertRole = async (
    orgName: string,
    customerRole: "BUYER" | "INTEGRATOR",
    relationRole: "PURCHASER" | "WINNER",
  ) => {
    const norm = normalizeOrgName(orgName);
    if (!norm || norm.length < 4) return;

    let customer = await db.customer.findUnique({ where: { normalizedName: norm } });
    if (!customer) {
      const alias = await db.customerAlias.findUnique({
        where: { normalizedName: norm },
        include: { customer: true },
      });
      customer = alias?.customer ?? null;
    }

    if (!customer) {
      const isCompetitor =
        customerRole === "INTEGRATOR" && isKnownCompetitorName(orgName);
      customer = await db.customer.create({
        data: {
          name: orgName.slice(0, 180),
          normalizedName: norm,
          role: isCompetitor ? "COMPETITOR" : customerRole,
          stage: isCompetitor ? "COMPETITOR" : "DISCOVERED",
          source: "TENDER_AUTO",
          region: opts.region ? opts.region.slice(0, 80) : null,
          regions: opts.region ? [opts.region.slice(0, 80)] : [],
          watchEnabled: isCompetitor,
        },
      });
    } else {
      // 已标记为竞品的单位不自动改回甲方/乙方；其余单位根据需要升级角色
      const nextRole =
        customer.role === "COMPETITOR"
          ? "COMPETITOR"
          : customer.role !== customerRole && customer.role !== "BOTH"
            ? "BOTH"
            : customer.role;
      const shouldAlert =
        customer.watchEnabled &&
        (customer.stage === "POTENTIAL" ||
          customer.stage === "EXISTING" ||
          customer.stage === "COMPETITOR");

      if (nextRole !== customer.role || shouldAlert) {
        await db.customer.update({
          where: { id: customer.id },
          data: {
            role: nextRole,
            hasUnreadAlert: shouldAlert ? true : customer.hasUnreadAlert,
          },
        });
      }
    }

    await db.customerTenderLink
      .upsert({
        where: {
          customerId_tenderId_relationRole: {
            customerId: customer.id,
            tenderId,
            relationRole,
          },
        },
        update: {},
        create: {
          customerId: customer.id,
          tenderId,
          relationRole,
        },
      })
      .catch(() => {});
  };

  for (const p of splitOrgNames(opts.purchaser).slice(0, 2)) {
    await upsertRole(p, "BUYER", "PURCHASER").catch(() => {});
  }
  for (const w of splitOrgNames(opts.winner).slice(0, 3)) {
    await upsertRole(w, "INTEGRATOR", "WINNER").catch(() => {});
  }
}
