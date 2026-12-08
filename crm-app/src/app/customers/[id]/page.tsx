"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { TenderBriefCard } from "@/components/TenderBriefCard";
import { TenderDrawer } from "@/components/TenderDrawer";
import {
  apiFetch,
  formatDateShort,
  roleLabel,
  stageLabel,
} from "@/lib/api-client";
import type { CustomerDetail } from "@/lib/types";

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = params?.id;

  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [drawerTenderId, setDrawerTenderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // 快捷添加跟进备注与联系人
  const [noteInput, setNoteInput] = useState("");
  const [contactValue, setContactValue] = useState("");
  const [contactName, setContactName] = useState("");

  const loadCustomer = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ customer: CustomerDetail }>(
        `/api/customers/${customerId}`,
      );
      setCustomer(res.customer);
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    loadCustomer();
  }, [loadCustomer]);

  async function patchCustomer(body: Record<string, unknown>, msg: string) {
    if (!customer) return;
    setSaving(true);
    setToast(null);
    try {
      await apiFetch(`/api/customers/${customer.id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setToast(msg);
      await loadCustomer();
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRescan() {
    if (!customer) return;
    setSaving(true);
    setToast(null);
    try {
      await apiFetch(`/api/customers/${customer.id}/scan`, { method: "POST" });
      setToast("已向后台 Worker 投递高优先级反查任务，稍后刷新可查看最新画像与补全标讯。");
      await loadCustomer();
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddFollowup(e: React.FormEvent) {
    e.preventDefault();
    if (!noteInput.trim()) return;
    await patchCustomer(
      { newFollowup: { content: noteInput.trim(), channel: "NOTE" } },
      "已记录团队共享备注",
    );
    setNoteInput("");
  }

  async function handleAddContact(e: React.FormEvent) {
    e.preventDefault();
    if (!contactValue.trim()) return;
    const val = contactValue.trim();
    const type = /^1[3-9]\d{9}$/.test(val)
      ? "MOBILE"
      : val.includes("@")
        ? "EMAIL"
        : "PHONE";
    await patchCustomer(
      {
        newContact: {
          type,
          value: val,
          name: contactName.trim() || undefined,
          roleLabel: "手动录入",
        },
      },
      "已添加联系方式",
    );
    setContactValue("");
    setContactName("");
  }

  if (loading) {
    return (
      <AppShell>
        <div className="py-16 text-center text-sm text-[#5A6D68]">
          正在加载客户画像简报...
        </div>
      </AppShell>
    );
  }

  if (!customer) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-[#E3E8E6] bg-white p-10 text-center space-y-3">
          <p className="text-sm text-[#5A6D68]">未找到该客户记录。</p>
          <Link href="/customers" className="text-xs font-medium text-[#0B7A75] underline">
            返回客户中心
          </Link>
        </div>
      </AppShell>
    );
  }

  const brief = customer.aiBrief;
  const isCompetitor =
    customer.role === "COMPETITOR" || customer.stage === "COMPETITOR";
  const isExisting = !isCompetitor && customer.stage === "EXISTING";

  return (
    <AppShell>
      <div className="space-y-6">
        {/* 顶部面包屑 + 客户基础操控区 */}
        <div className="space-y-3">
          <Link
            href="/customers"
            className="inline-flex items-center text-xs text-[#5A6D68] hover:text-[#0B7A75]"
          >
            ← 返回客户中心
          </Link>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    isCompetitor
                      ? "bg-rose-100 text-rose-800"
                      : isExisting
                        ? "bg-[#FEF3C7] text-[#92400E]"
                        : "bg-[#E9F5F4] text-[#065A56]"
                  }`}
                >
                  {stageLabel(customer.stage)}
                </span>
                <span
                  className={`rounded-md px-2.5 py-0.5 font-medium ${
                    isCompetitor
                      ? "bg-rose-50 text-rose-700"
                      : "bg-[#FDF6F0] text-[#9A5B25]"
                  }`}
                >
                  {roleLabel(customer.role)}
                </span>
                {customer.region ? (
                  <span className="text-[#5A6D68]">{customer.region}</span>
                ) : null}
                <span className="text-[#80928D]">
                  · 关联标讯 {customer.tenderLinks.length} 条
                </span>
              </div>
              <h1 className="mt-2 text-xl sm:text-2xl font-bold text-[#182523]">
                {customer.name}
              </h1>
              {customer.lastScanMessage ? (
                <p className="mt-1 text-xs text-[#5A6D68]">
                  反查状态（{customer.scanStatus}）：{customer.lastScanMessage}
                  {customer.lastScannedAt
                    ? ` · 最近扫描 ${formatDateShort(customer.lastScannedAt)}`
                    : ""}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="切换客户角色"
                value={customer.role}
                disabled={saving}
                onChange={(e) => {
                  const next = e.target.value;
                  patchCustomer(
                    next === "COMPETITOR"
                      ? { role: "COMPETITOR", stage: "COMPETITOR" }
                      : { role: next },
                    next === "COMPETITOR"
                      ? "已移入「竞品雷达」，请点击「立即深挖并刷新画像」切换为竞品视角简报"
                      : "已更新组织角色",
                  );
                }}
                className="rounded-lg border border-[#D4DCDA] bg-white px-2.5 py-2 text-[#2C3E3A]"
              >
                <option value="INTEGRATOR">乙方 · 中标集成商</option>
                <option value="BUYER">甲方 · 终端采购方</option>
                <option value="BOTH">甲乙兼有</option>
                <option value="COMPETITOR">同业竞品 · 友商</option>
              </select>

              <select
                aria-label="切换客户阶段"
                value={customer.stage}
                disabled={saving}
                onChange={(e) => {
                  const next = e.target.value;
                  patchCustomer(
                    next === "COMPETITOR"
                      ? { role: "COMPETITOR", stage: "COMPETITOR" }
                      : { stage: next },
                    "已更新阶段（点击刷新画像可按新视角重新生成简报）",
                  );
                }}
                className="rounded-lg border border-[#D4DCDA] bg-white px-2.5 py-2 text-[#2C3E3A]"
              >
                <option value="POTENTIAL">潜在客户（看合作机会）</option>
                <option value="EXISTING">现有客户（看二次挖掘潜力）</option>
                <option value="DISCOVERED">标讯新发现</option>
                <option value="COMPETITOR">竞品监控（盯友商挖甲方）</option>
                <option value="IGNORED">暂不跟进</option>
              </select>

              {!isCompetitor ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={async () => {
                    await patchCustomer(
                      { role: "COMPETITOR", stage: "COMPETITOR" },
                      "已标记为「同业竞品」并移出潜在客户池，正在后台重算竞品态势简报...",
                    );
                    await apiFetch(`/api/customers/${customer.id}/scan`, {
                      method: "POST",
                    }).catch(() => {});
                  }}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700 hover:bg-rose-100"
                >
                  标记为竞品
                </button>
              ) : null}

              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  patchCustomer(
                    { watchEnabled: !customer.watchEnabled },
                    customer.watchEnabled
                      ? "已暂停定期巡检"
                      : "已开启定期巡检，有新标讯将推入每日早报",
                  )
                }
                className={`rounded-lg border px-3 py-2 font-medium ${
                  customer.watchEnabled
                    ? "border-[#0B7A75] bg-[#E9F5F4] text-[#065A56]"
                    : "border-[#D4DCDA] bg-white text-[#5A6D68]"
                }`}
              >
                {customer.watchEnabled ? "定期巡检：开启" : "定期巡检：关闭"}
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={handleRescan}
                className="rounded-lg bg-[#0B7A75] px-4 py-2 font-semibold text-white hover:bg-[#065A56] disabled:opacity-50"
              >
                立即深挖并刷新画像
              </button>
            </div>
          </div>
        </div>

        {toast ? (
          <div className="rounded-xl border border-[#BFE3DF] bg-[#E9F5F4] px-4 py-3 text-xs font-medium text-[#065A56]">
            {toast}
          </div>
        ) : null}

        {/* 核心英雄面板：AI 客户画像 / 竞品态势简报 */}
        <section
          className={`rounded-2xl border bg-white p-5 sm:p-6 shadow-sm space-y-4 ${
            isCompetitor ? "border-rose-200" : "border-[#CBE2DF]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold text-white ${
                  isCompetitor ? "bg-rose-700" : "bg-[#0B7A75]"
                }`}
              >
                {isCompetitor ? "AI 竞品态势简报" : "AI 客户画像简报"}
              </span>
              {brief ? (
                <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-semibold text-[#92400E]">
                  关注度：{brief.priority}
                </span>
              ) : null}
            </div>
            {customer.aiBriefUpdatedAt ? (
              <span className="text-[11px] text-[#7D8F8A]">
                画像更新时间：{formatDateShort(customer.aiBriefUpdatedAt)}
              </span>
            ) : null}
          </div>

          {brief ? (
            <>
              <p className="text-base font-semibold text-[#182523]">
                {brief.headline}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  className={`rounded-xl border p-4 space-y-1.5 ${
                    isCompetitor
                      ? "border-rose-200 bg-rose-50/60"
                      : "border-[#E3ECEA] bg-[#F6FAF9]"
                  }`}
                >
                  <div
                    className={`text-xs font-semibold ${
                      isCompetitor ? "text-rose-800" : "text-[#065A56]"
                    }`}
                  >
                    {isCompetitor
                      ? "同业竞品 · 竞争态势与反挖甲方策略"
                      : isExisting
                        ? "现有客户 · 二次挖掘与交叉销售潜力"
                        : "潜在客户 · 最佳合作切入点"}
                  </div>
                  <p className="text-sm leading-relaxed text-[#243430]">
                    {brief.cooperationOrMiningAngle}
                  </p>
                </div>

                <div className="rounded-xl border border-[#ECE8E1] bg-[#FCFBF9] p-4 space-y-1.5">
                  <div className="text-xs font-semibold text-[#8F5321]">
                    {isCompetitor
                      ? "竞品拿单区域与产品打法规律"
                      : "主营方向与招中标规律"}
                  </div>
                  <p className="text-sm leading-relaxed text-[#243430]">
                    {brief.businessProfile}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-[#EAEEEC] p-3.5">
                  <span className="font-semibold text-[#3B4E49]">近期动态：</span>
                  <span className="text-[#4B5E59]">{brief.recentDynamics}</span>
                </div>
                <div className="rounded-xl border border-[#EAEEEC] p-3.5">
                  <span className="font-semibold text-[#065A56]">建议下一步：</span>
                  <span className="text-[#243430]">{brief.nextAction}</span>
                </div>
              </div>

              {brief.recommendedProducts.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="text-[#5A6D68]">推荐切入安樵设备：</span>
                  {brief.recommendedProducts.map((p, idx) => (
                    <span
                      key={idx}
                      className="rounded-full bg-[#E9F5F4] px-3 py-1 font-medium text-[#065A56]"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D4DCDA] bg-[#FAFBFB] p-5 text-xs text-[#5A6D68]">
              尚未生成 AI 客户画像简报（当前任务状态：{customer.scanStatus}）。点击右上角「立即深挖并刷新画像」，后台 Worker 将自动汇总该客户全部招中标记录并输出针对性切入建议。
            </div>
          )}
        </section>

        {/* 下方两栏：左 2/3 关联标讯简报流，右 1/3 联系人 & 跟进备注 */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 space-y-3">
            <h2 className="text-base font-semibold text-[#182523]">
              关联招中标记录（{customer.tenderLinks.length}）
            </h2>
            {customer.tenderLinks.length > 0 ? (
              <div className="space-y-3">
                {customer.tenderLinks.map((link) => (
                  <TenderBriefCard
                    key={link.id}
                    tender={link.tender}
                    relationBadge={
                      link.relationRole === "WINNER"
                        ? "在该标中：中标方"
                        : link.relationRole === "PURCHASER"
                          ? "在该标中：采购甲方"
                          : "在该标中：相关提及"
                    }
                    onOpenDetail={setDrawerTenderId}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E3E8E6] bg-white p-8 text-center text-xs text-[#5A6D68]">
                本地库暂未关联到该客户的招中标记录，后台反查完成后会自动挂载到这里。
              </div>
            )}
          </section>

          <aside className="space-y-5">
            {/* 联系方式卡片 */}
            <div className="rounded-2xl border border-[#E3E8E6] bg-white p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[#182523]">
                联系方式（{customer.contacts.length}）
              </h3>
              {customer.contacts.length > 0 ? (
                <div className="space-y-2">
                  {customer.contacts.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-lg border border-[#EDF1EF] bg-[#FAFBFB] px-3 py-2 text-xs"
                    >
                      <div className="font-semibold text-[#182523]">{c.value}</div>
                      <div className="text-[#5A6D68]">
                        {c.name || "未具名"} · {c.roleLabel || c.type}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#7D8F8A]">暂无已沉淀电话或邮箱</p>
              )}

              <form onSubmit={handleAddContact} className="space-y-2 pt-2 border-t border-[#F0F3F2]">
                <input
                  type="text"
                  value={contactValue}
                  onChange={(e) => setContactValue(e.target.value)}
                  placeholder="补充手机号 / 座机 / 邮箱"
                  className="w-full rounded-lg border border-[#D4DCDA] px-2.5 py-1.5 text-xs"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="联系人姓名（选填）"
                    className="flex-1 rounded-lg border border-[#D4DCDA] px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={saving || !contactValue.trim()}
                    className="rounded-lg bg-[#0B7A75] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#065A56] disabled:opacity-40"
                  >
                    添加
                  </button>
                </div>
              </form>
            </div>

            {/* 极简共享跟进备注 */}
            <div className="rounded-2xl border border-[#E3E8E6] bg-white p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[#182523]">
                团队共享跟进备注（{customer.followups.length}）
              </h3>

              <form onSubmit={handleAddFollowup} className="space-y-2">
                <textarea
                  rows={3}
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="随手记一句沟通进展、关键人反馈或下一步计划..."
                  className="w-full rounded-lg border border-[#D4DCDA] p-2.5 text-xs focus:border-[#0B7A75] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving || !noteInput.trim()}
                  className="w-full rounded-lg bg-[#0B7A75] py-1.5 text-xs font-medium text-white hover:bg-[#065A56] disabled:opacity-40"
                >
                  保存备注
                </button>
              </form>

              {customer.notes ? (
                <div className="rounded-lg bg-[#FDF9F5] border border-[#F3E6D8] p-2.5 text-xs text-[#5E4732]">
                  <div className="text-[10px] font-semibold text-[#9A5B25]">
                    历史摘要备注
                  </div>
                  <p className="mt-1 whitespace-pre-wrap">{customer.notes}</p>
                </div>
              ) : null}

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {customer.followups.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-lg border border-[#EDF1EF] bg-[#FAFBFB] p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[#7D8F8A]">
                      <span>{f.author?.displayName || "团队成员"}</span>
                      <span>{formatDateShort(f.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-[#243430] whitespace-pre-wrap">
                      {f.content}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>

      <TenderDrawer
        tenderId={drawerTenderId}
        onClose={() => setDrawerTenderId(null)}
        onUpdated={loadCustomer}
      />
    </AppShell>
  );
}
