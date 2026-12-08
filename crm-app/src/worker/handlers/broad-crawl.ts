import { db } from "@/lib/db";
import { buildOfficialQueryTerms } from "@/lib/keywords";
import { getSourceAdapter } from "@/adapters/registry";
import { ingestRawTender, loadKeywordConfig } from "./ingest";

/**
 * 引擎 B：大盘官方政务标讯采集处理器
 */
export async function handleBroadCrawl(payload: Record<string, unknown>) {
  const sourceCode = payload.sourceCode ? String(payload.sourceCode) : null;
  const maxTier = Number(payload.maxTier || 2);
  const keywordConfig = await loadKeywordConfig();
  const queryTerms = buildOfficialQueryTerms(keywordConfig);

  const sources = await db.dataSource.findMany({
    where: sourceCode
      ? { code: sourceCode }
      : { enabled: true, tier: { lte: maxTier }, adapterType: { not: "WEBSEARCH" } },
    orderBy: [{ tier: "asc" }, { code: "asc" }],
  });

  let totalFetched = 0;
  let totalCreated = 0;
  const details: Array<{ code: string; fetched: number; created: number; status: string }> = [];

  for (const src of sources) {
    const adapter = getSourceAdapter(src.adapterType);
    if (!adapter || !adapter.fetchBroad) continue;

    try {
      const ctx = {
        sourceCode: src.code,
        sourceName: src.name,
        region: src.region,
        config: (src.config as Record<string, unknown>) || {},
        queryTerms,
      };
      const items = await adapter.fetchBroad(ctx);
      let created = 0;

      // 拉取新条目的详情正文并入库（最多单源 25 条防过载）
      for (const item of items.slice(0, 25)) {
        if (adapter.fetchDetail && item.detailRef && !item.content) {
          try {
            const detail = await adapter.fetchDetail(item, ctx);
            item.content = detail.content;
            item.attachments = detail.attachments;
          } catch (e) {
            console.warn(`[broad-crawl] 详情失败 ${item.url}: ${(e as Error).message}`);
          }
        }
        const res = await ingestRawTender(item, {
          sourceId: src.code,
          sourceName: src.name,
          defaultRegion: src.region,
          keywordConfig,
        });
        if (res.created) created++;
      }

      totalFetched += items.length;
      totalCreated += created;
      await db.dataSource.update({
        where: { id: src.id },
        data: {
          lastRunAt: new Date(),
          lastStatus: `OK (+${created}/${items.length})`,
          lastCount: created,
        },
      });
      details.push({ code: src.code, fetched: items.length, created, status: "OK" });
    } catch (e) {
      const msg = (e as Error).message.slice(0, 180);
      await db.dataSource.update({
        where: { id: src.id },
        data: { lastRunAt: new Date(), lastStatus: `ERR: ${msg}` },
      });
      details.push({ code: src.code, fetched: 0, created: 0, status: `ERR: ${msg}` });
    }
  }

  return { sourcesRun: sources.length, totalFetched, totalCreated, details };
}
