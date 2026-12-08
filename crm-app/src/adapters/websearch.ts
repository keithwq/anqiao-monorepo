import axios from "axios";
import * as cheerio from "cheerio";
import {
  isCommercialAggregatorUrl,
  isGovOfficialUrl,
} from "@/lib/source-policy";
import { inferNoticeType } from "@/lib/normalize";
import { DEFAULT_UA, fetchHtmlClean, throttleHost } from "./http";
import { extractAttachmentLinksFromHtml } from "@/lib/attachments";
import type {
  RawTenderItem,
  ReverseSearchContext,
  SourceAdapter,
} from "./types";

const NOISE_HOSTS = [
  "so.com",
  "360.cn",
  "sogou.com",
  "baidu.com",
  "zhihu.com",
  "bilibili.com",
  "douyin.com",
  "weibo.com",
  "xiaohongshu.com",
  "bing.com",
];

function isNoiseHost(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return NOISE_HOSTS.some((n) => host === n || host.endsWith(`.${n}`));
  } catch {
    return true;
  }
}

async function querySo360(query: string): Promise<RawTenderItem[]> {
  await throttleHost("www.so.com", 1200, 400);
  const url = `https://www.so.com/s?q=${encodeURIComponent(query)}`;
  const res = await axios.get<string>(url, {
    timeout: 15000,
    headers: {
      "User-Agent": DEFAULT_UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "zh-CN,zh;q=0.9",
    },
  });

  const $ = cheerio.load(String(res.data));
  const items: RawTenderItem[] = [];
  const seen = new Set<string>();

  $("li.res-list").each((_, el) => {
    const box = $(el);
    const a = box.find("h3 a").first();
    if (!a.length) return;
    const title = a.text().replace(/\s+/g, " ").trim();
    const realUrl = (
      a.attr("data-mdurl") ||
      a.attr("href") ||
      ""
    ).trim();
    if (
      !title ||
      !realUrl.startsWith("http") ||
      seen.has(realUrl) ||
      isNoiseHost(realUrl) ||
      isCommercialAggregatorUrl(realUrl)
    ) {
      return;
    }
    if (!isGovOfficialUrl(realUrl)) return;
    seen.add(realUrl);

    const snippet = box
      .find(".res-desc, p")
      .text()
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 600);
    items.push({
      title,
      url: realUrl,
      noticeType: inferNoticeType(title),
      content: snippet || undefined,
    });
  });

  return items;
}

/**
 * 政务官网定向反查适配器：仅在「客户反查」时按公司名+政务域名补全历史标讯，
 * 严格屏蔽商业聚合站（防验证码与付费墙陷阱）。
 */
export const websearchReverseAdapter: SourceAdapter = {
  type: "WEBSEARCH",

  async reverseLookup(ctx: ReverseSearchContext): Promise<RawTenderItem[]> {
    const queries = [
      `"${ctx.companyName}" 中标 OR 采购 site:gov.cn`,
      `"${ctx.companyName}" 养老 OR 适老化 OR 健康监测 OR 医疗 site:gov.cn`,
    ];
    const merged = new Map<string, RawTenderItem>();

    for (const q of queries) {
      try {
        const list = await querySo360(q);
        for (const item of list) {
          if (!merged.has(item.url)) merged.set(item.url, item);
        }
      } catch (e) {
        console.warn(`[adapter:websearch] 反查失败(${ctx.companyName}): ${(e as Error).message}`);
      }
    }

    const results = Array.from(merged.values()).slice(0, ctx.maxResults ?? 8);

    // 尝试对前 4 条政务原文页抓干净正文与附件链接
    for (const item of results.slice(0, 4)) {
      try {
        const { html, text } = await fetchHtmlClean(item.url);
        if (text.length > 100) {
          item.content = text.slice(0, 20000);
          item.attachments = extractAttachmentLinksFromHtml(html, item.url);
        }
      } catch {
        // 保留搜索摘要作为兜底
      }
    }

    return results;
  },
};
