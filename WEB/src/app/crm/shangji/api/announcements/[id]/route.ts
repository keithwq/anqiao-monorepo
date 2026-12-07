import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import {
  buildOfficialSearchUrl,
  classifySourceUrl,
} from "@/lib/shangji/source-policy";
import type { AttachmentMeta } from "@/lib/shangji/attachments";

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

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const { id } = await context.params;
  const row = await db.announcement.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      url: true,
      region: true,
      publishDate: true,
      amount: true,
      purchaser: true,
      winner: true,
      content: true,
      attachments: true,
      attachmentText: true,
    },
  });

  if (!row) {
    return NextResponse.json({ error: "公告不存在" }, { status: 404 });
  }

  const sourceInfo = classifySourceUrl(row.url);

  return NextResponse.json({
    ...row,
    attachments: parseAttachmentsJson(row.attachments),
    sourceKind: sourceInfo.kind,
    sourceLabel: sourceInfo.label,
    officialSearchUrl: buildOfficialSearchUrl(row.title),
  });
}
