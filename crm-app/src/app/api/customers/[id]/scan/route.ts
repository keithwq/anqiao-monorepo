import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { enqueueJob } from "@/worker/queue";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { id } = await context.params;
  const customer = await db.customer.findUnique({ where: { id } });
  if (!customer) {
    return NextResponse.json({ error: "客户不存在" }, { status: 404 });
  }

  await db.customer.update({
    where: { id },
    data: {
      scanStatus: "QUEUED",
      lastScanMessage: "已入队，等待后台 Worker 执行定向深挖与画像更新...",
    },
  });

  const job = await enqueueJob({
    type: "CUSTOMER_SCAN",
    priority: 10,
    dedupeKey: `customer-scan:${id}`,
    payload: { customerId: id },
  });

  return NextResponse.json({ ok: true, jobId: job.id });
}
