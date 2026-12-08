import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { buildRuleTenderBrief } from "@/lib/ai/briefing";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const starsMin = Number(searchParams.get("stars") || 0);
  const noticeType = searchParams.get("noticeType") || "";
  const region = (searchParams.get("region") || "").trim();
  const salesStatus = searchParams.get("salesStatus") || "";
  const roleTarget = searchParams.get("roleTarget") || ""; // buyer | integrator
  const hasContact = searchParams.get("hasContact") === "true";
  const includeNoise = searchParams.get("includeNoise") === "true";
  const daysParam = searchParams.get("days") || "30"; // 7 | 30 | 90 | all
  const sortParam = searchParams.get("sort") || "latest"; // latest | stars
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(50, Math.max(5, Number(searchParams.get("pageSize") || 20)));

  const where: Prisma.TenderNoticeWhereInput = {};
  if (!includeNoise) where.isNoise = false;
  if (daysParam !== "all") {
    const daysNum = Number(daysParam);
    if (Number.isFinite(daysNum) && daysNum > 0) {
      where.publishDate = {
        gte: new Date(Date.now() - daysNum * 24 * 60 * 60 * 1000),
      };
    }
  }
  if (starsMin >= 1 && starsMin <= 5) where.matchStars = { gte: starsMin };
  if (noticeType && noticeType !== "ALL") where.noticeType = noticeType;
  if (region) where.region = { contains: region };
  if (salesStatus && salesStatus !== "ALL") {
    where.salesStatus = salesStatus;
  } else {
    where.salesStatus = { not: "IGNORED" };
  }
  if (hasContact) where.hasContact = true;
  if (roleTarget === "integrator") {
    where.winner = { not: null };
  } else if (roleTarget === "buyer") {
    where.purchaser = { not: null };
  }
  if (q) {
    where.OR = [
      { title: { contains: q } },
      { purchaser: { contains: q } },
      { winner: { contains: q } },
      { content: { contains: q } },
      { attachmentText: { contains: q } },
    ];
  }

  const orderBy: Prisma.TenderNoticeOrderByWithRelationInput[] =
    sortParam === "stars"
      ? [{ matchStars: "desc" }, { publishDate: "desc" }, { matchScore: "desc" }]
      : [{ publishDate: "desc" }, { matchStars: "desc" }, { createdAt: "desc" }];

  const [total, rows] = await Promise.all([
    db.tenderNotice.count({ where }),
    db.tenderNotice.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        title: true,
        url: true,
        noticeType: true,
        sourceName: true,
        region: true,
        publishDate: true,
        purchaser: true,
        winner: true,
        amount: true,
        amountWan: true,
        matchedKeywords: true,
        matchScore: true,
        matchStars: true,
        isNoise: true,
        hasContact: true,
        salesStatus: true,
        salesNotes: true,
        aiBrief: true,
        aiBriefStatus: true,
        attachments: true,
        attachStatus: true,
      },
    }),
  ]);

  // 若列表中有尚未生成 AI 简报的条目，实时附带轻量规则简报，保证前端永远有“一句话结论”
  const items = rows.map((row) => ({
    ...row,
    aiBrief:
      row.aiBrief ??
      buildRuleTenderBrief({
        title: row.title,
        noticeType: row.noticeType,
        purchaser: row.purchaser,
        winner: row.winner,
        amount: row.amount,
        region: row.region,
        matchedKeywords: Array.isArray(row.matchedKeywords)
          ? (row.matchedKeywords as string[])
          : [],
        matchStars: row.matchStars,
      }),
  }));

  return NextResponse.json({
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}
