import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { loadKeywordConfig } from "@/worker/handlers/ingest";
import { enqueueJob } from "@/worker/queue";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const [keywordsConfig, sources, recentJobs] = await Promise.all([
    loadKeywordConfig(),
    db.dataSource.findMany({ orderBy: [{ tier: "asc" }, { code: "asc" }] }),
    db.crawlJob.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  return NextResponse.json({ keywordsConfig, sources, recentJobs });
}

const patchSettingsSchema = z.object({
  keywordsConfig: z
    .object({
      groupA_hardware: z.array(z.string().trim().min(1)).max(60),
      groupB_projects: z.array(z.string().trim().min(1)).max(60),
      groupC_scenarios: z.array(z.string().trim().min(1)).max(60),
      groupD_reverseLookup: z.array(z.string().trim().min(1)).max(40),
      negativeNoise: z.array(z.string().trim().min(1)).max(80),
      priorityRegions: z.array(z.string().trim().min(1)).max(40),
      competitorNames: z.array(z.string().trim().min(1)).max(80).optional(),
    })
    .optional(),
  toggleSource: z
    .object({
      id: z.string(),
      enabled: z.boolean(),
    })
    .optional(),
  triggerAction: z
    .enum(["BROAD_CRAWL_TIER1", "BROAD_CRAWL_ALL", "DAILY_BRIEFING"])
    .optional(),
});

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body = await req.json();
  const parsed = patchSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "配置格式无效" }, { status: 400 });
  }

  const d = parsed.data;

  if (d.keywordsConfig) {
    await db.systemSetting.upsert({
      where: { key: "keywords_config" },
      update: { value: d.keywordsConfig as unknown as Prisma.InputJsonValue },
      create: {
        key: "keywords_config",
        value: d.keywordsConfig as unknown as Prisma.InputJsonValue,
      },
    });
  }

  if (d.toggleSource) {
    await db.dataSource.update({
      where: { id: d.toggleSource.id },
      data: { enabled: d.toggleSource.enabled },
    });
  }

  let triggeredJobId: string | null = null;
  if (d.triggerAction === "BROAD_CRAWL_TIER1") {
    const job = await enqueueJob({
      type: "BROAD_CRAWL",
      priority: 25,
      dedupeKey: `manual-broad-t1:${Date.now()}`,
      payload: { maxTier: 1 },
    });
    triggeredJobId = job.id;
  } else if (d.triggerAction === "BROAD_CRAWL_ALL") {
    const job = await enqueueJob({
      type: "BROAD_CRAWL",
      priority: 30,
      dedupeKey: `manual-broad-all:${Date.now()}`,
      payload: { maxTier: 2 },
    });
    triggeredJobId = job.id;
  } else if (d.triggerAction === "DAILY_BRIEFING") {
    const job = await enqueueJob({
      type: "DAILY_BRIEFING",
      priority: 10,
      dedupeKey: `manual-briefing:${Date.now()}`,
      payload: {},
    });
    triggeredJobId = job.id;
  }

  return NextResponse.json({ ok: true, triggeredJobId });
}
