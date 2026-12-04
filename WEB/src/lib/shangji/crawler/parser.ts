import * as cheerio from "cheerio";

export interface ParsedItem {
  title: string;
  url: string;
  date?: string;
  purchaser?: string;
  winner?: string;
  region?: string;
  amount?: string;
  detailApiUrl?: string;
  snippet?: string;
}

export interface FieldSelectors {
  title: string;
  url: string;
  date?: string;
  purchaser?: string;
  winner?: string;
}

function resolveUrl(href: string, baseUrl: string): string {
  if (!href) return "";
  if (href.startsWith("http://") || href.startsWith("https://")) return href;
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return "";
  }
}

export function parseList(
  html: string,
  fields: FieldSelectors,
  baseUrl = "",
): ParsedItem[] {
  const $ = cheerio.load(html);
  const sel = fields.url || "a";
  const seen = new Set<string>();

  return $(sel)
    .toArray()
    .map((el) => {
      const a = $(el);
      const href = a.attr("href")?.trim() || "";
      const container = a.closest("li, div, tr");
      const url = resolveUrl(href, baseUrl);
      const title = a.text().trim();

      return {
        title,
        url,
        date: fields.date
          ? container.find(fields.date).text().trim()
          : undefined,
        purchaser: fields.purchaser
          ? container.find(fields.purchaser).text().trim()
          : undefined,
        winner: fields.winner
          ? container.find(fields.winner).text().trim()
          : undefined,
      };
    })
    .filter((i) => {
      if (!i.title || !i.url || seen.has(i.url)) return false;
      seen.add(i.url);
      return true;
    });
}
