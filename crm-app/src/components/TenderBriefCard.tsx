"use client";

import React from "react";
import { formatDateShort, noticeTypeLabel } from "@/lib/api-client";
import type { TenderListItem } from "@/lib/types";

interface Props {
  tender: TenderListItem;
  onOpenDetail: (id: string) => void;
  onQuickStatus?: (id: string, status: "STARRED" | "IGNORED") => void;
  onClaimCustomer?: (
    name: string,
    role: "BUYER" | "INTEGRATOR",
    tenderId: string,
  ) => void;
  relationBadge?: string;
}

export function TenderBriefCard({
  tender,
  onOpenDetail,
  onQuickStatus,
  onClaimCustomer,
  relationBadge,
}: Props) {
  const brief = tender.aiBrief;
  const worth = brief?.worthOpening ?? (tender.matchStars >= 4 ? "必看" : "建议看");
  const starsStr = "★".repeat(Math.max(1, Math.min(5, tender.matchStars)));

  const worthStyle =
    worth === "必看"
      ? "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]"
      : worth === "建议看"
        ? "bg-[#E9F5F4] text-[#065A56] border-[#CBE5E2]"
        : "bg-[#F3F5F4] text-[#5A6D68] border-[#E3E8E6]";

  return (
    <article className="rounded-2xl border border-[#E3E8E6] bg-white p-4 sm:p-5 transition-shadow hover:shadow-sm">
      {/* 顶部标签行：5 秒扫读区 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold ${worthStyle}`}
          >
            <span>{starsStr}</span>
            <span>{worth}</span>
          </span>
          <span className="rounded-md bg-[#F2F5F4] px-2 py-0.5 font-medium text-[#3B4E49]">
            {noticeTypeLabel(tender.noticeType)}
          </span>
          {relationBadge ? (
            <span className="rounded-md bg-[#FDF6F0] px-2 py-0.5 font-medium text-[#9A5B25]">
              {relationBadge}
            </span>
          ) : null}
          {tender.region ? (
            <span className="text-[#5A6D68]">{tender.region}</span>
          ) : null}
          <span className="text-[#80928D]">
            {formatDateShort(tender.publishDate)}
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {tender.amount ? (
            <span className="rounded-md bg-[#FFF8EB] px-2.5 py-0.5 font-semibold text-[#B45309]">
              {tender.amount}
            </span>
          ) : null}
          {tender.hasContact ? (
            <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 font-medium text-[#047857]">
              含联系方式
            </span>
          ) : null}
          {tender.salesStatus === "STARRED" ? (
            <span className="rounded-md bg-[#FEF3C7] px-2 py-0.5 font-medium text-[#92400E]">
              已标重点
            </span>
          ) : tender.salesStatus === "FOLLOWING" ? (
            <span className="rounded-md bg-[#E9F5F4] px-2 py-0.5 font-medium text-[#065A56]">
              跟进中
            </span>
          ) : null}
        </div>
      </div>

      {/* 一句话简报结论 + 原公告标题 */}
      <div className="mt-3">
        <p className="text-[15px] font-semibold leading-snug text-[#152320]">
          {brief?.oneLineConclusion || tender.title}
        </p>
        <button
          type="button"
          onClick={() => onOpenDetail(tender.id)}
          className="mt-1 text-left text-xs text-[#5A6D68] hover:text-[#0B7A75] hover:underline"
        >
          原公告：{tender.title}
        </button>
      </div>

      {/* 双视角信息条：甲方 vs 乙方 */}
      <div className="mt-3.5 grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl bg-[#F7FAF9] px-3.5 py-2.5 border border-[#E8F0EE]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#065A56]">
              甲方（采购方）：{tender.purchaser || "未披露"}
            </span>
            {tender.purchaser && onClaimCustomer ? (
              <button
                type="button"
                onClick={() =>
                  onClaimCustomer(tender.purchaser!, "BUYER", tender.id)
                }
                className="shrink-0 text-[11px] font-medium text-[#0B7A75] hover:underline"
              >
                +入库反查
              </button>
            ) : null}
          </div>
          {brief?.buyerAngle ? (
            <p className="mt-1 text-[#485C57] leading-relaxed">
              {brief.buyerAngle}
            </p>
          ) : null}
        </div>

        <div className="rounded-xl bg-[#FDF9F5] px-3.5 py-2.5 border border-[#F3E6D8]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#8F5321]">
              乙方（中标/集成商）：{tender.winner || "待开标/暂无"}
            </span>
            {tender.winner && onClaimCustomer ? (
              <button
                type="button"
                onClick={() =>
                  onClaimCustomer(tender.winner!, "INTEGRATOR", tender.id)
                }
                className="shrink-0 text-[11px] font-medium text-[#9A5B25] hover:underline"
              >
                +入库反查
              </button>
            ) : null}
          </div>
          {brief?.integratorAngle ? (
            <p className="mt-1 text-[#664A32] leading-relaxed">
              {brief.integratorAngle}
            </p>
          ) : null}
        </div>
      </div>

      {/* 底部匹配产品标签 & 决策动作 */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0F3F2]">
        <div className="flex flex-wrap items-center gap-1.5">
          {(brief?.matchedProducts ?? []).map((p, idx) => (
            <span
              key={`prod-${idx}`}
              className="rounded-full bg-[#E9F5F4] px-2.5 py-0.5 text-[11px] font-medium text-[#065A56]"
            >
              {p}
            </span>
          ))}
          {(tender.matchedKeywords ?? []).slice(0, 4).map((kw, idx) => (
            <span
              key={`kw-${idx}`}
              className="rounded-full bg-[#F3F5F4] px-2 py-0.5 text-[11px] text-[#5A6D68]"
            >
              #{kw}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {onQuickStatus ? (
            <>
              <button
                type="button"
                onClick={() => onQuickStatus(tender.id, "STARRED")}
                className="rounded-lg border border-[#DCE3E0] px-2.5 py-1.5 text-xs text-[#425550] hover:border-[#C8956C] hover:text-[#9A5B25]"
              >
                标重点
              </button>
              <button
                type="button"
                onClick={() => onQuickStatus(tender.id, "IGNORED")}
                className="rounded-lg px-2 py-1.5 text-xs text-[#7D8F8A] hover:bg-[#F3F5F4] hover:text-[#425550]"
              >
                忽略
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => onOpenDetail(tender.id)}
            className="rounded-lg bg-[#0B7A75] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#065A56]"
          >
            打开原文与附件
          </button>
        </div>
      </div>
    </article>
  );
}
