import axios from "axios";
import { throttleHost } from "./fetcher";
import {
  extractAttachmentLinksFromHtml,
  type AttachmentMeta,
} from "../attachments";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const BASE = "https://www.ccgp-chongqing.gov.cn";

export interface ChongqingItem {
  title: string;
  url: string;
  date?: string;
  purchaser?: string;
  region?: string;
  amount?: string;
  detailApiUrl: string;
}

interface CqNotice {
  id?: string;
  title?: string;
  issueTime?: string;
  buyerName?: string;
  districtName?: string;
  projectBudget?: number;
  noticeType?: number;
}

async function queryChongqingOnce(
  keyword: string,
  noticeType: string,
  pageSize: number,
): Promise<ChongqingItem[]> {
  const params: Record<string, string | number> = {
    pi: 1,
    ps: pageSize,
    title: keyword,
  };
  if (noticeType && noticeType !== "all") {
    params.noticeType = noticeType;
  }

  const res = await axios.get<{ notices?: CqNotice[] }>(
    `${BASE}/gwebsite/api/v1/notices/stable`,
    {
      timeout: 20000,
      params,
      headers: { "User-Agent": UA, Referer: `${BASE}/` },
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
        date: r.issueTime ? String(r.issueTime).slice(0, 10) : undefined,
        purchaser: r.buyerName ? String(r.buyerName).trim() : undefined,
        region: r.districtName ? `重庆市${r.districtName}` : "重庆市",
        amount:
          typeof r.projectBudget === "number" && r.projectBudget > 0
            ? `${(r.projectBudget / 10000).toFixed(2)}万元`
            : undefined,
        detailApiUrl: `${BASE}/gwebsite/api/v1/notices/stable/${id}`,
      };
    });
}

/**
 * 重庆市政府采购网 JSON API 适配器
 * listUrl 格式：chongqing:<noticeType|all>:<逗号分隔检索词>
 * noticeType: 200=采购公告, 300=中标结果, all=全部
 */
export async function fetchChongqingProcurement(
  noticeType = "all",
  searchText = "",
  pageSize = 15,
): Promise<ChongqingItem[]> {
  const terms = searchText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const queries = terms.length > 0 ? terms : ["养老"];

  const merged = new Map<string, ChongqingItem>();
  for (const term of queries) {
    try {
      const list = await queryChongqingOnce(term, noticeType, pageSize);
      for (const item of list) {
        if (!merged.has(item.url)) merged.set(item.url, item);
      }
    } catch (e) {
      console.warn(`[chongqing] 检索"${term}"失败: ${(e as Error).message}`);
    }
  }
  return Array.from(merged.values());
}

export async function fetchChongqingDetail(
  detailApiUrl: string,
): Promise<{ text: string; attachments: AttachmentMeta[] }> {
  await throttleHost(detailApiUrl, 300, 250);
  const res = await axios.get<{ notice?: { html?: string; content?: string } }>(
    detailApiUrl,
    {
      timeout: 20000,
      headers: { "User-Agent": UA },
    },
  );
  const html = String(res.data?.notice?.html ?? res.data?.notice?.content ?? "");
  const text = html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { text, attachments: extractAttachmentLinksFromHtml(html, BASE) };
}

export async function fetchChongqingDetailText(
  detailApiUrl: string,
): Promise<string> {
  const { text } = await fetchChongqingDetail(detailApiUrl);
  return text;
}
