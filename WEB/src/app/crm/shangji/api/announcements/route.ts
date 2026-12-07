import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import { parseKeywordList } from "@/lib/shangji/search-presets";
import {
  buildOfficialSearchUrl,
  classifySourceUrl,
} from "@/lib/shangji/source-policy";
import type { AttachmentMeta } from "@/lib/shangji/attachments";

type SearchScope = "all" | "title" | "content" | "attachment";
type NoticeType = "all" | "bid" | "win";
type MatchMode = "or" | "and";

interface MatchSnippet {
  where: "正文" | "附件";
  keyword: string;
  text: string;
}

const WIN_WHERE: Prisma.AnnouncementWhereInput = {
  OR: [
    { AND: [{ winner: { not: null } }, { winner: { not: "" } }] },
    { title: { contains: "中标" } },
    { title: { contains: "成交" } },
    { title: { contains: "合同公告" } },
  ],
};

const GOV_WHERE: Prisma.AnnouncementWhereInput = {
  OR: [
    { url: { contains: ".gov.cn" } },
    { url: { contains: "zfcg." } },
    { url: { contains: "ccgp" } },
    { url: { contains: "ggzy" } },
  ],
};

function buildKeywordWhere(
  kw: string,
  scope: SearchScope,
): Prisma.AnnouncementWhereInput {
  if (scope === "title") {
    return {
      OR: [
        { title: { contains: kw } },
        { purchaser: { contains: kw } },
        { winner: { contains: kw } },
      ],
    };
  }
  if (scope === "content") {
    return { content: { contains: kw } };
  }
  if (scope === "attachment") {
    return { attachmentText: { contains: kw } };
  }
  return {
    OR: [
      { title: { contains: kw } },
      { content: { contains: kw } },
      { attachmentText: { contains: kw } },
      { purchaser: { contains: kw } },
      { winner: { contains: kw } },
    ],
  };
}

function makeSnippet(text: string, kw: string): string | null {
  const lower = text.toLowerCase();
  const idx = lower.indexOf(kw.toLowerCase());
  if (idx < 0) return null;
  const start = Math.max(0, idx - 42);
  const end = Math.min(text.length, idx + kw.length + 68);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return `${prefix}${text.slice(start, end).replace(/\s+/g, " ").trim()}${suffix}`;
}

function parseAttachmentsJson(raw: unknown): AttachmentMeta[] {
  if (!Array.isArray(raw)) return [];
  const out: AttachmentMeta[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const url = typeof obj.url === "string" ? obj.url : "";
    if (!url) continue;
    out.push({
      name: typeof obj.name === "string" ? obj.name : "附件",
      url,
      ext: typeof obj.ext === "string" ? obj.ext : "file",
      extracted: Boolean(obj.extracted),
    });
  }
  return out;
}

