import axios from "axios";
import { throttleHost } from "./fetcher";
import {
  extractAttachmentLinksFromHtml,
  extractZcyAttachmentVO,
  mergeAttachments,
  type AttachmentMeta,
} from "../attachments";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export interface ZcyItem {
  title: string;
  url: string;
  date?: string;
  purchaser?: string;
  region?: string;
  detailApiUrl: string;
}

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
): Promise<ZcyItem[]> {
  const base = host.replace(/\/+$/, "");
  const postOnce = () =>
    axios.post(
      `${base}/portal/category`,
      {
        pageNo: 1,
        pageSize,
        categoryCode,
        keyword,
      },
      {
        timeout: 20000,
        headers: {
          "Content-Type": "application/json",
          "User-Agent": UA,
          Referer: `${base}/`,
        },
      },
    );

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
        date: formatDate(r.publishDate),
        purchaser: r.author ? String(r.author).trim() : undefined,
        region: r.districtName ? String(r.districtName).trim() : undefined,
        detailApiUrl: `${base}/portal/detail?articleId=${encodedId}`,
      };
    });
}

/**
 * 政采云（ZCYGov）统一 JSON 接口取数：支持上海、浙江、安徽、广西等省级政府采购网。
 * listUrl 格式：zcygov:<host>|<categoryCode>|<逗号分隔检索词>
 */
export async function fetchZcyProcurement(
  host: string,
  categoryCode: string,
  searchText = "",
  pageSize = 15,
): Promise<ZcyItem[]> {
  const terms = searchText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const queries = terms.length > 0 ? terms : ["养老"];

  const merged = new Map<string, ZcyItem>();
  for (const term of queries) {
    try {
      const list = await queryZcyOnce(host, categoryCode, term, pageSize);
      for (const item of list) {
        if (!merged.has(item.url)) merged.set(item.url, item);
      }
    } catch (e) {
      console.warn(
        `[zcygov] ${host} 检索"${term}"失败: ${(e as Error).message}`,
      );
    }
  }
  return Array.from(merged.values());
}

export async function fetchZcyDetail(
  detailApiUrl: string,
): Promise<{ text: string; attachments: AttachmentMeta[] }> {
  const fetchOnce = async () => {
    await throttleHost(detailApiUrl, 250, 200);
    return axios.get(detailApiUrl, {
      timeout: 20000,
      headers: { "User-Agent": UA },
    });
  };

  let res;
  try {
    res = await fetchOnce();
  } catch (err) {
    // 广西等站偶发 429 限流，等待 1.5 秒重试一次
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
  const host = new URL(detailApiUrl).origin;
  const fromVO = extractZcyAttachmentVO(data.attachmentVO, host);
  const fromHtml = extractAttachmentLinksFromHtml(html, host);
  const text = html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { text, attachments: mergeAttachments(fromVO, fromHtml) };
}

export async function fetchZcyDetailText(detailApiUrl: string): Promise<string> {
  const { text } = await fetchZcyDetail(detailApiUrl);
  return text;
}
