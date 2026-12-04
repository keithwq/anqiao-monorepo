import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import { normalizeUnitName } from "@/lib/shangji/normalize";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const q = req.nextUrl.searchParams.get("q");
  if (!q || q.length < 2) {
    return NextResponse.json(
      { error: "查询关键词至少2个字符" },
      { status: 400 },
    );
  }

  const norm = normalizeUnitName(q);
  const allUnits = await db.unit.findMany({ take: 500 });
  const units = allUnits
    .filter(
      (u) =>
        u.normalizedName.includes(norm) ||
        JSON.stringify(u.rawNames).includes(norm),
    )
    .slice(0, 20)
    .map((u) => ({
      id: u.id,
      normalizedName: u.normalizedName,
      rawNames: u.rawNames,
    }));

  return NextResponse.json({ units });
}
