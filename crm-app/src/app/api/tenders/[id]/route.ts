import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { buildRuleTenderBrief } from "@/lib/ai/briefing";
import { enqueueJob } from "@/worker/queue";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { id } = await context.params;
  const tender = await db.tenderNotice.findUnique({
    where: { id },
    include: {
      customerLinks: {
        include: {
          customer: {
            select: { id: true, name: true, role: true, stage: true },
          },
        },
      },
      contacts: { orderBy: { createdAt: "desc" } },
      followups: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { author: { select: { displayName: true } } },
      },
    },
  });

  if (!tender) {
    return NextResponse.json({ error: "标讯不存在" }, { status: 404 });
  }

  return NextResponse.json({
    tender: {
      ...tender,
      aiBrief:
        tender.aiBrief ??
        buildRuleTenderBrief({
          title: tender.title,
          noticeType: tender.noticeType,
          purchaser: tender.purchaser,
          winner: tender.winner,
          amount: tender.amount,
          region: tender.region,
          matchedKeywords: Array.isArray(tender.matchedKeywords)
            ? (tender.matchedKeywords as string[])
            : [],
          matchStars: tender.matchStars,
          content: tender.content,
          attachmentText: tender.attachmentText,
        }),
    },
  });
}

const patchSchema = z.object({
  salesStatus: z.enum(["NEW", "STARRED", "FOLLOWING", "IGNORED"]).optional(),
  salesNotes: z.string().max(2000).optional(),
  action: z.enum(["regenerate_brief", "parse_attachments"]).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "参数无效" }, { status: 400 });
  }

  if (parsed.data.action === "regenerate_brief") {
    const job = await enqueueJob({
      type: "BRIEF_GEN",
      priority: 12,
      dedupeKey: `brief:${id}`,
      payload: { tenderId: id },
    });
    return NextResponse.json({ ok: true, jobId: job.id });
  }

  if (parsed.data.action === "parse_attachments") {
    const job = await enqueueJob({
      type: "ATTACH_PARSE",
      priority: 15,
      dedupeKey: `attach:${id}`,
      payload: { tenderId: id },
    });
    return NextResponse.json({ ok: true, jobId: job.id });
  }

  const updated = await db.tenderNotice.update({
    where: { id },
    data: {
      ...(parsed.data.salesStatus ? { salesStatus: parsed.data.salesStatus } : {}),
      ...(parsed.data.salesNotes !== undefined
        ? { salesNotes: parsed.data.salesNotes }
        : {}),
    },
  });

  return NextResponse.json({ ok: true, tender: updated });
}
