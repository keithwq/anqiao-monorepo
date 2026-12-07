import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import { analyzeAnnouncementBrief } from "@/lib/shangji/ai";
import { normalizeUnitName } from "@/lib/shangji/normalize";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { id } = await context.params;
  const row = await db.announcement.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      content: true,
      attachmentText: true,
      purchaser: true,
      winner: true,
      amount: true,
      region: true,
    },
  });

  if (!row) {
    return NextResponse.json({ error: "公告不存在" }, { status: 404 });
  }

  try {
    const brief = await analyzeAnnouncementBrief(row);

    // 若数据库里原公告缺少 purchaser / winner / amount，顺手回写补全
    const patch: Record<string, string> = {};
    if (!row.purchaser && brief.purchaserInfo.name) {
      patch.purchaser = normalizeUnitName(brief.purchaserInfo.name).slice(0, 185);
    }
    if (!row.winner && brief.winnerInfo.name) {
      patch.winner = normalizeUnitName(brief.winnerInfo.name).slice(0, 185);
    }
    if (!row.amount && brief.budgetOrAmount) {
      patch.amount = brief.budgetOrAmount.slice(0, 120);
    }
    if (Object.keys(patch).length > 0) {
      await db.announcement.update({ where: { id: row.id }, data: patch });
    }

    return NextResponse.json({ ok: true, brief });
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message || "AI 提炼失败" },
      { status: 500 },
    );
  }
}
