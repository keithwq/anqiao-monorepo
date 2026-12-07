import { NextRequest, NextResponse } from "next/server";
import pLimit from "p-limit";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import { parseKeywordList } from "@/lib/shangji/search-presets";
import {
  backfillAttachmentsBatch,
  extractAttachmentLinksFromHtml,
  extractAttachmentsContent,
  type AttachmentMeta,
} from "@/lib/shangji/attachments";
import { fetchZcyProcurement, fetchZcyDetail } from "@/lib/shangji/crawler/zcygov";
import {
  fetchChongqingProcurement,
  fetchChongqingDetail,
} from "@/lib/shangji/crawler/chongqing";
import {
  fetchSuzhouProcurement,
  resolveSuzhouDetail,
} from "@/lib/shangji/crawler/suzhou";
import { fetchHtml } from "@/lib/shangji/crawler/fetcher";
import { extractAnnouncement } from "@/lib/shangji/ai";
import { normalizeUnitName } from "@/lib/shangji/normalize";
import type { ParsedItem } from "@/lib/shangji/crawler/parser";

/**
 * 按用户输入/点选的关键词，实时穿透各大零验证码官方政府采购源（浙江/上海/安徽/广西/重庆/苏州）
 * 抓取最新招标/中标/合同公告，并同步下载解析 PDF/DOCX/DOC/XLSX/ZIP 附件全文入库，
 * 同时在后台为库内尚未解析附件的同类历史公告触发定向补采。
 */
