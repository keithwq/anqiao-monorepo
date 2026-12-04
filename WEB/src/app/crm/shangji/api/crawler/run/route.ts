import { NextRequest, NextResponse } from "next/server";
import pLimit from "p-limit";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import { runSource } from "@/lib/shangji/crawler/runner";
import { KEYWORDS } from "@/lib/shangji/crawler/keywords";

function buildConfig(source: {
  id: string;
  name: string;
  region: string;
  listUrl: string;
  enabled: boolean;
  type: string;
  itemSelector: string | null;
  fields: unknown;
}) {
  const fields = (source.fields ?? {}) as Record<string, unknown>;
  const customKws = Array.isArray(fields.keywords)
    ? (fields.keywords as string[])
    : [];
  const keywords = Array.from(new Set([...customKws, ...KEYWORDS]));
  return {
    id: source.id,
    name: source.name,
    region: source.region,
    listUrl: source.listUrl,
    enabled: source.enabled,
    type: source.type,
    itemSelector: source.itemSelector ?? undefined,
    fields: {
      title: (fields.title as string) || "a",
      url: (fields.url as string) || "a",
      date: (fields.date as string) || "",
      purchaser: (fields.purchaser as string) || "",
      winner: (fields.winner as string) || "",
    },
    keywords,
  };
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { sourceId } = (await req.json().catch(() => ({}))) as {
    sourceId?: string;
  };

  const where: Record<string, unknown> = { enabled: true };
  if (sourceId) where.id = sourceId;

  const sources = await db.crawlerSource.findMany({ where });
  if (sources.length === 0) {
    return NextResponse.json({ error: "无可用站点源" }, { status: 404 });
  }

  // 优先抓中标/成交/合同及 json_api 高产站点，避免被慢站点排在前面拖住
  const score = (s: { name: string; type: string }) => {
    let v = 0;
    if (/中标|成交|合同/.test(s.name)) v += 10;
    if (s.type === "json_api") v += 5;
    return v;
  };
  const ordered = [...sources].sort((a, b) => score(b) - score(a));

  void (async () => {
    const limit = pLimit(5);
    await Promise.all(
      ordered.map((s) =>
        limit(async () => {
          try {
            await runSource(buildConfig(s));
          } catch (e) {
            console.error(
              `[crawler] 源 ${s.name} 抓取异常:`,
              (e as Error).message,
            );
          }
        }),
      ),
    );
  })();

  return NextResponse.json({
    message: `已开始抓取 ${sources.length} 个站点，请稍后刷新“公告库”查看结果`,
    started: true,
    count: sources.length,
  });
}
