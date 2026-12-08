import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { buildRuleTenderBrief } from "@/lib/ai/briefing";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { id } = await context.params;
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      aliases: true,
      contacts: { orderBy: { createdAt: "desc" } },
      followups: {
        orderBy: { createdAt: "desc" },
        take: 30,
        include: { author: { select: { displayName: true } } },
      },
      tenderLinks: {
        include: {
          tender: {
            select: {
              id: true,
              title: true,
              url: true,
              noticeType: true,
              region: true,
              publishDate: true,
              purchaser: true,
              winner: true,
              amount: true,
              matchedKeywords: true,
              matchStars: true,
              hasContact: true,
              salesStatus: true,
              aiBrief: true,
              attachments: true,
            },
          },
        },
        orderBy: { tender: { publishDate: "desc" } },
        take: 40,
      },
    },
  });

  if (!customer) {
    return NextResponse.json({ error: "客户不存在" }, { status: 404 });
  }

  // 打开详情页自动消除未读异动红点
  if (customer.hasUnreadAlert) {
    await db.customer.update({
      where: { id: customer.id },
      data: { hasUnreadAlert: false },
    });
  }

  const hydratedLinks = customer.tenderLinks.map((link) => ({
    ...link,
    tender: {
      ...link.tender,
      aiBrief:
        link.tender.aiBrief ??
        buildRuleTenderBrief({
          title: link.tender.title,
          noticeType: link.tender.noticeType,
          purchaser: link.tender.purchaser,
          winner: link.tender.winner,
          amount: link.tender.amount,
          region: link.tender.region,
          matchedKeywords: Array.isArray(link.tender.matchedKeywords)
            ? (link.tender.matchedKeywords as string[])
            : [],
          matchStars: link.tender.matchStars,
        }),
    },
  }));

  return NextResponse.json({
    customer: {
      ...customer,
      hasUnreadAlert: false,
      tenderLinks: hydratedLinks,
    },
  });
}

const patchSchema = z.object({
  role: z.enum(["BUYER", "INTEGRATOR", "BOTH", "COMPETITOR"]).optional(),
  stage: z.enum(["DISCOVERED", "POTENTIAL", "EXISTING", "COMPETITOR", "IGNORED"]).optional(),
  region: z.string().trim().max(80).optional(),
  watchEnabled: z.boolean().optional(),
  scanIntervalDays: z.number().int().min(1).max(30).optional(),
  notes: z.string().max(4000).optional(),
  newFollowup: z
    .object({
      content: z.string().trim().min(1).max(2000),
      channel: z.enum(["NOTE", "CALL", "VISIT", "WECHAT"]).default("NOTE"),
    })
    .optional(),
  newContact: z
    .object({
      type: z.enum(["MOBILE", "PHONE", "EMAIL", "WEBSITE", "ADDRESS", "PERSON"]),
      value: z.string().trim().min(2).max(200),
      name: z.string().trim().max(60).optional(),
      roleLabel: z.string().trim().max(80).optional(),
    })
    .optional(),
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

  const d = parsed.data;
  if (d.newFollowup) {
    await db.followupLog.create({
      data: {
        customerId: id,
        authorId: user.uid,
        channel: d.newFollowup.channel,
        content: d.newFollowup.content,
      },
    });
  }

  if (d.newContact) {
    await db.contact.create({
      data: {
        customerId: id,
        type: d.newContact.type,
        value: d.newContact.value,
        name: d.newContact.name || null,
        roleLabel: d.newContact.roleLabel || "手动录入",
        source: "MANUAL",
      },
    });
  }

  const updated = await db.customer.update({
    where: { id },
    data: {
      ...(d.role ? { role: d.role } : {}),
      ...(d.stage ? { stage: d.stage } : {}),
      ...(d.region !== undefined ? { region: d.region || null } : {}),
      ...(d.watchEnabled !== undefined ? { watchEnabled: d.watchEnabled } : {}),
      ...(d.scanIntervalDays ? { scanIntervalDays: d.scanIntervalDays } : {}),
      ...(d.notes !== undefined ? { notes: d.notes } : {}),
    },
  });

  return NextResponse.json({ ok: true, customer: updated });
}
