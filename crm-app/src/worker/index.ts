import "dotenv/config";
import cron from "node-cron";
import { db } from "@/lib/db";
import { claimNextJob, completeJob, enqueueJob, failJob } from "./queue";
import { handleBroadCrawl } from "./handlers/broad-crawl";
import { handleCustomerScan } from "./handlers/customer-scan";
import { handleAttachParse, handleBriefGen } from "./handlers/brief-gen";
import { handleDailyBriefing } from "./handlers/daily-briefing";

async function dispatchJob(job: { id: string; type: string; payload: unknown }) {
  const payload =
    job.payload && typeof job.payload === "object"
      ? (job.payload as Record<string, unknown>)
      : {};

  switch (job.type) {
    case "BROAD_CRAWL":
      return handleBroadCrawl(payload);
    case "CUSTOMER_SCAN":
      return handleCustomerScan(payload);
    case "ATTACH_PARSE":
      return handleAttachParse(payload);
    case "BRIEF_GEN":
      return handleBriefGen(payload);
    case "DAILY_BRIEFING":
      return handleDailyBriefing(payload);
    default:
      throw new Error(`未知任务类型: ${job.type}`);
  }
}

async function processQueueBatch(maxJobs = 10): Promise<number> {
  let processed = 0;
  for (let i = 0; i < maxJobs; i++) {
    const job = await claimNextJob();
    if (!job) break;
    console.log(`[worker] 开始执行任务 ${job.id} (${job.type})`);
    try {
      const result = await dispatchJob(job);
      await completeJob(job.id, (result ?? {}) as Record<string, unknown>);
      console.log(`[worker] 任务完成 ${job.id} (${job.type})`);
    } catch (err) {
      console.error(`[worker] 任务失败 ${job.id} (${job.type}):`, err);
      await failJob(job.id, err);
    }
    processed++;
  }
  return processed;
}

/**
 * 为已到期需要定期巡检的客户投递反查任务
 */
async function scheduleDueCustomerWatches() {
  const candidates = await db.customer.findMany({
    where: {
      watchEnabled: true,
      stage: { in: ["POTENTIAL", "EXISTING"] },
      scanStatus: { notIn: ["QUEUED", "SCANNING"] },
    },
    take: 20,
  });

  const now = Date.now();
  let queued = 0;
  for (const c of candidates) {
    const intervalMs = (c.scanIntervalDays || 3) * 24 * 60 * 60 * 1000;
    const due = !c.lastScannedAt || now - c.lastScannedAt.getTime() >= intervalMs;
    if (due) {
      await enqueueJob({
        type: "CUSTOMER_SCAN",
        priority: 35,
        dedupeKey: `customer-scan:${c.id}`,
        payload: { customerId: c.id },
      });
      queued++;
    }
  }
  if (queued > 0) {
    console.log(`[worker] 定期巡检已入队 ${queued} 家客户`);
  }
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--daily-briefing")) {
    const res = await handleDailyBriefing();
    console.log("[worker] 每日商机早报生成完成:", res);
    return;
  }

  if (args.includes("--once")) {
    const n = await processQueueBatch(20);
    console.log(`[worker] 单次轮询结束，处理任务 ${n} 条`);
    return;
  }

  // 守护进程模式：每 5 秒消费异步队列 + 定时调度大盘采集、客户巡检与每日早报
  console.log("[worker] 独立后台 Worker 守护进程启动（每 5 秒轮询任务队列）...");

  // 每天 07:30 采集第一/二梯队官方源，08:00 汇编每日商机早报
  cron.schedule("30 7 * * *", async () => {
    await enqueueJob({
      type: "BROAD_CRAWL",
      priority: 45,
      dedupeKey: `broad-crawl:${new Date().toISOString().slice(0, 10)}`,
      payload: { maxTier: 2 },
    });
  });

  cron.schedule("0 8 * * *", async () => {
    await enqueueJob({
      type: "DAILY_BRIEFING",
      priority: 15,
      dedupeKey: `daily-briefing:${new Date().toISOString().slice(0, 10)}`,
      payload: {},
    });
  });

  // 每 6 小时检查到期巡检客户
  cron.schedule("15 */6 * * *", async () => {
    await scheduleDueCustomerWatches();
  });

  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await processQueueBatch(5);
    } catch (err) {
      console.error("[worker] 队列轮询异常:", err);
    } finally {
      busy = false;
    }
  }, 5000);
}

main().catch(async (err) => {
  console.error("[worker] 启动致命错误:", err);
  await db.$disconnect();
  process.exit(1);
});
