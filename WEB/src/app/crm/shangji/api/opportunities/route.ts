import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";

const UpdateSchema = z.object({
  status: z.enum(["new", "跟进中", "已归档"]).optional(),
  assigneeId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const searchParams = req.nextUrl.searchParams;
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get("pageSize") ?? "20", 10) || 20),
  );
  const status = searchParams.get("status");
  const type = searchParams.get("type");

  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (type) where.type = type;

  const [total, items] = await Promise.all([
    db.opportunity.count({ where }),
    db.opportunity.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        refAnnouncement: {
          select: {
            id: true,
            title: true,
            url: true,
            purchaser: true,
            winner: true,
            publishDate: true,
          },
        },
      },
    }),
  ]);

  return NextResponse.json({ total, page, pageSize, items });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const raw = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const { id, ...updates } = raw;
  const parsed = UpdateSchema.safeParse(updates);
  if (!parsed.success || typeof id !== "string" || !id) {
    return NextResponse.json({ error: "参数错误" }, { status: 400 });
  }

  const updated = await db.opportunity.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json(updated);
}
