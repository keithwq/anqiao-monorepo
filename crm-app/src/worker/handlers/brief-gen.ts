import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  extractAttachmentsContent,
  type AttachmentMeta,
} from "@/lib/attachments";
import { generateTenderBrief } from "@/lib/ai/briefing";
import { evaluateTenderMatch } from "@/lib/keywords";
import { parseAmountWan } from "@/lib/normalize";
import { linkAndAlertCustomers, loadKeywordConfig } from "./ingest";

/**
 * 后台附件下载与文本提取处理器（解析后自动重算关键词星级）
 */
export async function handleAttachParse(payload: Record<string, unknown>) {
  const tenderId = String(payload.tenderId || "");
  if (!tenderId) throw new Error("缺少 tenderId");

  const tender = await db.tenderNotice.findUnique({ where: { id: tenderId } });
  if (!tender) return { skipped: true };

  const attachments = Array.isArray(tender.attachments)
    ? (tender.attachments as unknown as AttachmentMeta[])
    : [];
  if (attachments.length === 0) {
    await db.tenderNotice.update({
      where: { id: tender.id },
      data: { attachStatus: "NONE" },
    });
    return { parsed: 0 };
  }

  const res = await extractAttachmentsContent(attachments);
  const keywordConfig = await loadKeywordConfig();
  const evalRes = evaluateTenderMatch(
    {
      title: tender.title,
      content: tender.content,
      attachmentText: res.attachmentText,
      region: tender.region,
      amountWan: tender.amountWan,
    },
    keywordConfig,
  );

  await db.tenderNotice.update({
    where: { id: tender.id },
    data: {
      attachments: res.attachments as unknown as Prisma.InputJsonValue,
      attachmentText: res.attachmentText || null,
      attachStatus: res.attachmentText ? "DONE" : "FAILED",
      matchedKeywords: evalRes.matchedKeywords,
      matchScore: evalRes.score,
      matchStars: evalRes.stars,
      isNoise: evalRes.isNoise,
      hasContact:
        tender.hasContact ||
        /1[3-9]\d{9}|0\d{2,3}-?\d{7,8}/.test(res.attachmentText),
    },
  });

  return { tenderId: tender.id, chars: res.attachmentText.length };
}

/**
 * 单条标讯「AI 简报卡」蒸馏处理器，并同步回填提取到的甲方/乙方/金额/联系人
 */
export async function handleBriefGen(payload: Record<string, unknown>) {
  const tenderId = String(payload.tenderId || "");
  if (!tenderId) throw new Error("缺少 tenderId");

  const tender = await db.tenderNotice.findUnique({ where: { id: tenderId } });
  if (!tender) return { skipped: true };

  const brief = await generateTenderBrief({
    title: tender.title,
    noticeType: tender.noticeType,
    purchaser: tender.purchaser,
    winner: tender.winner,
    amount: tender.amount,
    region: tender.region,
    matchedKeywords: Array.isArray(tender.matchedKeywords)
      ? (tender.matchedKeywords as string[])
      : [],
    matchStars: tender.matchStars,
    content: tender.content,
    attachmentText: tender.attachmentText,
  });

  const nextPurchaser = tender.purchaser || brief.extractedPurchaser;
  const nextWinner = tender.winner || brief.extractedWinner;
  const nextAmount = tender.amount || brief.extractedAmount;
  const nextAmountWan = tender.amountWan ?? parseAmountWan(nextAmount);

  await db.tenderNotice.update({
    where: { id: tender.id },
    data: {
      purchaser: nextPurchaser ? nextPurchaser.slice(0, 250) : null,
      winner: nextWinner ? nextWinner.slice(0, 250) : null,
      amount: nextAmount ? nextAmount.slice(0, 115) : null,
      amountWan: nextAmountWan,
      hasContact: tender.hasContact || brief.extractedContacts.length > 0,
      aiBrief: brief as unknown as Prisma.InputJsonValue,
      aiBriefStatus: "DONE",
    },
  });

  // 沉淀提取出的联系人到 aq_contacts
  for (const c of brief.extractedContacts) {
    const exists = await db.contact.findFirst({
      where: { tenderId: tender.id, value: c.phone },
    });
    if (!exists) {
      await db.contact.create({
        data: {
          tenderId: tender.id,
          type: /^1[3-9]\d{9}$/.test(c.phone) ? "MOBILE" : "PHONE",
          value: c.phone,
          name: c.name,
          roleLabel:
            c.role === "PURCHASER"
              ? "甲方联系人"
              : c.role === "WINNER"
                ? "中标方联系人"
                : "公告联系人",
          source: "AUTO",
        },
      });
    }
  }

  // 若 AI 新补全了甲方/乙方，再触发一次客户关联
  if (
    (!tender.purchaser && nextPurchaser) ||
    (!tender.winner && nextWinner)
  ) {
    await linkAndAlertCustomers(tender.id, {
      purchaser: nextPurchaser,
      winner: nextWinner,
      region: tender.region,
      isNoise: tender.isNoise,
      matchStars: tender.matchStars,
    });
  }

  return { tenderId: tender.id, generatedBy: brief.generatedBy };
}
