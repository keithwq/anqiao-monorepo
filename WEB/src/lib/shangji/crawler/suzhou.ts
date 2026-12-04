import { getWithSession } from "./fetcher";

const HOST = "https://ggzy.suzhou.gov.cn";
const SITE_GUID = "7eb5f7f1-9041-43ad-8e13-8fcb82ea831a";
const LIST_API = `${HOST}/EpointWebBuilder/JyxxSearchAction.action`;

export interface ApiItem {
  title: string;
  url: string;
  date?: string;
}

async function queryOnce(
  categorynum: string,
  pageSize: number,
  searchText: string,
): Promise<ApiItem[]> {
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
      const url = `${HOST}/jump.html?infoguid=${infoid}&categorynum=${cat}`;
      return {
        title: String(x.title || x.title1 || "").trim(),
        url,
        date: x.postdate ? String(x.postdate) : undefined,
      };
    });
}

export async function fetchSuzhouProcurement(
  categorynum: string,
  pageSize = 20,
  searchText = "",
): Promise<ApiItem[]> {
  const terms = searchText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const queries = terms.length > 0 ? terms : [""];

  const merged = new Map<string, ApiItem>();
  for (const term of queries) {
    try {
      const list = await queryOnce(categorynum, pageSize, term);
      for (const item of list) {
        if (!merged.has(item.url)) merged.set(item.url, item);
      }
    } catch (e) {
      console.warn(`[suzhou] 检索"${term}"失败: ${(e as Error).message}`);
    }
  }
  return Array.from(merged.values());
}

export async function resolveSuzhouDetail(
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
  throw new Error(`未取到详情地址 infoid=${infoid}`);
}
