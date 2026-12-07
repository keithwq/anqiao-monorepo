import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/shangji/auth";
import {
  getSeedSuggestions,
  probeAndAdoptSourceSite,
  runFlywheel,
  runSourceDiscoveryFlywheel,
} from "@/lib/shangji/flywheel";
import { parseKeywordList } from "@/lib/shangji/search-presets";

const BodySchema = z.object({
  seedUnitName: z.string().trim().min(2, "请输入至少 2 个字的单位名称"),
  mode: z.enum(["live", "local"]).optional().default("live"),
  persist: z.boolean().optional().default(true),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const suggestions = await getSeedSuggestions();
  return NextResponse.json(suggestions);
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  // 1) 源头网站批量扩充飞轮（从中标单位反查全国未收录的官方政务采购源，并可自动探测接入站点配置）
  if (body?.action === "discover_sources") {
    const seedNames = Array.isArray(body.seedNames)
      ? body.seedNames.map((s) => String(s).trim()).filter(Boolean)
      : undefined;
    const keywords = Array.isArray(body.keywords)
      ? body.keywords.map((s) => String(s).trim()).filter(Boolean)
      : typeof body.keywords === "string"
        ? parseKeywordList(body.keywords)
        : undefined;
    const maxSeeds = Number(body.maxSeeds) || 6;
    const autoAdoptGov = body.autoAdoptGov !== false;

    try {
      const result = await runSourceDiscoveryFlywheel({
        seedNames,
        keywords,
        maxSeeds,
        autoAdoptGov,
      });
      return NextResponse.json({ ok: true, ...result });
    } catch (e) {
      return NextResponse.json(
        { error: (e as Error).message || "源头网站飞轮运行失败" },
        { status: 500 },
      );
    }
  }

  // 2) 智能探测并收录单个新发现的招投标源头网站（优先识别政采云原生接口）
  if (body?.action === "adopt_site" && typeof body.host === "string") {
    try {
      const result = await probeAndAdoptSourceSite({
        host: body.host,
        origin: typeof body.origin === "string" ? body.origin : undefined,
        sampleTitle:
          typeof body.sampleTitle === "string" ? body.sampleTitle : undefined,
        crawlNow: body.crawlNow !== false,
      });
      return NextResponse.json(result);
    } catch (e) {
      return NextResponse.json(
        { error: (e as Error).message || "收录源头网站失败" },
        { status: 400 },
      );
    }
  }

  // 3) 常规单单位线索飞轮反查
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "请输入至少 2 个字的单位名称" },
      { status: 400 },
    );
  }

  const { seedUnitName, mode, persist } = parsed.data;
  const result = await runFlywheel(seedUnitName, { mode, persist });

  return NextResponse.json(result);
}
