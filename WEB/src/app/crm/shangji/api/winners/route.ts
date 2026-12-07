import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import { normalizeUnitName } from "@/lib/shangji/normalize";
import { parseJsonArray, type WinnerContact } from "@/lib/shangji/contacts";
import { parseKeywordList } from "@/lib/shangji/search-presets";
import {
  attachProjectsToWinners,
  buildWinnerDbByKeywords,
  collectContactsBatchByIds,
  generateWinnerAIProfile,
  hasPhoneContact,
  refreshWinnerContacts,
  scanTrackedWinner,
  scanTrackedWinnersBatch,
  syncWinnersFromAnnouncements,
  type WinnerProjectItem,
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

function serializeWinner(
  w: {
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
  },
  projects: WinnerProjectItem[] = [],
) {
  const contacts = parseJsonArray<WinnerContact>(w.contacts);
  return {
    ...w,
    tags: parseJsonArray<string>(w.tags),
    contacts,
    hasPhone: hasPhoneContact(contacts),
    regions: parseJsonArray<string>(w.regions),
    projects,
  };
}

function csvEscape(v: string): string {
  const clean = v.replace(/\r?\n/g, " ");
  if (clean.includes(",") || clean.includes('"')) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const search = req.nextUrl.searchParams.get("q")?.trim() || "";
  const tag = req.nextUrl.searchParams.get("tag")?.trim() || "";
  const autoScanOnly = req.nextUrl.searchParams.get("autoScan") === "true";
  const hasPhoneOnly = req.nextUrl.searchParams.get("hasPhone") === "true";
  const format = req.nextUrl.searchParams.get("format");

  const where: Prisma.TrackedWinnerWhereInput = {};
  if (autoScanOnly) where.autoScan = true;

  const rows = await db.trackedWinner.findMany({
    where,
    orderBy: [{ autoScan: "desc" }, { winCount: "desc" }, { updatedAt: "desc" }],
    take: 500,
  });

  const projectMap = await attachProjectsToWinners(rows);
  const allSerialized = rows.map((r) =>
    serializeWinner(r, projectMap.get(r.normalizedName) ?? []),
  );

  // 统计全库标签分布供筛选栏使用
  const tagCounts = new Map<string, number>();
  let withPhoneCount = 0;
  for (const r of allSerialized) {
    if (r.hasPhone) withPhoneCount++;
    for (const t of r.tags) {
      tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
    }
  }

  let filtered = allSerialized;
  if (tag) {
    filtered = filtered.filter((r) => r.tags.includes(tag));
  }
  if (hasPhoneOnly) {
    filtered = filtered.filter((r) => r.hasPhone);
  }
  if (search) {
    const qLower = search.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.name.toLowerCase().includes(qLower) ||
        (r.notes ?? "").toLowerCase().includes(qLower) ||
        r.tags.some((t) => t.toLowerCase().includes(qLower)) ||
        r.contacts.some((c) => c.value.toLowerCase().includes(qLower)) ||
        r.projects.some(
          (p) =>
            p.title.toLowerCase().includes(qLower) ||
            (p.purchaser ?? "").toLowerCase().includes(qLower),
        ),
    );
  }

  // 支持导出 Excel 兼容 CSV（UTF-8 BOM）
  if (format === "csv") {
    const header = [
      "中标单位",
      "关键词标签",
      "联系电话",
      "联系人",
      "邮箱/官网",
      "覆盖地区",
      "关联中标数",
      "中标项目明细（项目 | 甲方 | 金额 | 日期）",
      "备注",
    ];
    const lines = [header.map(csvEscape).join(",")];
    for (const item of filtered) {
      const phones = item.contacts
        .filter((c) => c.type === "mobile" || c.type === "phone")
        .map((c) => (c.label ? `${c.label}:${c.value}` : c.value))
        .join(" / ");
      const persons = item.contacts
        .filter((c) => c.type === "person")
        .map((c) => c.value)
        .join(" / ");
      const webOrEmail = item.contacts
        .filter((c) => c.type === "email" || c.type === "website")
        .map((c) => c.value)
        .join(" / ");
      const projectSummary = item.projects
        .slice(0, 6)
        .map(
          (p) =>
            `${p.title}${p.purchaser ? ` [${p.purchaser}]` : ""}${p.amount ? ` (${p.amount})` : ""}${p.publishDate ? ` ${p.publishDate}` : ""}`,
        )
        .join("；");
      lines.push(
        [
          item.name,
          item.tags.join(" / "),
          phones,
          persons,
          webOrEmail,
          item.regions.join(" / "),
          String(Math.max(item.winCount, item.projects.length)),
          projectSummary,
          item.notes ?? "",
        ]
          .map(csvEscape)
          .join(","),
      );
    }
    const csvBody = "\uFEFF" + lines.join("\r\n");
    return new NextResponse(csvBody, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="anqiao-winners-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  return NextResponse.json({
    total: filtered.length,
    allTotal: allSerialized.length,
    withPhoneCount,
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

  // 0) 按指定关键词一键构建中标单位库（提取中标单位 + 打关键词标签 + 挂载中标项目 + 自动采电话）
  if (body?.action === "build_by_keywords") {
    const rawKws = Array.isArray(body.keywords)
      ? body.keywords.map((s) => String(s).trim()).filter(Boolean)
      : typeof body.keywords === "string"
        ? parseKeywordList(body.keywords)
        : [];
    if (rawKws.length === 0) {
      return NextResponse.json(
        { error: "请点选或输入至少 1 个关键词（如：长期护理险、长护险）" },
        { status: 400 },
      );
    }
    try {
      const r = await buildWinnerDbByKeywords(rawKws, {
        tagName: typeof body.tagName === "string" ? body.tagName : undefined,
        autoCollectContacts: body.autoCollectContacts !== false,
      });
      return NextResponse.json({ ok: true, ...r });
    } catch (e) {
      return NextResponse.json(
        { error: (e as Error).message || "按关键词建库失败" },
        { status: 500 },
      );
    }
  }

  // 0b) 批量为缺少电话的中标单位补采联系方式
  if (body?.action === "collect_contacts_batch") {
    const tag = typeof body.tag === "string" ? body.tag.trim() : "";
    const all = await db.trackedWinner.findMany({
      orderBy: [{ autoScan: "desc" }, { winCount: "desc" }],
      take: 200,
    });
    const targets = all.filter((w) => {
      if (tag && !parseJsonArray<string>(w.tags).includes(tag)) return false;
      const contacts = parseJsonArray<WinnerContact>(w.contacts);
      return !hasPhoneContact(contacts);
    });
    const batch = targets.slice(0, 30);
    if (batch.length === 0) {
      return NextResponse.json({
        ok: true,
        started: false,
        count: 0,
        message: "当前筛选下的中标单位均已采集到联系电话",
      });
    }
    void collectContactsBatchByIds(batch.map((w) => w.id));
    return NextResponse.json({
      ok: true,
      started: true,
      count: batch.length,
      message: `已启动后台批量电话采集（本批 ${batch.length} 家缺电话的中标单位），请稍候 15~30 秒刷新查看联系电话`,
    });
  }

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

  // 3b) 调用 AI 大模型为单个中标单位提炼画像与合作切入建议
  if (body?.action === "ai_profile" && typeof body.id === "string") {
    try {
      const profile = await generateWinnerAIProfile(body.id);
      return NextResponse.json({ ok: true, profile });
    } catch (e) {
      return NextResponse.json(
        { error: (e as Error).message || "AI 提炼画像失败" },
        { status: 500 },
      );
    }
  }

  // 4) 批量扫描所有开启定期扫描的单位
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

  // 5) 新增 / 收藏单个中标单位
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
