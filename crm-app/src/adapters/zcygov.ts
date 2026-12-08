import axios from "axios";
import {
  extractAttachmentLinksFromHtml,
  extractZcyAttachmentVO,
  mergeAttachments,
  type AttachmentMeta,
} from "@/lib/attachments";
import { DEFAULT_UA, throttleHost } from "./http";
import type { RawTenderItem, SourceAdapter, SourceRunContext } from "./types";

interface ZcyRow {
  articleId?: string;
  title?: string;
  author?: string;
  publishDate?: number | string;
  districtName?: string;
}

function formatDate(raw: number | string | undefined): string | undefined {
  if (!raw) return undefined;
  const d = typeof raw === "number" ? new Date(raw) : new Date(raw);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

async function queryZcyOnce(
  host: string,
  categoryCode: string,
  keyword: string,
  pageSize: number,
  noticeType: RawTenderItem["noticeType"],
): Promise<RawTenderItem[]> {
  const base = host.replace(/\/+$/, "");
  const postOnce = async () => {
    await throttleHost(base, 350, 250);
    return axios.post(
      `${base}/portal/category`,
      { pageNo: 1, pageSize, categoryCode, keyword },
      {
        timeout: 20000,
        headers: {
          "Content-Type": "application/json",
          "User-Agent": DEFAULT_UA,
          Referer: `${base}/`,
        },
      },
    );
  };

  let res;
  try {
    res = await postOnce();
  } catch (err) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 429) {
      await new Promise((r) => setTimeout(r, 1500));
      res = await postOnce();
    } else {
      throw err;
    }
  }

  const rows = (res.data?.result?.data?.data ?? []) as ZcyRow[];
  return rows
    .filter((r) => r.articleId && r.title)
    .map((r) => {
      const encodedId = encodeURIComponent(String(r.articleId));
      return {
        title: String(r.title).trim(),
        url: `${base}/site/detail?parentId=600007&articleId=${encodedId}`,
        noticeType,
        publishDate: formatDate(r.publishDate),
        purchaser: r.author ? String(r.author).trim() : undefined,
        region: r.districtName ? String(r.districtName).trim() : undefined,
        detailRef: `${base}/portal/detail?articleId=${encodedId}`,
      };
    });
}

export const zcygovAdapter: SourceAdapter = {
  type: "ZCYGOV",

  async fetchBroad(ctx: SourceRunContext): Promise<RawTenderItem[]> {
    const host = String(ctx.config.host || "");
    const categoryCode = String(ctx.config.categoryCode || "ZcyAnnouncement3004");
    const pageSize = Number(ctx.config.pageSize || 15);
    const noticeType = (ctx.config.noticeType as RawTenderItem["noticeType"]) || "OTHER";
    if (!host) return [];

    const terms = ctx.queryTerms.slice(0, 10);
    const merged = new Map<string, RawTenderItem>();

    for (const term of terms) {
      try {
        const list = await queryZcyOnce(host, categoryCode, term, pageSize, noticeType);
        for (const item of list) {
          if (!merged.has(item.url)) {
            merged.set(item.url, {
              ...item,
              region: item.region || ctx.region,
            });
          }
        }
      } catch (e) {
        console.warn(`[adapter:zcygov] ${host} 词「${term}」失败: ${(e as Error).message}`);
      }
    }

    return Array.from(merged.values());
  },

  async fetchDetail(
    item: RawTenderItem,
  ): Promise<{ content: string; attachments: AttachmentMeta[] }> {
    if (!item.detailRef) return { content: "", attachments: [] };
    const fetchOnce = async () => {
      await throttleHost(item.detailRef!, 250, 200);
      return axios.get(item.detailRef!, {
        timeout: 20000,
        headers: { "User-Agent": DEFAULT_UA },
      });
    };

    let res;
    try {
      res = await fetchOnce();
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 429) {
        await new Promise((r) => setTimeout(r, 1500));
        res = await fetchOnce();
      } else {
        throw err;
      }
    }

    const data = res.data?.result?.data ?? {};
    const html = String(data.content ?? "");
    const host = new URL(item.detailRef).origin;
    const fromVO = extractZcyAttachmentVO(data.attachmentVO, host);
    const fromHtml = extractAttachmentLinksFromHtml(html, host);
    const content = html
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    return {
      content,
      attachments: mergeAttachments(fromVO, fromHtml),
    };
  },
};
