import pLimit from "p-limit";
import { Prisma } from "@prisma/client";
import { db } from "../db";
import { extractAnnouncement } from "../ai";
import { normalizeUnitName } from "../normalize";
import { matchKeywords } from "../match";
import {
  extractAttachmentLinksFromHtml,
  extractAttachmentsContent,
  type AttachmentMeta,
} from "../attachments";
import { fetchHtml } from "./fetcher";
import { parseList, FieldSelectors, ParsedItem } from "./parser";
import { fetchSuzhouProcurement, resolveSuzhouDetail } from "./suzhou";
import { fetchZcyProcurement, fetchZcyDetail } from "./zcygov";
import { fetchBingSearch } from "./bing";
import {
  fetchChongqingProcurement,
  fetchChongqingDetail,
} from "./chongqing";
import { isCommercialAggregatorUrl } from "../source-policy";

export interface CrawlerSourceConfig {
  id: string;
  name: string;
  region: string;
  listUrl: string;
  enabled: boolean;
  itemSelector?: string;
  type?: string;
  fields: FieldSelectors;
  keywords: string[];
}

async function fetchItems(source: CrawlerSourceConfig): Promise<ParsedItem[]> {
  if (source.type === "json_api") {
    if (source.listUrl.startsWith("suzhou:")) {
      const [, categorynum, ...rest] = source.listUrl.split(":");
      if (categorynum) {
        return fetchSuzhouProcurement(categorynum, 20, rest.join(":"));
      }
      throw new Error(`suzhou 配置缺少栏目编号: ${source.listUrl}`);
    }

    if (source.listUrl.startsWith("zcygov:")) {
      const payload = source.listUrl.slice("zcygov:".length);
      const [host, categoryCode, searchText] = payload.split("|");
      if (host && categoryCode) {
        return fetchZcyProcurement(host, categoryCode, searchText || "", 25);
      }
      throw new Error(`zcygov 配置格式错误: ${source.listUrl}`);
    }

    if (source.listUrl.startsWith("chongqing:")) {
      const [, noticeType, ...rest] = source.listUrl.split(":");
      return fetchChongqingProcurement(
        noticeType || "all",
        rest.join(":"),
        25,
      );
    }

    if (source.listUrl.startsWith("bing:")) {
      const searchText = source.listUrl.slice("bing:".length);
      return fetchBingSearch(searchText);
    }

    throw new Error(`暂不支持的 json_api 协议: ${source.listUrl}`);
  }

  const html = await fetchHtml(source.listUrl);
  return parseList(html, source.fields, source.listUrl);
}

async function fetchItemDetail(
  item: ParsedItem,
): Promise<{ text: string; attachments: AttachmentMeta[] }> {
  // 商业聚合站（千里马/采招网等）风控严且不提供原始附件，避免发起详情抓取
  if (isCommercialAggregatorUrl(item.url)) {
    return { text: item.snippet || item.title, attachments: [] };
  }
  if (item.detailApiUrl) {
    if (item.detailApiUrl.includes("ccgp-chongqing.gov.cn")) {
      return fetchChongqingDetail(item.detailApiUrl);
    }
    return fetchZcyDetail(item.detailApiUrl);
  }
  let fetchUrl = item.url;
  if (item.url.includes("jump.html")) {
    const q = new URL(item.url).searchParams;
    fetchUrl = await resolveSuzhouDetail(
      q.get("infoguid") || "",
      q.get("categorynum") || "",
    );
  }
  try {
    const detailHtml = await fetchHtml(fetchUrl);
    const attachments = extractAttachmentLinksFromHtml(detailHtml, fetchUrl);
    const text = detailHtml
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { text, attachments };
  } catch (e) {
    if (item.snippet) return { text: item.snippet, attachments: [] };
    throw e;
  }
}

export async function runSource(
  source: CrawlerSourceConfig,
): Promise<{ saved: number; fail?: string }> {
  try {
    const items = await fetchItems(source);

    // 先按标题关键词过滤，跳过无关条目，避免无谓的详情页抓取与 AI 消耗
    const matchedItems = items
      .map((item) => ({
        item,
        keywords: matchKeywords(
          `${item.title} ${item.snippet ?? ""}`,
          source.keywords,
        ),
      }))
      .filter((x) => x.keywords.length > 0);

    // 查已入库 URL，避免对已抽取过的公告重复抓详情调 AI
    const existingRows = matchedItems.length
      ? await db.announcement.findMany({
          where: { url: { in: matchedItems.map((x) => x.item.url) } },
          select: { url: true, purchaser: true, winner: true },
        })
      : [];
    const existingSet = new Set(
      existingRows
        .filter((r) => r.purchaser || r.winner)
        .map((r) => r.url),
    );

    const limit = pLimit(6);
    let saved = 0;

    await Promise.all(
      matchedItems.map(({ item, keywords }) =>
        limit(async () => {
          if (existingSet.has(item.url)) return;
          try {
            const { text, attachments: rawAttachments } =
              await fetchItemDetail(item);
            const { attachments, attachmentText } =
              await extractAttachmentsContent(rawAttachments);
            const extracted = await extractAnnouncement(
              text || attachmentText || item.title,
            );

            const rawPurchaser = extracted.purchaser || item.purchaser || null;
            const purchaser = rawPurchaser
              ? normalizeUnitName(rawPurchaser).slice(0, 185)
              : null;
            const winner = extracted.winner
              ? normalizeUnitName(extracted.winner).slice(0, 185)
              : null;

            const rawAmount = extracted.amount ?? item.amount ?? null;
            const amount =
              rawAmount !== null && rawAmount !== undefined
                ? String(rawAmount).trim().slice(0, 120) || null
                : null;
            const region = String(
              extracted.region || item.region || source.region || "",
            )
              .trim()
              .slice(0, 80) || null;
            const title = String(item.title || "").trim().slice(0, 190);
            if (!title) return;

            let publishDate: Date | null = null;
            const dateStr = extracted.publishDate || item.date;
            if (dateStr) {
              const parsed = new Date(dateStr);
              if (!Number.isNaN(parsed.getTime())) publishDate = parsed;
            }

            await db.announcement.upsert({
              where: { url: item.url },
              create: {
                title,
                url: item.url,
                sourceId: source.id,
                region,
                publishDate,
                content: text.slice(0, 10000),
                attachments: attachments as unknown as Prisma.InputJsonValue,
                attachmentText: attachmentText || "",
                purchaser,
                winner,
                amount,
                keywords: JSON.stringify(keywords),
              },
              update: {
                purchaser,
                winner,
                amount,
                attachments: attachments as unknown as Prisma.InputJsonValue,
                attachmentText: attachmentText || "",
                keywords: JSON.stringify(keywords),
              },
            });

            saved++;
          } catch (itemErr) {
            console.warn(
              `[runner] 跳过失败条目 ${item.url}: ${(itemErr as Error).message}`,
            );
          }
        }),
      ),
    );

    await db.crawlerSource.update({
      where: { id: source.id },
      data: {
        lastRunAt: new Date(),
        lastStatus: `success (入库 ${saved} / 命中 ${matchedItems.length})`,
      },
    });

    return { saved };
  } catch (error) {
    await db.crawlerSource.update({
      where: { id: source.id },
      data: {
        lastRunAt: new Date(),
        lastStatus: `fail: ${(error as Error).message}`,
      },
    });
    return { saved: 0, fail: (error as Error).message };
  }
}
