import axios from "axios";
import * as cheerio from "cheerio";
import {
  isCommercialAggregatorUrl,
  isGovOfficialUrl,
} from "../source-policy";
import { throttleHost } from "./fetcher";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

export interface WebSearchItem {
  title: string;
  url: string;
  snippet?: string;
}

const NOISE_HOSTS = [
  "so.com",
  "360.cn",
  "360kan.com",
  "baike.baidu.com",
  "zhihu.com",
  "bilibili.com",
  "douyin.com",
  "weibo.com",
  "xiaohongshu.com",
  "map.baidu.com",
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

async function search360Once(
  query: string,
  excludeCommercial: boolean,
): Promise<WebSearchItem[]> {
  await throttleHost("www.so.com", 550, 400);
  const url = `https://www.so.com/s?q=${encodeURIComponent(query)}`;
  const res = await axios.get<string>(url, {
    timeout: 15000,
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "zh-CN,zh;q=0.9",
    },
  });

  const $ = cheerio.load(String(res.data));
  const items: WebSearchItem[] = [];

  $("li.res-list").each((_, el) => {
    const li = $(el);
    const a = li.find("h3 a").first();
    if (!a.length) return;
    const title = a.text().replace(/\s+/g, " ").trim();
    // 360 搜索将真实目标 URL 放在 data-mdurl 属性中
    const realUrl = (a.attr("data-mdurl") || a.attr("href") || "").trim();
    if (!title || !realUrl.startsWith("http") || isNoiseHost(realUrl)) return;
    if (excludeCommercial && isCommercialAggregatorUrl(realUrl)) return;

    // 清理样式标签再取摘要文本
    const clone = li.clone();
    clone.find("style, script, h3").remove();
    const snippet = clone.text().replace(/\s+/g, " ").trim().slice(0, 600);

    items.push({ title, url: realUrl, snippet });
  });

  return items;
}

/**
 * 全网招投标搜索（基于 360 搜索，提取 data-mdurl 真实目标域名与摘要）
 * 默认过滤千里马/采招网等商业付费与高频人机校验站，并优先检索和排序 *.gov.cn 官方源。
 */
export async function fetchWebSearch(
  searchText: string,
  options: { excludeCommercial?: boolean; preferGov?: boolean } = {},
): Promise<WebSearchItem[]> {
  const excludeCommercial = options.excludeCommercial ?? true;
  const preferGov = options.preferGov ?? true;

  const terms = searchText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const queries = terms.length > 0 ? terms : ["智慧养老 招标公告"];

  const merged = new Map<string, WebSearchItem>();
  for (const q of queries) {
    try {
      // 1) 优先定向检索政府采购/政务官网（零验证码、正文完整、带原附件）
      if (preferGov && !q.includes("site:")) {
        const govList = await search360Once(`${q} site:gov.cn`, excludeCommercial);
        for (const item of govList) {
          if (!merged.has(item.url)) merged.set(item.url, item);
        }
      }
      // 2) 补充非商业聚合站的公开招投标页面
      const generalList = await search360Once(q, excludeCommercial);
      for (const item of generalList) {
        if (!merged.has(item.url)) merged.set(item.url, item);
      }
    } catch (e) {
      console.warn(`[websearch] 检索"${q}"失败: ${(e as Error).message}`);
    }
  }

  // 政府官方源优先排序
  return Array.from(merged.values()).sort((a, b) => {
    const ag = isGovOfficialUrl(a.url) ? 0 : 1;
    const bg = isGovOfficialUrl(b.url) ? 0 : 1;
    return ag - bg;
  });
}
