import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { handleDailyBriefing } from "@/worker/handlers/daily-briefing";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const dateParam =
    searchParams.get("date") || new Date().toISOString().slice(0, 10);

  let briefing = await db.dailyBriefing.findUnique({
    where: { briefDate: dateParam },
  });

  // 如果当天早报快照尚未生成，快速同步编译一次（仅读本地 DB，毫秒级）
  if (!briefing) {
    await handleDailyBriefing({ briefDate: dateParam });
    briefing = await db.dailyBriefing.findUnique({
      where: { briefDate: dateParam },
    });
  }

  const topIds = Array.isArray(briefing?.topTenderIds)
    ? (briefing!.topTenderIds as string[])
    : [];

  const tenders =
    topIds.length > 0
      ? await db.tenderNotice.findMany({
          where: { id: { in: topIds } },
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
            amountWan: true,
            matchedKeywords: true,
            matchScore: true,
            matchStars: true,
            hasContact: true,
            salesStatus: true,
            salesNotes: true,
            aiBrief: true,
            attachments: true,
            attachStatus: true,
          },
        })
      : [];

  // 保持早报排序顺序
  const tenderMap = new Map(tenders.map((t) => [t.id, t]));
  const orderedTenders = topIds
    .map((id) => tenderMap.get(id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const recentDates = await db.dailyBriefing.findMany({
    select: { briefDate: true, headline: true },
    orderBy: { briefDate: "desc" },
    take: 7,
  });

  return NextResponse.json({
    briefing,
    topTenders: orderedTenders,
    recentDates,
  });
}

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const today = new Date().toISOString().slice(0, 10);
  const res = await handleDailyBriefing({ briefDate: today });
  return NextResponse.json({ ok: true, ...res });
}
