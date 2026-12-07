import axios from "axios";
import * as cheerio from "cheerio";
import AdmZip from "adm-zip";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { fetchHtml, throttleHost } from "./crawler/fetcher";
import { resolveSuzhouDetail } from "./crawler/suzhou";
import {
  isCommercialAggregatorUrl,
  isGovOfficialUrl,
} from "./source-policy";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const MAX_BYTES = 12 * 1024 * 1024; // 12 MB 单附件上限
const MAX_PARSE_FILES = 4;
const MAX_PER_FILE_CHARS = 40000;
const MAX_TOTAL_CHARS = 100000;

export interface AttachmentMeta {
  name: string;
  url: string;
  ext: string;
  extracted?: boolean;
}

function guessExt(url: string, name: string): string {
  const combined = `${name} ${url}`.toLowerCase();
  const m = combined.match(/\.(pdf|docx|doc|xlsx|xls|txt|csv|zip|rar)(?:[?#\s]|$)/);
  return m ? m[1] : "";
}

function isLikelyAttachmentUrl(url: string, name: string): boolean {
  const ext = guessExt(url, name);
  if (ext) return true;
  const low = `${url} ${name}`.toLowerCase();
  return (
    low.includes("open-doc") ||
    low.includes("attach") ||
    low.includes("download") ||
    low.includes("附件") ||
    low.includes("招标文件") ||
    low.includes("采购文件")
  );
}

export function extractAttachmentLinksFromHtml(
  html: string,
  baseUrl: string,
): AttachmentMeta[] {
  if (!html) return [];
  const $ = cheerio.load(html);
  const map = new Map<string, AttachmentMeta>();

  $("a[href]").each((_, el) => {
    const a = $(el);
    const rawHref = (a.attr("href") || "").trim();
    if (!rawHref || rawHref.startsWith("javascript:") || rawHref.startsWith("#")) {
      return;
    }
    let fullUrl = "";
    try {
      fullUrl = new URL(rawHref, baseUrl).href;
    } catch {
      return;
    }
    if (!fullUrl.startsWith("http")) return;

    const name = (a.text() || a.attr("title") || "").replace(/\s+/g, " ").trim();
    if (!isLikelyAttachmentUrl(fullUrl, name)) return;
    // 排除纯页面链接（如非文件后缀的普通政务详情页）
    const ext = guessExt(fullUrl, name);
    if (!ext && !fullUrl.includes("open-doc") && !fullUrl.includes("download")) {
      return;
    }

    if (!map.has(fullUrl)) {
      const fallbackName =
        name ||
        decodeURIComponent(fullUrl.split("/").pop()?.split("?")[0] || "附件").slice(
          0,
          120,
        );
      map.set(fullUrl, {
        name: fallbackName.slice(0, 120),
        url: fullUrl,
        ext: ext || "file",
      });
    }
  });

  return Array.from(map.values()).slice(0, 10);
}

export function mergeAttachments(
  a: AttachmentMeta[],
  b: AttachmentMeta[],
): AttachmentMeta[] {
  const map = new Map<string, AttachmentMeta>();
  for (const item of [...a, ...b]) {
    if (!item?.url) continue;
    const prev = map.get(item.url);
    if (!prev || (!prev.extracted && item.extracted)) {
      map.set(item.url, item);
    }
  }
  return Array.from(map.values()).slice(0, 12);
}

function cleanXmlText(xml: string): string {
  return xml
    .replace(/<w:p[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function parsePdfBuffer(buf: Buffer): Promise<string> {
  // 直接引用 pdf-parse/lib/pdf-parse.js，绕过 index.js 的调试样本文件读取
  type PdfFn = (b: Buffer) => Promise<{ text?: string }>;
  const mod = (await import("pdf-parse/lib/pdf-parse.js")) as unknown as
    | PdfFn
    | { default?: PdfFn };
  const fn = typeof mod === "function" ? mod : mod.default;
  if (!fn) return "";
  const parsed = await fn(buf);
  return String(parsed?.text ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseDocxBuffer(buf: Buffer): string {
  const zip = new AdmZip(buf);
  const parts: string[] = [];
  for (const entry of zip.getEntries()) {
    if (
      entry.entryName === "word/document.xml" ||
      /^word\/(header|footer)\d*\.xml$/i.test(entry.entryName)
    ) {
      parts.push(cleanXmlText(entry.getData().toString("utf8")));
    }
  }
  return parts.join("\n").trim();
}

function parseXlsxBuffer(buf: Buffer): string {
  const zip = new AdmZip(buf);
  const parts: string[] = [];
  const shared = zip.getEntry("xl/sharedStrings.xml");
  if (shared) {
    parts.push(cleanXmlText(shared.getData().toString("utf8")));
  }
  for (const entry of zip.getEntries()) {
    if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(entry.entryName)) {
      const sheetText = cleanXmlText(entry.getData().toString("utf8"));
      if (sheetText) parts.push(sheetText.slice(0, 15000));
    }
  }
  return parts.join("\n").trim();
}

/**
 * 旧版二进制 Word (.doc / OLE2) 中文与 ASCII 文本兜底抽取
 * 中文政府招标文件大量使用 .doc，其正文以 UTF-16LE 存储在 WordDocument 流中。
 */
function parseLegacyDocBuffer(buf: Buffer): string {
  const utf16 = buf.toString("utf16le");
  const segments = utf16.match(
    /[\u4e00-\u9fff][\u4e00-\u9fff0-9A-Za-z，。、；：（）()【】《》“”"'\-—./%\s]{4,}/g,
  );
  if (!segments || segments.length === 0) return "";
  const cleaned = segments
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 6 && /[\u4e00-\u9fff]{2,}/.test(s));
  return Array.from(new Set(cleaned)).join("\n").slice(0, MAX_PER_FILE_CHARS);
}

/**
 * 解压 .zip 附件包并解析内部 PDF / DOCX / DOC / XLSX / TXT 文档
 */
async function parseZipBuffer(buf: Buffer): Promise<string> {
  const zip = new AdmZip(buf);
  const blocks: string[] = [];
  let count = 0;

  for (const entry of zip.getEntries()) {
    if (entry.isDirectory || count >= 3) continue;
    const lower = entry.entryName.toLowerCase();
    if (lower.startsWith("__macosx/")) continue;
    const data = entry.getData();
    if (!data || data.length === 0 || data.length > MAX_BYTES) continue;

    try {
      let text = "";
      if (lower.endsWith(".pdf")) {
        text = await parsePdfBuffer(data);
      } else if (lower.endsWith(".docx")) {
        text = parseDocxBuffer(data);
      } else if (lower.endsWith(".xlsx")) {
        text = parseXlsxBuffer(data);
      } else if (lower.endsWith(".doc")) {
        text = parseLegacyDocBuffer(data);
      } else if (lower.endsWith(".txt") || lower.endsWith(".csv")) {
        text = data.toString("utf8").replace(/\s+/g, " ").trim();
      }
      if (text && text.length >= 15) {
        blocks.push(`【压缩包内文件：${entry.name}】\n${text.slice(0, 20000)}`);
        count++;
      }
    } catch {
      // 跳过压缩包内损坏子文件
    }
  }
  return blocks.join("\n\n").trim();
}

async function downloadAndParseOne(att: AttachmentMeta): Promise<string> {
  const parseable = new Set(["pdf", "docx", "doc", "xlsx", "txt", "csv", "zip"]);
  if (att.ext && !parseable.has(att.ext) && att.ext !== "file") {
    return "";
  }

  const res = await axios.get<ArrayBuffer>(att.url, {
    responseType: "arraybuffer",
    timeout: 18000,
    maxContentLength: MAX_BYTES,
    maxBodyLength: MAX_BYTES,
    headers: { "User-Agent": UA },
  });

  const buf = Buffer.from(res.data);
  if (buf.length === 0 || buf.length > MAX_BYTES) return "";

  const contentType = String(res.headers["content-type"] || "").toLowerCase();
  const isPdf =
    att.ext === "pdf" ||
    contentType.includes("application/pdf") ||
    buf.subarray(0, 5).toString("ascii") === "%PDF-";
  const isZip = buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b;
  const isOle2 =
    buf.length >= 4 &&
    buf[0] === 0xd0 &&
    buf[1] === 0xcf &&
    buf[2] === 0x11 &&
    buf[3] === 0xe0;

  if (isPdf) {
    return parsePdfBuffer(buf);
  }
  if (att.ext === "docx" || (isZip && att.name.toLowerCase().endsWith(".docx"))) {
    return parseDocxBuffer(buf);
  }
  if (att.ext === "xlsx" || (isZip && att.name.toLowerCase().endsWith(".xlsx"))) {
    return parseXlsxBuffer(buf);
  }
  if (att.ext === "zip" || (isZip && (contentType.includes("zip") || att.name.toLowerCase().endsWith(".zip")))) {
    return parseZipBuffer(buf);
  }
  if (att.ext === "doc" || isOle2) {
    return parseLegacyDocBuffer(buf);
  }
  if (
    att.ext === "txt" ||
    att.ext === "csv" ||
    contentType.startsWith("text/plain") ||
    contentType.startsWith("text/csv")
  ) {
    return buf.toString("utf8").replace(/\s+/g, " ").trim();
  }
  return "";
}

/**
 * 下载并解析公告附件列表中的 PDF / DOCX / XLSX / TXT 正文
 */
export async function extractAttachmentsContent(
  attachments: AttachmentMeta[],
): Promise<{ attachments: AttachmentMeta[]; attachmentText: string }> {
  if (!attachments.length) return { attachments: [], attachmentText: "" };

  const updated = attachments.map((a) => ({ ...a }));
  const textBlocks: string[] = [];
  let parsedCount = 0;

  for (const att of updated) {
    if (parsedCount >= MAX_PARSE_FILES) break;
    try {
      const txt = await downloadAndParseOne(att);
      if (txt && txt.length >= 10) {
        att.extracted = true;
        textBlocks.push(`【附件：${att.name}】\n${txt.slice(0, MAX_PER_FILE_CHARS)}`);
        parsedCount++;
      }
    } catch (e) {
      console.warn(
        `[attachments] 解析附件失败 ${att.url}: ${(e as Error).message}`,
      );
    }
  }

  return {
    attachments: updated,
    attachmentText: textBlocks.join("\n\n").slice(0, MAX_TOTAL_CHARS),
  };
}

interface ZcyAttachmentVO {
  domain?: string;
  attachments?: Array<{ fileId?: string; name?: string; url?: string }>;
}

export function extractZcyAttachmentVO(
  attachmentVO: unknown,
  host: string,
): AttachmentMeta[] {
  if (!attachmentVO || typeof attachmentVO !== "object") return [];
  const vo = attachmentVO as ZcyAttachmentVO;
  const domain = (vo.domain || host || "").replace(/\/+$/, "");
  const list = Array.isArray(vo.attachments) ? vo.attachments : [];
  const out: AttachmentMeta[] = [];

  for (const item of list) {
    const rawUrl = item.url
      ? item.url
      : item.fileId
        ? `${domain}/${String(item.fileId).replace(/^\/+/, "")}`
        : "";
    if (!rawUrl || !rawUrl.startsWith("http")) continue;
    const name = String(item.name || item.fileId || "附件").trim();
    out.push({
      name: name.slice(0, 120),
      url: rawUrl,
      ext: guessExt(rawUrl, name) || "file",
    });
  }
  return out;
}

/**
 * 为库内单条历史公告补采并解析附件（支持政采云 / 重庆 / 苏州 / 普通 HTML 详情页）
 */
export async function backfillSingleAnnouncementAttachments(
  id: string,
): Promise<{
  id: string;
  attachmentCount: number;
  extractedChars: number;
  attachments: AttachmentMeta[];
}> {
  const ann = await db.announcement.findUnique({
    where: { id },
    select: { id: true, url: true, content: true },
  });
  if (!ann) throw new Error("公告不存在");

  // 跳过商业付费聚合站（千里马/采招网等），不向其发送详情/附件请求，避免触发人机验证
  if (isCommercialAggregatorUrl(ann.url)) {
    await db.announcement.update({
      where: { id: ann.id },
      data: {
        attachments: [] as unknown as Prisma.InputJsonValue,
        attachmentText: "",
      },
    });
    return {
      id: ann.id,
      attachmentCount: 0,
      extractedChars: 0,
      attachments: [],
    };
  }

  let foundAttachments: AttachmentMeta[] = [];
  let freshContent: string | null = null;

  try {
    const u = new URL(ann.url);
    await throttleHost(u.hostname, 350, 250);
    // 1. 政采云详情页（上海/浙江/安徽/广西）
    if (u.pathname.includes("/site/detail") && u.searchParams.get("articleId")) {
      const articleId = encodeURIComponent(u.searchParams.get("articleId")!);
      const detailUrl = `${u.origin}/portal/detail?articleId=${articleId}`;
      const res = await axios.get(detailUrl, {
        timeout: 15000,
        headers: { "User-Agent": UA },
      });
      const data = res.data?.result?.data ?? {};
      const html = String(data.content ?? "");
      const fromVO = extractZcyAttachmentVO(data.attachmentVO, u.origin);
      const fromHtml = extractAttachmentLinksFromHtml(html, u.origin);
      foundAttachments = mergeAttachments(fromVO, fromHtml);
      if (!ann.content || ann.content.length < 100) {
        freshContent = html
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 10000);
      }
    } else if (u.hostname.includes("ccgp-chongqing.gov.cn")) {
      // 2. 重庆政府采购网
      const noticeId = u.pathname.split("/").pop();
      if (noticeId) {
        const res = await axios.get(
          `https://www.ccgp-chongqing.gov.cn/gwebsite/api/v1/notices/stable/${noticeId}`,
          { timeout: 15000, headers: { "User-Agent": UA } },
        );
        const html = String(
          res.data?.notice?.html ?? res.data?.notice?.content ?? "",
        );
        foundAttachments = extractAttachmentLinksFromHtml(html, u.origin);
      }
    } else {
      // 3. 苏州或通用 HTML 公告页
      let fetchUrl = ann.url;
      if (ann.url.includes("jump.html")) {
        fetchUrl = await resolveSuzhouDetail(
          u.searchParams.get("infoguid") || "",
          u.searchParams.get("categorynum") || "",
        );
      }
      const html = await fetchHtml(fetchUrl);
      foundAttachments = extractAttachmentLinksFromHtml(html, fetchUrl);
    }
  } catch (e) {
    console.warn(
      `[attachments] 补采公告 ${ann.url} 附件列表失败: ${(e as Error).message}`,
    );
  }

  const { attachments, attachmentText } =
    await extractAttachmentsContent(foundAttachments);

  await db.announcement.update({
    where: { id: ann.id },
    data: {
      attachments: attachments as unknown as Prisma.InputJsonValue,
      attachmentText: attachmentText || "",
      ...(freshContent ? { content: freshContent } : {}),
    },
  });

  return {
    id: ann.id,
    attachmentCount: attachments.length,
    extractedChars: attachmentText.length,
    attachments,
  };
}

/**
 * 批量对尚未解析附件的历史公告进行后台补采（支持优先补采命中指定关键词的公告）
 */
export async function backfillAttachmentsBatch(
  batchSize = 60,
  priorityKeywords?: string[],
): Promise<{ processed: number; withAttachments: number; withText: number }> {
  const safeBatch = Math.min(200, Math.max(1, batchSize));
  const ids: string[] = [];
  const seen = new Set<string>();

  if (priorityKeywords && priorityKeywords.length > 0) {
    const kwWhere: Prisma.AnnouncementWhereInput = {
      attachmentText: null,
      OR: priorityKeywords.flatMap((kw) => [
        { title: { contains: kw } },
        { content: { contains: kw } },
      ]),
    };
    const priorityRows = await db.announcement.findMany({
      where: kwWhere,
      orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
      take: safeBatch,
      select: { id: true },
    });
    for (const r of priorityRows) {
      if (!seen.has(r.id)) {
        seen.add(r.id);
        ids.push(r.id);
      }
    }
  }

  if (ids.length < safeBatch) {
    const rest = await db.announcement.findMany({
      where: {
        attachmentText: null,
        ...(ids.length > 0 ? { id: { notIn: ids } } : {}),
      },
      orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
      take: (safeBatch - ids.length) * 2,
      select: { id: true, url: true },
    });
    // 优先处理政府官方源（有真实 PDF/Office 附件），商业站排后（且执行时自动跳过）
    rest.sort((a, b) => {
      const ag = isGovOfficialUrl(a.url) ? 0 : 1;
      const bg = isGovOfficialUrl(b.url) ? 0 : 1;
      return ag - bg;
    });
    for (const r of rest) {
      if (ids.length >= safeBatch) break;
      if (!seen.has(r.id)) {
        seen.add(r.id);
        ids.push(r.id);
      }
    }
  }

  let processed = 0;
  let withAttachments = 0;
  let withText = 0;

  for (const id of ids) {
    try {
      const r = await backfillSingleAnnouncementAttachments(id);
      processed++;
      if (r.attachmentCount > 0) withAttachments++;
      if (r.extractedChars > 0) withText++;
    } catch {
      // 标记空字符串避免死循环重复尝试
      await db.announcement
        .update({
          where: { id },
          data: {
            attachments: [] as unknown as Prisma.InputJsonValue,
            attachmentText: "",
          },
        })
        .catch(() => {});
    }
  }

  return { processed, withAttachments, withText };
}
