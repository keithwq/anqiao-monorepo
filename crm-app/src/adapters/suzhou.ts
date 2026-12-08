import { extractAttachmentLinksFromHtml, type AttachmentMeta } from "@/lib/attachments";
import { fetchHtmlClean, getWithSession } from "./http";
import type { RawTenderItem, SourceAdapter, SourceRunContext } from "./types";

const HOST = "https://ggzy.suzhou.gov.cn";
const SITE_GUID = "7eb5f7f1-9041-43ad-8e13-8fcb82ea831a";
const LIST_API = `${HOST}/EpointWebBuilder/JyxxSearchAction.action`;

async function querySuzhouOnce(
  categorynum: string,
  pageSize: number,
  searchText: string,
  noticeType: RawTenderItem["noticeType"],
): Promise<RawTenderItem[]> {
  const data = (await getWithSession(LIST_API, {
    cmd: "getList1",
    categorynum,
    diqu: "苏州市",
    xmmc: searchText,
    zstype: "",
    zblx: "",
    starttime: "",
    endtime: "",
    siteguid: SITE_GUID,
    pageIndex: 0,
    pageSize,
  })) as string | Record<string, unknown>;

  const payload = (
    typeof data === "string" ? JSON.parse(data) : data
  ) as Record<string, unknown>;
  let custom = payload?.custom as string | Record<string, unknown> | undefined;
  if (typeof custom === "string") {
    custom = JSON.parse(custom) as Record<string, unknown>;
  }
  const table = (custom?.Table || custom?.table || []) as Record<
    string,
    unknown
  >[];

  return table
    .filter((x) => x.infoid && (x.title || x.title1))
    .map((x) => {
      const infoid = String(x.infoid);
      const cat = String(x.categorynum || categorynum);
      return {
        title: String(x.title || x.title1 || "").trim(),
        url: `${HOST}/jump.html?infoguid=${infoid}&categorynum=${cat}`,
        noticeType,
        publishDate: x.postdate ? String(x.postdate).slice(0, 10) : undefined,
        region: "江苏省/苏州市",
        detailRef: `${infoid}|${cat}`,
      };
    });
}

async function resolveSuzhouDetailUrl(
  infoid: string,
  categorynum: string,
): Promise<string> {
  const data = (await getWithSession(LIST_API, {
    cmd: "getDetailPath",
    categorynum,
    infoid,
    siteguid: SITE_GUID,
    pageIndex: 0,
  })) as string | Record<string, unknown>;
  const payload = (
    typeof data === "string" ? JSON.parse(data) : data
  ) as Record<string, unknown>;
  const detailPath = payload?.custom;
  if (typeof detailPath === "string" && detailPath.length > 0) {
    return detailPath.startsWith("http") ? detailPath : `${HOST}${detailPath}`;
  }
  throw new Error(`苏州详情路径为空 infoid=${infoid}`);
}

export const suzhouAdapter: SourceAdapter = {
  type: "SUZHOU",

  async fetchBroad(ctx: SourceRunContext): Promise<RawTenderItem[]> {
    const categorynum = String(ctx.config.categorynum || "003004006");
    const pageSize = Number(ctx.config.pageSize || 20);
    const noticeType = (ctx.config.noticeType as RawTenderItem["noticeType"]) || "OTHER";
    const terms = ctx.queryTerms.slice(0, 10);

    const merged = new Map<string, RawTenderItem>();
    for (const term of terms) {
      try {
        const list = await querySuzhouOnce(categorynum, pageSize, term, noticeType);
        for (const item of list) {
          if (!merged.has(item.url)) merged.set(item.url, item);
        }
      } catch (e) {
        console.warn(`[adapter:suzhou] 词「${term}」失败: ${(e as Error).message}`);
      }
    }
    return Array.from(merged.values());
  },

  async fetchDetail(
    item: RawTenderItem,
  ): Promise<{ content: string; attachments: AttachmentMeta[] }> {
    if (!item.detailRef) return { content: "", attachments: [] };
    const [infoid, cat] = item.detailRef.split("|");
    const detailUrl = await resolveSuzhouDetailUrl(infoid, cat);
    const { html, text } = await fetchHtmlClean(detailUrl);
    const attachments = extractAttachmentLinksFromHtml(html, detailUrl);
    return { content: text, attachments };
  },
};
