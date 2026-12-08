"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch, formatDateShort, noticeTypeLabel } from "@/lib/api-client";
import type { TenderDetail } from "@/lib/types";

interface Props {
  tenderId: string | null;
  onClose: () => void;
  onUpdated?: () => void;
}

function cleanNoticeDisplay(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/[a-zA-Z0-9_.#,\s>-]+\{[^}]{0,600}\}/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function TenderDrawer({ tenderId, onClose, onUpdated }: Props) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [detail, setDetail] = useState<TenderDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"content" | "attachments" | "notes">("content");
  const [notesDraft, setNotesDraft] = useState("");
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (tenderId) {
      if (!dlg.open) dlg.showModal();
      setLoading(true);
      setActionMsg(null);
      setTab("content");
      apiFetch<{ tender: TenderDetail }>(`/api/tenders/${tenderId}`)
        .then((res) => {
          setDetail(res.tender);
          setNotesDraft(res.tender.salesNotes || "");
        })
        .catch((e) => setActionMsg(`加载失败：${(e as Error).message}`))
        .finally(() => setLoading(false));
    } else if (dlg.open) {
      dlg.close();
      setDetail(null);
    }
  }, [tenderId]);

  async function updateSalesStatus(salesStatus: string) {
    if (!detail) return;
    setSaving(true);
    try {
      await apiFetch(`/api/tenders/${detail.id}`, {
        method: "PATCH",
        body: JSON.stringify({ salesStatus }),
      });
      setDetail({ ...detail, salesStatus });
      setActionMsg("已更新标讯状态");
      onUpdated?.();
    } catch (e) {
      setActionMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function saveNotes() {
    if (!detail) return;
    setSaving(true);
    try {
      await apiFetch(`/api/tenders/${detail.id}`, {
        method: "PATCH",
        body: JSON.stringify({ salesNotes: notesDraft }),
      });
      setDetail({ ...detail, salesNotes: notesDraft });
      setActionMsg("备注已保存");
      onUpdated?.();
    } catch (e) {
      setActionMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function claimAsCustomer(name: string, role: "BUYER" | "INTEGRATOR") {
    if (!detail) return;
    setSaving(true);
    try {
      const res = await apiFetch<{
        customer: { id: string; name: string };
        instantLocalHits: number;
      }>("/api/customers", {
        method: "POST",
        body: JSON.stringify({
          name,
          role,
          stage: "POTENTIAL",
          region: detail.region || undefined,
          watchEnabled: true,
          fromTenderId: detail.id,
        }),
      });
      setActionMsg(
        `已转入客户库「${res.customer.name}」，秒查命中 ${res.instantLocalHits} 条历史标讯，后台已启动深挖。`,
      );
      onUpdated?.();
    } catch (e) {
      setActionMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function triggerAiRefresh() {
    if (!detail) return;
    setSaving(true);
    try {
      await apiFetch(`/api/tenders/${detail.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "regenerate_brief" }),
      });
      setActionMsg("已入队重新生成 AI 简报，后台 Worker 将在数秒内完成。");
    } catch (e) {
      setActionMsg((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="aq-drawer"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="flex h-full flex-col">
        {/* 顶栏 */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E3E8E6] bg-[#FAFBFB] px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6D68]">
              {detail ? (
                <>
                  <span className="rounded bg-[#E9F5F4] px-2 py-0.5 font-medium text-[#065A56]">
                    {noticeTypeLabel(detail.noticeType)}
                  </span>
                  <span>{detail.region || "区域未标"}</span>
                  <span>·</span>
                  <span>{formatDateShort(detail.publishDate)}</span>
                  {detail.amount ? (
                    <>
                      <span>·</span>
                      <span className="font-semibold text-[#B45309]">
                        {detail.amount}
                      </span>
                    </>
                  ) : null}
                </>
              ) : null}
            </div>
            <h2 className="mt-1.5 text-base font-semibold leading-snug text-[#182523]">
              {detail?.title || "正在加载公告原文..."}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭抽屉"
            className="shrink-0 rounded-lg border border-[#DCE3E0] px-2.5 py-1 text-xs font-medium text-[#425550] hover:bg-[#EEF2F0]"
          >
            关闭 ESC
          </button>
        </div>

        {/* 主体 */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {loading ? (
            <div className="py-16 text-center text-sm text-[#5A6D68]">
              正在加载清洗正文与附件摘录...
            </div>
          ) : detail ? (
            <>
              {actionMsg ? (
                <div className="rounded-lg border border-[#BFE3DF] bg-[#E9F5F4] px-3.5 py-2.5 text-xs text-[#065A56]">
                  {actionMsg}
                </div>
              ) : null}

              {/* 顶部简报决策摘要 */}
              {detail.aiBrief ? (
                <section className="rounded-xl border border-[#D4E7E5] bg-[#F4FAF9] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#065A56]">
                      AI 标讯简报 · {detail.aiBrief.worthOpening}
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={triggerAiRefresh}
                      className="text-xs text-[#0B7A75] hover:underline"
                    >
                      刷新 AI 简报
                    </button>
                  </div>
                  <p className="text-sm font-medium text-[#182523]">
                    {detail.aiBrief.oneLineConclusion}
                  </p>
                  {detail.aiBrief.buyerAngle ? (
                    <p className="text-xs text-[#384B47]">
                      <strong className="text-[#065A56]">甲方切入：</strong>
                      {detail.aiBrief.buyerAngle}
                    </p>
                  ) : null}
                  {detail.aiBrief.integratorAngle ? (
                    <p className="text-xs text-[#384B47]">
                      <strong className="text-[#9A5B25]">乙方合作：</strong>
                      {detail.aiBrief.integratorAngle}
                    </p>
                  ) : null}
                  {detail.aiBrief.keyHighlights.length > 0 ? (
                    <ul className="list-disc pl-4 text-xs text-[#4B5E59] space-y-1">
                      {detail.aiBrief.keyHighlights.map((h, idx) => (
                        <li key={idx}>{h}</li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ) : null}

              {/* 甲方 / 乙方快捷转客户区 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E3E8E6] bg-white p-3.5">
                  <div className="text-[11px] font-medium text-[#5A6D68]">
                    采购方 · 甲方
                  </div>
                  <div className="mt-1 text-sm font-medium text-[#182523] break-words">
                    {detail.purchaser || "正文未明确披露"}
                  </div>
                  {detail.purchaser ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => claimAsCustomer(detail.purchaser!, "BUYER")}
                      className="mt-2 rounded-md bg-[#E9F5F4] px-2.5 py-1 text-xs font-medium text-[#065A56] hover:bg-[#D5ECE9]"
                    >
                      + 转入甲方客户并反查
                    </button>
                  ) : null}
                </div>

                <div className="rounded-xl border border-[#E3E8E6] bg-white p-3.5">
                  <div className="text-[11px] font-medium text-[#5A6D68]">
                    中标方 · 潜在乙方集成商
                  </div>
                  <div className="mt-1 text-sm font-medium text-[#182523] break-words">
                    {detail.winner || "待开标 / 暂无中标方"}
                  </div>
                  {detail.winner ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => claimAsCustomer(detail.winner!, "INTEGRATOR")}
                      className="mt-2 rounded-md bg-[#FDF6F0] px-2.5 py-1 text-xs font-medium text-[#9A5B25] hover:bg-[#F8E7D6]"
                    >
                      + 转入乙方客户并反查
                    </button>
                  ) : null}
                </div>
              </div>

              {/* 已关联客户入口 */}
              {detail.customerLinks.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#5A6D68]">已关联客户画像：</span>
                  {detail.customerLinks.map((link) => (
                    <Link
                      key={link.id}
                      href={`/customers/${link.customer.id}`}
                      onClick={onClose}
                      className="rounded-full border border-[#CBE2DF] bg-white px-2.5 py-1 font-medium text-[#065A56] hover:bg-[#E9F5F4]"
                    >
                      {link.customer.name} →
                    </Link>
                  ))}
                </div>
              ) : null}

              {/* Tab 切换 */}
              <div className="flex items-center justify-between border-b border-[#E3E8E6]">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setTab("content")}
                    className={`border-b-2 px-3.5 py-2 text-xs font-medium ${
                      tab === "content"
                        ? "border-[#0B7A75] text-[#065A56]"
                        : "border-transparent text-[#5A6D68]"
                    }`}
                  >
                    清洗原文
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("attachments")}
                    className={`border-b-2 px-3.5 py-2 text-xs font-medium ${
                      tab === "attachments"
                        ? "border-[#0B7A75] text-[#065A56]"
                        : "border-transparent text-[#5A6D68]"
                    }`}
                  >
                    附件与摘录 ({detail.attachments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("notes")}
                    className={`border-b-2 px-3.5 py-2 text-xs font-medium ${
                      tab === "notes"
                        ? "border-[#0B7A75] text-[#065A56]"
                        : "border-transparent text-[#5A6D68]"
                    }`}
                  >
                    联系人与备注 ({detail.contacts.length})
                  </button>
                </div>

                <a
                  href={detail.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-[#0B7A75] hover:underline"
                >
                  跳转官方原页面 ↗
                </a>
              </div>

              {tab === "content" ? (
                <div className="rounded-xl border border-[#E3E8E6] bg-[#FAFBFB] p-4 text-sm leading-relaxed text-[#243430] whitespace-pre-wrap break-words max-h-[46vh] overflow-y-auto">
                  {cleanNoticeDisplay(detail.content) ||
                    "当前仅保存了公告索引摘要，可点击右上角「跳转官方原页面」查看原始网页。"}
                </div>
              ) : null}

              {tab === "attachments" ? (
                <div className="space-y-3">
                  {detail.attachments.length > 0 ? (
                    <div className="space-y-1.5">
                      {detail.attachments.map((att, idx) => (
                        <a
                          key={idx}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between rounded-lg border border-[#E3E8E6] bg-white px-3 py-2 text-xs hover:border-[#0B7A75]"
                        >
                          <span className="truncate font-medium text-[#182523]">
                            {att.name}
                          </span>
                          <span className="shrink-0 text-[#0B7A75]">
                            {att.extracted ? "已提取正文 · 下载 ↗" : "下载附件 ↗"}
                          </span>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#5A6D68]">该公告未检测到可下载附件。</p>
                  )}

                  {detail.attachmentText ? (
                    <div className="rounded-xl border border-[#E3E8E6] bg-[#FAFBFB] p-4 text-xs leading-relaxed text-[#243430] whitespace-pre-wrap break-words max-h-[38vh] overflow-y-auto">
                      {detail.attachmentText}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {tab === "notes" ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#425550]">
                      已提取联系方式
                    </div>
                    {detail.contacts.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {detail.contacts.map((c) => (
                          <div
                            key={c.id}
                            className="rounded-lg border border-[#E3E8E6] bg-white px-3 py-2 text-xs"
                          >
                            <div className="font-semibold text-[#182523]">
                              {c.value}
                            </div>
                            <div className="text-[#5A6D68]">
                              {c.name || "未具名"} · {c.roleLabel || c.type}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#5A6D68]">
                        暂未自动提取到明确电话，可在原文或附件中核对。
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="tender-sales-notes"
                      className="block text-xs font-medium text-[#425550]"
                    >
                      团队共享备注
                    </label>
                    <textarea
                      id="tender-sales-notes"
                      rows={4}
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="记录判断依据、已联系谁、后续切入计划..."
                      className="w-full rounded-lg border border-[#D4DCDA] bg-white p-3 text-sm text-[#182523] focus:border-[#0B7A75] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={saveNotes}
                      className="rounded-lg bg-[#0B7A75] px-4 py-2 text-xs font-medium text-white hover:bg-[#065A56] disabled:opacity-50"
                    >
                      保存备注
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        {/* 底部极简状态操作条 */}
        {detail ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E8E6] bg-[#FAFBFB] px-6 py-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["STARRED", "标记重点"],
                  ["FOLLOWING", "跟进中"],
                  ["NEW", "重置待看"],
                  ["IGNORED", "忽略此条"],
                ] as const
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  disabled={saving}
                  onClick={() => updateSalesStatus(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    detail.salesStatus === st
                      ? "bg-[#0B7A75] text-white"
                      : "border border-[#D6DFDC] bg-white text-[#425550] hover:bg-[#F0F4F3]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-[#7A8C87]">
              状态全团队共享 · Phase 2/3 支持私海认领
            </span>
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
