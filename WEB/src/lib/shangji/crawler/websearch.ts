import axios from "axios";
import * as cheerio from "cheerio";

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

async function search360Once(query: string): Promise<WebSearchItem[]> {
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
 * 实测华为云服务器直连返回完整中文结果，无验证码、无关键词截断。
 */
export async function fetchWebSearch(
  searchText: string,
): Promise<WebSearchItem[]> {
  const terms = searchText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const queries = terms.length > 0 ? terms : ["智慧养老 招标公告"];

  const merged = new Map<string, WebSearchItem>();
  for (const q of queries) {
    try {
      const list = await search360Once(q);
      for (const item of list) {
        if (!merged.has(item.url)) merged.set(item.url, item);
      }
    } catch (e) {
      console.warn(`[websearch] 检索"${q}"失败: ${(e as Error).message}`);
    }
  }
  return Array.from(merged.values());
}
