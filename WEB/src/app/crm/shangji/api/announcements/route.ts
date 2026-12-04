import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const searchParams = req.nextUrl.searchParams;
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get("pageSize") ?? "30", 10) || 30),
  );
  const keyword = searchParams.get("keyword")?.trim();
  const purchaser = searchParams.get("purchaser")?.trim();
  const winner = searchParams.get("winner")?.trim();
  const region = searchParams.get("region")?.trim();
  const onlyWinner = searchParams.get("onlyWinner") === "true";

  const andConditions: Prisma.AnnouncementWhereInput[] = [];
  if (keyword) {
    andConditions.push({
      OR: [
        { title: { contains: keyword } },
        { purchaser: { contains: keyword } },
        { winner: { contains: keyword } },
      ],
    });
  }
  if (purchaser) andConditions.push({ purchaser: { contains: purchaser } });
  if (winner) andConditions.push({ winner: { contains: winner } });
  if (region) andConditions.push({ region: { contains: region } });
  if (onlyWinner) {
    andConditions.push({ winner: { not: null } });
    andConditions.push({ winner: { not: "" } });
  }

  const where: Prisma.AnnouncementWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const [allTotal, winnerTotal, total, items] = await Promise.all([
    db.announcement.count(),
    db.announcement.count({
      where: { AND: [{ winner: { not: null } }, { winner: { not: "" } }] },
    }),
    db.announcement.count({ where }),
    db.announcement.findMany({
      where,
      orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        title: true,
        url: true,
        purchaser: true,
        winner: true,
        amount: true,
        publishDate: true,
        region: true,
        keywords: true,
      },
    }),
  ]);

  return NextResponse.json({
    allTotal,
    winnerTotal,
    total,
    page,
    pageSize,
    items,
  });
}