export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    keywords?: string[] | string;
  };
  const keywords = Array.isArray(body.keywords)
    ? body.keywords.map((s) => String(s).trim()).filter(Boolean).slice(0, 6)
    : parseKeywordList(typeof body.keywords === "string" ? body.keywords : "").slice(0, 6);

  if (keywords.length === 0) {
    return NextResponse.json(
      { error: "请先点选或输入至少 1 个检索关键词" },
      { status: 400 },
    );
  }

  const kwCsv = keywords.join(",");

  // 1) 并发实时查询主要官方政务直连接口（招标 + 中标 + 合同）
  const tasks: Promise<ParsedItem[]>[] = [
    fetchZcyProcurement("https://zfcg.czt.zj.gov.cn", "110-606633", kwCsv, 8),
    fetchZcyProcurement("https://zfcg.czt.zj.gov.cn", "110-188043", kwCsv, 8),
    fetchZcyProcurement("https://zfcg.czt.zj.gov.cn", "110-220627", kwCsv, 6),
    fetchZcyProcurement("https://www.zfcg.sh.gov.cn", "ZcyAnnouncement3001", kwCsv, 8),
    fetchZcyProcurement("https://www.zfcg.sh.gov.cn", "ZcyAnnouncement3004", kwCsv, 8),
    fetchZcyProcurement("https://www.zfcg.sh.gov.cn", "ZcyAnnouncement3010", kwCsv, 6),
    fetchZcyProcurement("https://www.ccgp-anhui.gov.cn", "ZcyAnnouncement3001", kwCsv, 6),
    fetchZcyProcurement("https://www.ccgp-anhui.gov.cn", "ZcyAnnouncement3010", kwCsv, 6),
    fetchZcyProcurement("https://zfcg.gxzf.gov.cn", "ZcyAnnouncement3001", kwCsv, 5),
    fetchZcyProcurement("https://zfcg.gxzf.gov.cn", "ZcyAnnouncement3004", kwCsv, 5),
    fetchChongqingProcurement("all", kwCsv, 8),
    fetchSuzhouProcurement("003004", 8, kwCsv),
    fetchSuzhouProcurement("003004006", 8, kwCsv),
  ];

  const settled = await Promise.allSettled(tasks);
  const merged = new Map<string, ParsedItem>();
  for (const r of settled) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      if (item.url && !merged.has(item.url)) merged.set(item.url, item);
    }
  }

  const candidates = Array.from(merged.values());
  const existing = candidates.length
    ? await db.announcement.findMany({
        where: { url: { in: candidates.map((c) => c.url) } },
        select: { url: true, attachmentText: true },
      })
    : [];
  const existDone = new Set(
    existing.filter((e) => e.attachmentText !== null).map((e) => e.url),
  );

  // 优先处理未入库或未解析附件的新公告（本轮同步最多抓 12 条，兼顾速度与附件解析深度）
  const toProcess = candidates
    .filter((c) => !existDone.has(c.url))
    .slice(0, 12);

  let savedCount = 0;
  let withAttachmentTextCount = 0;
  const limit = pLimit(4);

  await Promise.all(
    toProcess.map((item) =>
      limit(async () => {
        try {
          let text = "";
          let rawAttachments: AttachmentMeta[] = [];

          if (item.detailApiUrl) {
            const detail = item.detailApiUrl.includes("ccgp-chongqing.gov.cn")
              ? await fetchChongqingDetail(item.detailApiUrl)
              : await fetchZcyDetail(item.detailApiUrl);
            text = detail.text;
            rawAttachments = detail.attachments;
          } else {
            let fetchUrl = item.url;
            if (item.url.includes("jump.html")) {
              const q = new URL(item.url).searchParams;
              fetchUrl = await resolveSuzhouDetail(
                q.get("infoguid") || "",
                q.get("categorynum") || "",
              );
            }
            const html = await fetchHtml(fetchUrl);
            rawAttachments = extractAttachmentLinksFromHtml(html, fetchUrl);
            text = html
              .replace(/<style[\s\S]*?<\/style>/gi, " ")
              .replace(/<script[\s\S]*?<\/script>/gi, " ")
              .replace(/<[^>]+>/g, " ")
              .replace(/&nbsp;/g, " ")
              .replace(/\s+/g, " ")
              .trim();
          }

          const { attachments, attachmentText } =
            await extractAttachmentsContent(rawAttachments);
          if (attachmentText.length > 0) withAttachmentTextCount++;

          const extracted = await extractAnnouncement(
            text || attachmentText || item.title,
          );
          const rawPurchaser = extracted.purchaser || item.purchaser || null;
          const purchaser = rawPurchaser
            ? normalizeUnitName(rawPurchaser).slice(0, 185)
            : null;
          const winner = extracted.winner
            ? normalizeUnitName(extracted.winner).slice(0, 185)
            : null;
          const rawAmount = extracted.amount ?? item.amount ?? null;
          const amount =
            rawAmount !== null && rawAmount !== undefined
              ? String(rawAmount).trim().slice(0, 120) || null
              : null;
          const region =
            String(extracted.region || item.region || "")
              .trim()
              .slice(0, 80) || null;
          const title = String(item.title || "").trim().slice(0, 190);
          if (!title) return;

          let publishDate: Date | null = null;
          const dateStr = extracted.publishDate || item.date;
          if (dateStr) {
            const parsed = new Date(dateStr);
            if (!Number.isNaN(parsed.getTime())) publishDate = parsed;
          }

          await db.announcement.upsert({
            where: { url: item.url },
            create: {
              title,
              url: item.url,
              sourceId: "live-keyword-search",
              region,
              publishDate,
              content: text.slice(0, 10000),
              attachments: attachments as unknown as Prisma.InputJsonValue,
              attachmentText: attachmentText || "",
              purchaser,
              winner,
              amount,
              keywords: JSON.stringify(keywords),
            },
            update: {
              ...(text ? { content: text.slice(0, 10000) } : {}),
              attachments: attachments as unknown as Prisma.InputJsonValue,
              attachmentText: attachmentText || "",
              ...(purchaser ? { purchaser } : {}),
              ...(winner ? { winner } : {}),
              ...(amount ? { amount } : {}),
            },
          });
          savedCount++;
        } catch {
          // 跳过单条抓取失败
        }
      }),
    ),
  );

  // 2) 同时在后台为库内命中这些关键词但尚未解析附件的历史公告触发定向补采
  void backfillAttachmentsBatch(40, keywords).catch(() => {});

  return NextResponse.json({
    ok: true,
    keywords,
    fetchedCount: candidates.length,
    savedCount,
    withAttachmentTextCount,
    message: `已实时穿透多省官方政务源检索「${keywords.join(" / ")}」：发现 ${candidates.length} 条，新入库/补全 ${savedCount} 条（其中成功提取附件全文 ${withAttachmentTextCount} 条），并已同步触发历史相关公告附件后台补采！`,
  });
}
