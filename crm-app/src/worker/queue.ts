import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export type JobType =
  | "BROAD_CRAWL"
  | "CUSTOMER_SCAN"
  | "ATTACH_PARSE"
  | "BRIEF_GEN"
  | "DAILY_BRIEFING";

/**
 * 投递异步任务到持久化队列（带 dedupeKey 防重复排队），Web 层毫秒级返回。
 */
export async function enqueueJob(input: {
  type: JobType;
  payload?: Record<string, unknown>;
  priority?: number;
  dedupeKey?: string;
  scheduledFor?: Date;
}) {
  if (input.dedupeKey) {
    const existing = await db.crawlJob.findFirst({
      where: {
        dedupeKey: input.dedupeKey,
        status: { in: ["QUEUED", "RUNNING"] },
      },
    });
    if (existing) return existing;
  }

  return db.crawlJob.create({
    data: {
      type: input.type,
      status: "QUEUED",
      priority: input.priority ?? 50,
      dedupeKey: input.dedupeKey ?? null,
      payload: (input.payload ?? {}) as Prisma.InputJsonValue,
      scheduledFor: input.scheduledFor ?? new Date(),
    },
  });
}

/**
 * 抢占下一条待执行任务（按优先级升序、创建时间升序）
 */
export async function claimNextJob() {
  const now = new Date();
  const candidate = await db.crawlJob.findFirst({
    where: {
      status: "QUEUED",
      scheduledFor: { lte: now },
    },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
  });
  if (!candidate) return null;

  const updated = await db.crawlJob.updateMany({
    where: { id: candidate.id, status: "QUEUED" },
    data: {
      status: "RUNNING",
      startedAt: now,
      attempts: { increment: 1 },
    },
  });
  if (updated.count === 0) return null;

  return db.crawlJob.findUnique({ where: { id: candidate.id } });
}

export async function completeJob(
  jobId: string,
  result: Record<string, unknown>,
) {
  return db.crawlJob.update({
    where: { id: jobId },
    data: {
      status: "DONE",
      result: result as Prisma.InputJsonValue,
      finishedAt: new Date(),
      errorText: null,
    },
  });
}

export async function failJob(jobId: string, err: unknown) {
  const job = await db.crawlJob.findUnique({ where: { id: jobId } });
  const message = err instanceof Error ? err.message : String(err);
  const canRetry = job && job.attempts < job.maxAttempts;

  return db.crawlJob.update({
    where: { id: jobId },
    data: {
      status: canRetry ? "QUEUED" : "FAILED",
      errorText: message.slice(0, 2000),
      scheduledFor: canRetry
        ? new Date(Date.now() + job.attempts * 60_000)
        : undefined,
      finishedAt: canRetry ? null : new Date(),
    },
  });
}
