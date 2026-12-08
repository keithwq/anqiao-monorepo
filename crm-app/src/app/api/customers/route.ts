import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { normalizeOrgName } from "@/lib/normalize";
import { enqueueJob } from "@/worker/queue";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const role = searchParams.get("role") || "";
  const stage = searchParams.get("stage") || "";
  const watchOnly = searchParams.get("watchOnly") === "true";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Math.min(50, Math.max(5, Number(searchParams.get("pageSize") || 20)));

  const where: Prisma.CustomerWhereInput = {};
  if (role && role !== "ALL") where.role = role;
  if (stage && stage !== "ALL") {
    where.stage = stage;
  } else {
    // 默认「全部客户」彻底隔离竞品与已忽略记录（竞品在独立「竞品雷达」标签查看）
    where.stage = { notIn: ["IGNORED", "COMPETITOR"] };
  }
  if (watchOnly) where.watchEnabled = true;
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { normalizedName: { contains: q } },
      { region: { contains: q } },
      { notes: { contains: q } },
    ];
  }

  const [total, items, stageCounts] = await Promise.all([
    db.customer.count({ where }),
    db.customer.findMany({
      where,
      orderBy: [
        { hasUnreadAlert: "desc" },
        { watchEnabled: "desc" },
        { updatedAt: "desc" },
      ],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        _count: {
          select: { tenderLinks: true, contacts: true, followups: true },
        },
        tenderLinks: {
          include: {
            tender: {
              select: {
                id: true,
                title: true,
                publishDate: true,
                amount: true,
                matchStars: true,
              },
            },
          },
          orderBy: { tender: { publishDate: "desc" } },
          take: 2,
        },
      },
    }),
    db.customer.groupBy({
      by: ["stage"],
      _count: { _all: true },
    }),
  ]);

  const countsByStage: Record<string, number> = {};
  for (const row of stageCounts) countsByStage[row.stage] = row._count._all;

  return NextResponse.json({
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    countsByStage,
  });
}

const createCustomerSchema = z.object({
  name: z.string().trim().min(2, "请输入至少 2 个字的客户名称").max(160),
  role: z.enum(["BUYER", "INTEGRATOR", "BOTH", "COMPETITOR"]).default("INTEGRATOR"),
  stage: z.enum(["DISCOVERED", "POTENTIAL", "EXISTING", "COMPETITOR"]).default("POTENTIAL"),
  region: z.string().trim().max(80).optional(),
  notes: z.string().trim().max(2000).optional(),
  contactName: z.string().trim().max(60).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  watchEnabled: z.boolean().default(true),
  fromTenderId: z.string().optional(),
});

/**
 * 引擎 A 入口：销售一键录入客户（或从标讯认领）
 * 1. 毫秒级归一化入库 + 秒查本地标讯库并建立关联
 * 2. 同时向 Worker 投递高优先级 CUSTOMER_SCAN 任务，异步完成外网官方源深挖与 AI 画像简报
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body = await req.json();
  const parsed = createCustomerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "参数无效" },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const norm = normalizeOrgName(data.name);
  if (norm.length < 2) {
    return NextResponse.json({ error: "客户名称过短" }, { status: 400 });
  }

  // Upsert 客户（若之前从标讯自动发现过，则平滑升级为销售录入的潜在/现有客户并开启巡检）
  const existing = await db.customer.findUnique({ where: { normalizedName: norm } });
  const customer = existing
    ? await db.customer.update({
        where: { id: existing.id },
        data: {
          role:
            existing.role !== data.role && existing.role !== "BOTH"
              ? data.role
              : existing.role,
          stage: data.stage,
          region: data.region || existing.region,
          notes: data.notes
            ? existing.notes
              ? `${existing.notes}\n${data.notes}`
              : data.notes
            : existing.notes,
          watchEnabled: data.watchEnabled,
          scanStatus: "QUEUED",
          lastScanMessage: "已入队，正在后台定向反查官方源...",
        },
      })
    : await db.customer.create({
        data: {
          name: data.name,
          normalizedName: norm,
          role: data.role,
          stage: data.stage,
          source: data.fromTenderId ? "TENDER_AUTO" : "MANUAL",
          region: data.region || null,
          regions: data.region ? [data.region] : [],
          notes: data.notes || null,
          watchEnabled: data.watchEnabled,
          scanStatus: "QUEUED",
          lastScanMessage: "已入队，正在后台定向反查官方源...",
        },
      });

  // 如果随手录了联系人电话，直接沉淀到 aq_contacts
  if (data.contactPhone) {
    await db.contact.create({
      data: {
        customerId: customer.id,
        type: /^1[3-9]\d{9}$/.test(data.contactPhone) ? "MOBILE" : "PHONE",
        value: data.contactPhone,
        name: data.contactName || null,
        roleLabel: "销售录入",
        source: "MANUAL",
      },
    });
  }

  // ── 第 1 段：毫秒级秒查本地标讯库并建立关联 ──
  const localMatches = await db.tenderNotice.findMany({
    where: {
      OR: [
        { purchaser: { contains: norm } },
        { winner: { contains: norm } },
        { title: { contains: norm } },
        ...(data.name !== norm
          ? [
              { purchaser: { contains: data.name } },
              { winner: { contains: data.name } },
            ]
          : []),
      ],
    },
    orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
    take: 30,
    select: {
      id: true,
      title: true,
      purchaser: true,
      winner: true,
      publishDate: true,
      amount: true,
      matchStars: true,
    },
  });

  const linkBatch: Prisma.CustomerTenderLinkCreateManyInput[] = localMatches.map((t) => {
    const relationRole =
      t.winner && (t.winner.includes(norm) || t.winner.includes(data.name))
        ? "WINNER"
        : t.purchaser &&
            (t.purchaser.includes(norm) || t.purchaser.includes(data.name))
          ? "PURCHASER"
          : "MENTIONED";
    return {
      customerId: customer.id,
      tenderId: t.id,
      relationRole,
    };
  });

  if (data.fromTenderId) {
    linkBatch.push({
      customerId: customer.id,
      tenderId: data.fromTenderId,
      relationRole: data.role === "BUYER" ? "PURCHASER" : "WINNER",
    });
  }

  if (linkBatch.length > 0) {
    await db.customerTenderLink.createMany({
      data: linkBatch,
      skipDuplicates: true,
    });
  }

  // ── 第 2 段：投递高优先级后台异步定向深挖任务（绝不阻塞 HTTP 响应） ──
  const job = await enqueueJob({
    type: "CUSTOMER_SCAN",
    priority: 10,
    dedupeKey: `customer-scan:${customer.id}`,
    payload: { customerId: customer.id },
  });

  return NextResponse.json(
    {
      customer,
      instantLocalHits: localMatches.length,
      localPreview: localMatches.slice(0, 5),
      scanJobId: job.id,
    },
    { status: 201 },
  );
}
