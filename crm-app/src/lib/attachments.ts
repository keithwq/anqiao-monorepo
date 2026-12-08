import axios from "axios";
import * as cheerio from "cheerio";
import AdmZip from "adm-zip";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const MAX_BYTES = 12 * 1024 * 1024; // 12 MB
const MAX_PARSE_FILES = 4;
const MAX_PER_FILE_CHARS = 35000;
const MAX_TOTAL_CHARS = 90000;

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
  const domain = vo.domain ? vo.domain.replace(/\/+$/, "") : host.replace(/\/+$/, "");
  const list = Array.isArray(vo.attachments) ? vo.attachments : [];
  const out: AttachmentMeta[] = [];
  for (const item of list) {
    const rawUrl = item.url || (item.fileId ? `${domain}/${item.fileId}` : "");
    if (!rawUrl) continue;
    const fullUrl = rawUrl.startsWith("http")
      ? rawUrl
      : `${domain}/${rawUrl.replace(/^\/+/, "")}`;
    const name = (item.name || "附件").slice(0, 120);
    out.push({
      name,
      url: fullUrl,
      ext: guessExt(fullUrl, name) || "file",
    });
  }
  return out.slice(0, 10);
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
  type PdfFn = (b: Buffer) => Promise<{ text?: string }>;
  // @ts-expect-error pdf-parse internal module bypasses debug fixture read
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
      if (lower.endsWith(".pdf")) text = await parsePdfBuffer(data);
      else if (lower.endsWith(".docx")) text = parseDocxBuffer(data);
      else if (lower.endsWith(".xlsx")) text = parseXlsxBuffer(data);
      else if (lower.endsWith(".doc")) text = parseLegacyDocBuffer(data);
      else if (lower.endsWith(".txt") || lower.endsWith(".csv")) {
        text = data.toString("utf8").replace(/\s+/g, " ").trim();
      }
      if (text && text.length >= 15) {
        blocks.push(`【压缩包文件：${entry.name}】\n${text.slice(0, 18000)}`);
        count++;
      }
    } catch {
      // 跳过压缩包内无法解析的子项
    }
  }
  return blocks.join("\n\n").trim();
}

async function downloadAndParseOne(att: AttachmentMeta): Promise<string> {
  const parseable = new Set(["pdf", "docx", "doc", "xlsx", "txt", "csv", "zip"]);
  if (att.ext && !parseable.has(att.ext) && att.ext !== "file") return "";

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

  if (isPdf) return parsePdfBuffer(buf);
  if (att.ext === "docx" || (isZip && att.name.toLowerCase().endsWith(".docx"))) {
    return parseDocxBuffer(buf);
  }
  if (att.ext === "xlsx" || (isZip && att.name.toLowerCase().endsWith(".xlsx"))) {
    return parseXlsxBuffer(buf);
  }
  if (
    att.ext === "zip" ||
    (isZip &&
      (contentType.includes("zip") || att.name.toLowerCase().endsWith(".zip")))
  ) {
    return parseZipBuffer(buf);
  }
  if (att.ext === "doc" || isOle2) return parseLegacyDocBuffer(buf);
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
      console.warn(`[attachments] 解析失败 ${att.url}: ${(e as Error).message}`);
    }
  }

  return {
    attachments: updated,
    attachmentText: textBlocks.join("\n\n").slice(0, MAX_TOTAL_CHARS),
  };
}
