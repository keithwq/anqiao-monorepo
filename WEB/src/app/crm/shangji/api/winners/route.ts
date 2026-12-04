import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import { normalizeUnitName } from "@/lib/shangji/normalize";
import { parseJsonArray, type WinnerContact } from "@/lib/shangji/contacts";
import {
  refreshWinnerContacts,
  scanTrackedWinner,
  scanTrackedWinnersBatch,
  syncWinnersFromAnnouncements,
} from "@/lib/shangji/winner-scanner";

const ContactSchema = z.object({
  type: z.enum(["mobile", "phone", "email", "website", "address", "person"]),
  value: z.string().trim().min(2),
  label: z.string().trim().optional(),
  source: z.string().trim().optional().default("手动录入"),
  updatedAt: z
    .string()
    .optional()
    .default(() => new Date().toISOString().slice(0, 10)),
});

const CreateSchema = z.object({
  name: z.string().trim().min(2),
  tags: z.array(z.string().trim().min(1)).optional().default([]),
  autoScan: z.boolean().optional().default(true),
  scanIntervalDays: z.number().int().min(1).max(30).optional().default(3),
  notes: z.string().optional(),
});

const PatchSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  autoScan: z.boolean().optional(),
  scanIntervalDays: z.number().int().min(1).max(30).optional(),
  notes: z.string().nullable().optional(),
  contacts: z.array(ContactSchema).optional(),
});

function hasCronAuth(req: NextRequest): boolean {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return false;
  return req.headers.get("x-cron-secret") === secret;
}

function serializeWinner(w: {
  id: string;
  name: string;
  normalizedName: string;
  tags: unknown;
  autoScan: boolean;
  scanIntervalDays: number;
  contacts: unknown;
  notes: string | null;
  regions: unknown;
  winCount: number;
  lastScannedAt: Date | null;
  lastScanStatus: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    ...w,
    tags: parseJsonArray<string>(w.tags),
    contacts: parseJsonArray<WinnerContact>(w.contacts),
    regions: parseJsonArray<string>(w.regions),
  };
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const search = req.nextUrl.searchParams.get("q")?.trim() || "";
  const tag = req.nextUrl.searchParams.get("tag")?.trim() || "";
  const autoScanOnly = req.nextUrl.searchParams.get("autoScan") === "true";

  const where: Prisma.TrackedWinnerWhereInput = {};
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { normalizedName: { contains: search } },
      { notes: { contains: search } },
    ];
  }
  if (autoScanOnly) where.autoScan = true;

  const rows = await db.trackedWinner.findMany({
    where,
    orderBy: [{ autoScan: "desc" }, { winCount: "desc" }, { updatedAt: "desc" }],
    take: 500,
  });

  const allSerialized = rows.map(serializeWinner);
  const filtered = tag
    ? allSerialized.filter((r) => r.tags.includes(tag))
    : allSerialized;

  // 统计全库标签分布供筛选栏使用
  const tagCounts = new Map<string, number>();
  for (const r of allSerialized) {
    for (const t of r.tags) {
      tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    }
  }

  return NextResponse.json({
    total: filtered.length,
    autoScanCount: allSerialized.filter((r) => r.autoScan).length,
    tagCounts: Object.fromEntries(tagCounts.entries()),
    items: filtered,
  });
}

export async function POST(req: NextRequest) {
  const isCron = hasCronAuth(req);
  if (!isCron) {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  // 1) 从现有公告库批量同步中标单位
  if (body?.action === "sync_from_announcements") {
    const r = await syncWinnersFromAnnouncements();
    return NextResponse.json({ ok: true, ...r });
  }

  // 2) 扫描单个中标单位（全网反查最新中标 + 采集联系方式）
  if (body?.action === "scan_one" && typeof body.id === "string") {
    try {
      const r = await scanTrackedWinner(body.id);
      return NextResponse.json({ ok: true, ...r });
    } catch (e) {
      return NextResponse.json(
        { error: (e as Error).message },
        { status: 500 },
      );
    }
  }

  // 3) 仅搜集单个中标单位联系方式
  if (body?.action === "collect_contacts" && typeof body.id === "string") {
    try {
      const r = await refreshWinnerContacts(body.id);
      return NextResponse.json({ ok: true, ...r });
    } catch (e) {
      return NextResponse.json(
        { error: (e as Error).message },
        { status: 500 },
      );
    }
  }

  // 4) 批量扫描所有开启定期扫描的单位（支持服务器定时任务调用或页面按钮触发）
  if (body?.action === "scan_batch") {
    const dueOnly = body.dueOnly === true;
    void scanTrackedWinnersBatch(dueOnly).catch((e) =>
      console.error("[winners] 批量扫描异常:", (e as Error).message),
    );
    const count = await db.trackedWinner.count({ where: { autoScan: true } });
    return NextResponse.json({
      ok: true,
      started: true,
      count,
      message: `已启动定期跟踪扫描（共 ${count} 家已启用定期扫描的中标单位），请稍后刷新查看最新中标与联系方式`,
    });
  }

  // 5) 新增 / 收藏单个中标单位（幂等：若已存在则合并标签并开启跟踪）
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "请输入至少 2 个字的公司名称" },
      { status: 400 },
    );
  }

  const { name, tags, autoScan, scanIntervalDays, notes } = parsed.data;
  const norm = normalizeUnitName(name);
  const existing = await db.trackedWinner.findUnique({
    where: { normalizedName: norm },
  });

  if (existing) {
    const mergedTags = Array.from(
      new Set([...parseJsonArray<string>(existing.tags), ...tags]),
    );
    const updated = await db.trackedWinner.update({
      where: { id: existing.id },
      data: {
        tags: mergedTags as Prisma.InputJsonValue,
        autoScan: tags.length > 0 ? true : autoScan || existing.autoScan,
        ...(notes !== undefined ? { notes } : {}),
      },
    });
    return NextResponse.json({
      ok: true,
      existed: true,
      item: serializeWinner(updated),
    });
  }

  // 统计该单位在公告库中已有的中标数
  const winCount = await db.announcement.count({
    where: { winner: { contains: norm } },
  });

  const created = await db.trackedWinner.create({
    data: {
      name,
      normalizedName: norm,
      tags: tags as Prisma.InputJsonValue,
      autoScan,
      scanIntervalDays,
      contacts: [] as Prisma.InputJsonValue,
      notes: notes || null,
      regions: [] as Prisma.InputJsonValue,
      winCount,
    },
  });

  return NextResponse.json({
    ok: true,
    existed: false,
    item: serializeWinner(created),
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body: unknown = await req.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "参数格式错误" }, { status: 400 });
  }

  const { id, tags, contacts, ...rest } = parsed.data;
  const data: Prisma.TrackedWinnerUpdateInput = { ...rest };
  if (tags !== undefined) data.tags = tags as unknown as Prisma.InputJsonValue;
  if (contacts !== undefined)
    data.contacts = contacts as unknown as Prisma.InputJsonValue;

  const updated = await db.trackedWinner.update({ where: { id }, data });
  return NextResponse.json({ ok: true, item: serializeWinner(updated) });
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "缺少 id" }, { status: 400 });

  await db.trackedWinner.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
