import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/shangji/db";
import { getSessionUser } from "@/lib/shangji/auth";
import {
  backfillAttachmentsBatch,
  backfillSingleAnnouncementAttachments,
} from "@/lib/shangji/attachments";
import { parseKeywordList } from "@/lib/shangji/search-presets";

let backfillRunning = false;
let lastSummary: {
  finishedAt: string;
  processed: number;
  withAttachments: number;
  withText: number;
} | null = null;

async function isAuthorized(req: NextRequest): Promise<boolean> {
  const cronSecret = req.headers.get("x-cron-secret");
  if (
    cronSecret &&
    process.env.AUTH_SECRET &&
    cronSecret === process.env.AUTH_SECRET
  ) {
    return true;
  }
  const user = await getSessionUser();
  return Boolean(user);
}

export async function GET(req: NextRequest) {
  if (!(await isAuthorized(req))) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const [total, parsed, pending, checkedEmpty] = await Promise.all([
    db.announcement.count(),
    db.announcement.count({
      where: {
        AND: [{ attachmentText: { not: null } }, { attachmentText: { not: "" } }],
      },
    }),
    db.announcement.count({ where: { attachmentText: null } }),
    db.announcement.count({ where: { attachmentText: "" } }),
  ]);

  return NextResponse.json({
    total,
    parsed,
    pending,
    checkedEmpty,
    backfillRunning,
    lastSummary,
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAuthorized(req))) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    action?: string;
    batchSize?: number;
    keywords?: string[] | string;
    sync?: boolean;
  };

  // 单条公告立即补采并解析附件
  if (body.id) {
    try {
      const result = await backfillSingleAnnouncementAttachments(body.id);
      return NextResponse.json({ ok: true, ...result });
    } catch (e) {
      return NextResponse.json(
        { error: (e as Error).message || "解析附件失败" },
        { status: 500 },
      );
    }
  }

  // 批量补采历史公告附件
  if (body.action === "backfill") {
    const batchSize = Math.min(200, Math.max(1, Number(body.batchSize) || 60));
    const priorityKeywords = Array.isArray(body.keywords)
      ? body.keywords.map((s) => String(s).trim()).filter(Boolean)
      : typeof body.keywords === "string"
        ? parseKeywordList(body.keywords)
        : undefined;

    if (backfillRunning) {
      return NextResponse.json({
        started: false,
        running: true,
        message: "后台正在补采历史公告附件，请稍候刷新查看进度",
      });
    }

    const pendingCount = await db.announcement.count({
      where: { attachmentText: null },
    });
    if (pendingCount === 0) {
      return NextResponse.json({
        started: false,
        running: false,
        pendingCount: 0,
        message: "全部历史公告均已完成附件检查",
      });
    }

    if (body.sync && batchSize <= 20) {
      backfillRunning = true;
      try {
        const res = await backfillAttachmentsBatch(batchSize, priorityKeywords);
        lastSummary = {
          finishedAt: new Date().toISOString(),
          ...res,
        };
        return NextResponse.json({
          started: true,
          sync: true,
          pendingCount,
          ...res,
        });
      } finally {
        backfillRunning = false;
      }
    }

    backfillRunning = true;
    void backfillAttachmentsBatch(batchSize, priorityKeywords)
      .then((res) => {
        lastSummary = {
          finishedAt: new Date().toISOString(),
          ...res,
        };
      })
      .finally(() => {
        backfillRunning = false;
      });

    return NextResponse.json({
      started: true,
      running: true,
      pendingCount,
      batchSize: Math.min(batchSize, pendingCount),
      message: `已启动后台补采（本批 ${Math.min(batchSize, pendingCount)} 条，待处理共 ${pendingCount} 条），解析完成后即可全文检索 PDF/Word/Excel 附件内容`,
    });
  }

  return NextResponse.json({ error: "缺少 id 或 action=backfill" }, { status: 400 });
}