function isWinningRow(row: { title: string; winner: string | null }): boolean {
  if (row.winner && row.winner.trim().length > 0) return true;
  return (
    row.title.includes("中标") ||
    row.title.includes("成交") ||
    row.title.includes("合同公告")
  );
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const searchParams = req.nextUrl.searchParams;
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get("pageSize") ?? "30", 10) || 30),
  );

  const rawKeywords =
    searchParams.get("keywords") ?? searchParams.get("keyword") ?? "";
  const keywords = parseKeywordList(rawKeywords);

  const rawMatchMode = searchParams.get("matchMode");
  const matchMode: MatchMode = rawMatchMode === "and" ? "and" : "or";

  const rawScope = searchParams.get("scope");
  const scope: SearchScope =
    rawScope === "title" ||
    rawScope === "content" ||
    rawScope === "attachment"
      ? rawScope
      : "all";

  const rawNoticeType = searchParams.get("noticeType");
  const onlyWinner = searchParams.get("onlyWinner") === "true";
  const noticeType: NoticeType =
    rawNoticeType === "bid" || rawNoticeType === "win"
      ? rawNoticeType
      : onlyWinner
        ? "win"
        : "all";

  const purchaser = searchParams.get("purchaser")?.trim();
  const winner = searchParams.get("winner")?.trim();
  const region = searchParams.get("region")?.trim();
  const onlyGov = searchParams.get("onlyGov") === "true";

  const andConditions: Prisma.AnnouncementWhereInput[] = [];
  if (keywords.length > 0) {
    if (matchMode === "and") {
      for (const kw of keywords) {
        andConditions.push(buildKeywordWhere(kw, scope));
      }
    } else {
      andConditions.push({
        OR: keywords.map((kw) => buildKeywordWhere(kw, scope)),
      });
    }
  }
  if (purchaser) andConditions.push({ purchaser: { contains: purchaser } });
  if (winner) andConditions.push({ winner: { contains: winner } });
  if (region) andConditions.push({ region: { contains: region } });
  if (onlyGov) andConditions.push(GOV_WHERE);
  if (noticeType === "win") {
    andConditions.push(WIN_WHERE);
  } else if (noticeType === "bid") {
    andConditions.push({ NOT: WIN_WHERE });
  }

  const where: Prisma.AnnouncementWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const [
    allTotal,
    winnerTotal,
    govTotal,
    attachmentIndexedCount,
    attachmentPendingCount,
    total,
    rows,
  ] = await Promise.all([
    db.announcement.count(),
    db.announcement.count({ where: WIN_WHERE }),
    db.announcement.count({ where: GOV_WHERE }),
    db.announcement.count({
      where: {
        AND: [{ attachmentText: { not: null } }, { attachmentText: { not: "" } }],
      },
    }),
    db.announcement.count({ where: { attachmentText: null } }),
    db.announcement.count({ where }),
    db.announcement.findMany({
      where,
      orderBy: [{ publishDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        title: true,
        url: true,
        purchaser: true,
        winner: true,
        amount: true,
        publishDate: true,
        region: true,
        keywords: true,
        content: true,
        attachments: true,
        attachmentText: true,
      },
    }),
  ]);

  const items = rows.map((row) => {
    const attachments = parseAttachmentsJson(row.attachments);
    const hitSet = new Set<"标题" | "单位" | "正文" | "附件">();
    const matchedKeywords: string[] = [];
    const attachmentSnippets: MatchSnippet[] = [];
    const contentSnippets: MatchSnippet[] = [];

    if (keywords.length > 0) {
      const titleLower = row.title.toLowerCase();
      const unitLower = `${row.purchaser ?? ""} ${row.winner ?? ""}`.toLowerCase();
      const contentStr = row.content ?? "";
      const contentLower = contentStr.toLowerCase();
      const attStr = row.attachmentText ?? "";
      const attLower = attStr.toLowerCase();

      for (const kw of keywords) {
        const kwLower = kw.toLowerCase();
        let hit = false;
        if (titleLower.includes(kwLower)) {
          hitSet.add("标题");
          hit = true;
        }
        if (unitLower.includes(kwLower)) {
          hitSet.add("单位");
          hit = true;
        }
        if (contentLower.includes(kwLower)) {
          hitSet.add("正文");
          hit = true;
          if (contentSnippets.length < 2) {
            const snip = makeSnippet(contentStr, kw);
            if (snip) {
              contentSnippets.push({ where: "正文", keyword: kw, text: snip });
            }
          }
        }
        if (attLower.includes(kwLower)) {
          hitSet.add("附件");
          hit = true;
          if (attachmentSnippets.length < 2) {
            const snip = makeSnippet(attStr, kw);
            if (snip) {
              attachmentSnippets.push({ where: "附件", keyword: kw, text: snip });
            }
          }
        }
        if (hit) matchedKeywords.push(kw);
      }
    }

    const snippets = [...attachmentSnippets, ...contentSnippets].slice(0, 3);
    const attachmentStatus =
      row.attachmentText === null
        ? "pending"
        : row.attachmentText.length > 0
          ? "parsed"
          : "checked_empty";
    const sourceInfo = classifySourceUrl(row.url);

    return {
      id: row.id,
      title: row.title,
      url: row.url,
      sourceKind: sourceInfo.kind,
      sourceLabel: sourceInfo.label,
      officialSearchUrl: buildOfficialSearchUrl(row.title),
      purchaser: row.purchaser,
      winner: row.winner,
      amount: row.amount,
      publishDate: row.publishDate,
      region: row.region,
      keywords: row.keywords,
      isWinnerNotice: isWinningRow(row),
      hasContent: Boolean(row.content && row.content.length > 20),
      attachments,
      attachmentStatus,
      attachmentChars: row.attachmentText?.length ?? 0,
      matchedKeywords,
      hitIn: Array.from(hitSet),
      snippets,
    };
  });

  return NextResponse.json({
    allTotal,
    winnerTotal,
    govTotal,
    bidTotal: Math.max(0, allTotal - winnerTotal),
    attachmentIndexedCount,
    attachmentPendingCount,
    total,
    page,
    pageSize,
    keywords,
    matchMode,
    scope,
    noticeType,
    onlyGov,
    items,
  });
}
