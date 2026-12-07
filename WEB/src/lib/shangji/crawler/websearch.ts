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
  "sogou.com",
  "baidu.com",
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

let sogouCookie = "";

async function searchSogouOnce(
  query: string,
  excludeCommercial: boolean,
): Promise<WebSearchItem[]> {
  await throttleHost("www.sogou.com", 1600, 600);
  const url = `https://www.sogou.com/web?query=${encodeURIComponent(query)}`;
  const res = await axios.get<string>(url, {
    timeout: 15000,
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "zh-CN,zh;q=0.9",
      ...(sogouCookie ? { Cookie: sogouCookie } : {}),
    },
  });

  const setCookies = res.headers["set-cookie"];
  if (Array.isArray(setCookies) && setCookies.length > 0) {
    sogouCookie = setCookies.map((c) => c.split(";")[0]).join("; ");
  }

  const html = String(res.data);
  const $ = cheerio.load(html);
  const pageTitle = $("title").text();
  if (
    pageTitle.includes("验证") ||
    pageTitle.includes("访问受限") ||
    pageTitle.includes("antispider")
  ) {
    return [];
  }
  const items: WebSearchItem[] = [];
  const seen = new Set<string>();

  $(".vrwrap, .rb").each((_, el) => {
    const box = $(el);
    const a = box.find("h3 a").first();
    if (!a.length) return;
    const title = a.text().replace(/\s+/g, " ").trim();
    const realUrl = (a.attr("href") || "").trim();
    if (
      !title ||
      !realUrl.startsWith("http") ||
      seen.has(realUrl) ||
      isNoiseHost(realUrl)
    ) {
      return;
    }
    if (excludeCommercial && isCommercialAggregatorUrl(realUrl)) return;
    seen.add(realUrl);

    const clone = box.clone();
    clone.find("style, script, h3").remove();
    const snippet = clone.text().replace(/\s+/g, " ").trim().slice(0, 600);
    items.push({ title, url: realUrl, snippet });
  });

  return items;
}

async function search360Once(
  query: string,
  excludeCommercial: boolean,
): Promise<WebSearchItem[]> {
  await throttleHost("www.so.com", 1200, 500);
  const url = `https://www.so.com/s?q=${encodeURIComponent(query)}`;
  const res = await axios.get<string>(url, {
    timeout: 15000,
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "zh-CN,zh;q=0.9",
    },
  });

  const html = String(res.data);
  if (html.includes("访问异常页面")) return [];

  const $ = cheerio.load(html);
  const items: WebSearchItem[] = [];

  $("li.res-list").each((_, el) => {
    const li = $(el);
    const a = li.find("h3 a").first();
    if (!a.length) return;
    const title = a.text().replace(/\s+/g, " ").trim();
    const realUrl = (a.attr("data-mdurl") || a.attr("href") || "").trim();
    if (!title || !realUrl.startsWith("http") || isNoiseHost(realUrl)) return;
    if (excludeCommercial && isCommercialAggregatorUrl(realUrl)) return;

    const clone = li.clone();
    clone.find("style, script, h3").remove();
    const snippet = clone.text().replace(/\s+/g, " ").trim().slice(0, 600);
    items.push({ title, url: realUrl, snippet });
  });

  return items;
}

/**
 * 全网招投标双引擎搜索（搜狗直出真实目标域名 + 360 搜索自动兜底）：
 * - 默认过滤千里马/采招网等商业风控站，并优先排序 *.gov.cn 官方源；
 * - 单引擎偶发限流时自动切换另一引擎，避免返回空结果。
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
  for (const rawQ of queries) {
    const q = preferGov && !rawQ.includes("政府") && !rawQ.includes("site:")
      ? `${rawQ} 政府采购`
      : rawQ;
    try {
      // 先查搜狗（直出真实 .gov.cn 链接），若为空自动兜底 360 搜索
      let list = await searchSogouOnce(q, excludeCommercial);
      if (list.length === 0) {
        list = await search360Once(rawQ, excludeCommercial);
      }
      for (const item of list) {
        if (!merged.has(item.url)) merged.set(item.url, item);
      }
    } catch (e) {
      console.warn(`[websearch] 检索"${q}"失败: ${(e as Error).message}`);
    }
  }

  return Array.from(merged.values()).sort((a, b) => {
    const ag = isGovOfficialUrl(a.url) ? 0 : 1;
    const bg = isGovOfficialUrl(b.url) ? 0 : 1;
    return ag - bg;
  });
}
