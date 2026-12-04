import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import { KEYWORDS } from "@/lib/shangji/crawler/keywords";
import { PRESET_SOURCES } from "@/lib/shangji/crawler/presets";

const SourceSchema = z.object({
  name: z.string().min(1),
  region: z.string().min(1),
  type: z.enum(["json_api", "html", "list_page"]).default("html"),
  listUrl: z.string().min(1),
  itemSelector: z.string().optional(),
  fields: z.record(z.string()).optional().default({ title: "a", url: "a" }),
  keywords: z.array(z.string()).optional().default(KEYWORDS),
  enabled: z.boolean().optional().default(true),
});

const PatchSchema = z.object({
  id: z.string().min(1),
  enabled: z.boolean().optional(),
  name: z.string().min(1).optional(),
  region: z.string().min(1).optional(),
  listUrl: z.string().min(1).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const sources = await db.crawlerSource.findMany({
    orderBy: [{ enabled: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      region: true,
      type: true,
      enabled: true,
      listUrl: true,
      lastRunAt: true,
      lastStatus: true,
    },
  });

  return NextResponse.json({ sources });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  // 一键导入预设推荐站点（按 listUrl 去重，同时修复已知乱码 region）
  if (body?.action === "seed_presets") {
    const existing = await db.crawlerSource.findMany({
      select: { id: true, listUrl: true, region: true },
    });
    const byUrl = new Map(existing.map((s) => [s.listUrl, s]));

    let added = 0;
    let updated = 0;
    for (const preset of PRESET_SOURCES) {
      const hit = byUrl.get(preset.listUrl);
      if (hit) {
        if (hit.region.includes("?") || hit.region.includes("\uFFFD")) {
          await db.crawlerSource.update({
            where: { id: hit.id },
            data: { name: preset.name, region: preset.region },
          });
          updated++;
        }
        continue;
      }
      await db.crawlerSource.create({
        data: {
          name: preset.name,
          region: preset.region,
          type: preset.type,
          listUrl: preset.listUrl,
          enabled: preset.enabled,
          fields: preset.fields as Prisma.InputJsonValue,
        },
      });
      added++;
    }
    return NextResponse.json({
      ok: true,
      added,
      updated,
      total: existing.length + added,
    });
  }

  const parsed = SourceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "参数格式不正确", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { keywords, fields, ...rest } = parsed.data;
  const fieldsWithKeywords = { ...fields, keywords };

  const source = await db.crawlerSource.create({
    data: {
      ...rest,
      fields: fieldsWithKeywords as Prisma.InputJsonValue,
    },
  });
  return NextResponse.json(source);
}

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body: unknown = await req.json().catch(() => null);
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "参数错误" }, { status: 400 });
  }

  const { id, ...data } = parsed.data;
  const updated = await db.crawlerSource.update({
    where: { id },
    data,
  });
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "缺少 id" }, { status: 400 });

  await db.crawlerSource.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
