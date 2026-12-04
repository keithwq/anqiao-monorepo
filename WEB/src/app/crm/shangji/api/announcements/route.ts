import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const searchParams = req.nextUrl.searchParams;
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get("pageSize") ?? "20", 10) || 20),
  );
  const keyword = searchParams.get("keyword");
  const purchaser = searchParams.get("purchaser");
  const winner = searchParams.get("winner");
  const region = searchParams.get("region");

  const where: Record<string, unknown> = {};
  if (keyword) where.title = { contains: keyword };
  if (purchaser) where.purchaser = { contains: purchaser };
  if (winner) where.winner = { contains: winner };
  if (region) where.region = { contains: region };

  const [total, items] = await Promise.all([
    db.announcement.count({ where }),
    db.announcement.findMany({
      where,
      orderBy: { publishDate: "desc" },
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

  return NextResponse.json({ total, page, pageSize, items });
}
