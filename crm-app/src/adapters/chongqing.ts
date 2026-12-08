import axios from "axios";
import { extractAttachmentLinksFromHtml, type AttachmentMeta } from "@/lib/attachments";
import { DEFAULT_UA, throttleHost } from "./http";
import type { RawTenderItem, SourceAdapter, SourceRunContext } from "./types";

const BASE = "https://www.ccgp-chongqing.gov.cn";

interface CqNotice {
  id?: string;
  title?: string;
  issueTime?: string;
  buyerName?: string;
  districtName?: string;
  projectBudget?: number;
}

async function queryChongqingOnce(
  keyword: string,
  noticeTypeParam: string,
  mappedType: RawTenderItem["noticeType"],
  pageSize: number,
): Promise<RawTenderItem[]> {
  await throttleHost(BASE, 350, 250);
  const params: Record<string, string | number> = {
    pi: 1,
    ps: pageSize,
    title: keyword,
  };
  if (noticeTypeParam && noticeTypeParam !== "all") {
    params.noticeType = noticeTypeParam;
  }

  const res = await axios.get<{ notices?: CqNotice[] }>(
    `${BASE}/gwebsite/api/v1/notices/stable`,
    {
      timeout: 20000,
      params,
      headers: { "User-Agent": DEFAULT_UA, Referer: `${BASE}/` },
    },
  );

  const rows = res.data?.notices ?? [];
  return rows
    .filter((r) => r.id && r.title)
    .map((r) => {
      const id = String(r.id);
      return {
        title: String(r.title).trim(),
        url: `${BASE}/notices/detail/${id}`,
        noticeType: mappedType,
        publishDate: r.issueTime ? String(r.issueTime).slice(0, 10) : undefined,
        purchaser: r.buyerName ? String(r.buyerName).trim() : undefined,
        region: r.districtName ? `重庆市/${r.districtName}` : "重庆市",
        amount:
          typeof r.projectBudget === "number" && r.projectBudget > 0
            ? `${(r.projectBudget / 10000).toFixed(2)}万元`
            : undefined,
        detailRef: `${BASE}/gwebsite/api/v1/notices/stable/${id}`,
      };
    });
}

export const chongqingAdapter: SourceAdapter = {
  type: "CHONGQING",

  async fetchBroad(ctx: SourceRunContext): Promise<RawTenderItem[]> {
    const noticeTypeParam = String(ctx.config.noticeType || "all");
    const mappedType =
      (ctx.config.mappedType as RawTenderItem["noticeType"]) || "OTHER";
    const pageSize = Number(ctx.config.pageSize || 15);
    const terms = ctx.queryTerms.slice(0, 8);

    const merged = new Map<string, RawTenderItem>();
    for (const term of terms) {
      try {
        const list = await queryChongqingOnce(
          term,
          noticeTypeParam,
          mappedType,
          pageSize,
        );
        for (const item of list) {
          if (!merged.has(item.url)) merged.set(item.url, item);
        }
      } catch (e) {
        console.warn(`[adapter:chongqing] 词「${term}」失败: ${(e as Error).message}`);
      }
    }
    return Array.from(merged.values());
  },

  async fetchDetail(
    item: RawTenderItem,
  ): Promise<{ content: string; attachments: AttachmentMeta[] }> {
    if (!item.detailRef) return { content: "", attachments: [] };
    await throttleHost(item.detailRef, 300, 200);
    const res = await axios.get<{ notice?: { html?: string; content?: string } }>(
      item.detailRef,
      { timeout: 20000, headers: { "User-Agent": DEFAULT_UA } },
    );
    const html = String(res.data?.notice?.html ?? res.data?.notice?.content ?? "");
    const content = html
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const attachments = extractAttachmentLinksFromHtml(html, BASE);
    return { content, attachments };
  },
};
