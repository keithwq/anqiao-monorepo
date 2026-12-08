"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { TenderBriefCard } from "@/components/TenderBriefCard";
import { TenderDrawer } from "@/components/TenderDrawer";
import { apiFetch, roleLabel, stageLabel } from "@/lib/api-client";
import type { TenderListItem } from "@/lib/types";
import type { DailyBriefingAlert } from "@/worker/handlers/daily-briefing";

interface BriefingPayload {
  briefing: {
    briefDate: string;
    headline: string;
    summaryText: string;
    stats: {
      totalValid?: number;
      recent7dCount?: number;
      highValueCount?: number;
      watchedCount?: number;
      newTodayCount?: number;
      alertCount?: number;
    };
    customerAlerts: DailyBriefingAlert[];
    generatedAt: string;
  } | null;
  topTenders: TenderListItem[];
  recentDates: Array<{ briefDate: string; headline: string }>;
}

export default function DailyBriefingHomePage() {
  const [data, setData] = useState<BriefingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [filterMode, setFilterMode] = useState<
    "all" | "must" | "buyer" | "integrator"
  >("all");
  const [drawerTenderId, setDrawerTenderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadBriefing = useCallback(async (date?: string) => {
    setLoading(true);
    try {
      const qs = date ? `?date=${encodeURIComponent(date)}` : "";
      const res = await apiFetch<BriefingPayload>(`/api/briefing${qs}`);
      setData(res);
      if (res.briefing?.briefDate) setSelectedDate(res.briefing.briefDate);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBriefing();
  }, [loadBriefing]);

  async function handleRefreshBriefing() {
    setRefreshing(true);
    setToast(null);
    try {
      await apiFetch("/api/briefing", { method: "POST" });
      await loadBriefing();
      setToast("已根据最新标讯与客户动态重新汇编今日早报。");
    } catch (e) {
      setToast(`刷新失败：${(e as Error).message}`);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleQuickStatus(id: string, status: "STARRED" | "IGNORED") {
    try {
      await apiFetch(`/api/tenders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ salesStatus: status }),
      });
      setToast(status === "STARRED" ? "已标为重点标讯" : "已忽略该标讯");
      await loadBriefing(selectedDate);
    } catch (e) {
      setToast((e as Error).message);
    }
  }

  async function handleClaimCustomer(
    name: string,
    role: "BUYER" | "INTEGRATOR",
    tenderId: string,
  ) {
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
          watchEnabled: true,
          fromTenderId: tenderId,
        }),
      });
      setToast(
        `已入库「${res.customer.name}」，本地秒命中 ${res.instantLocalHits} 条历史标讯，后台已开启定向深挖。`,
      );
    } catch (e) {
      setToast((e as Error).message);
    }
  }

  const tenders = data?.topTenders ?? [];
  const filteredTenders = tenders.filter((t) => {
    if (filterMode === "must") return t.matchStars >= 4;
    if (filterMode === "buyer") return Boolean(t.purchaser);
    if (filterMode === "integrator") return Boolean(t.winner);
    return true;
  });

  const stats = data?.briefing?.stats ?? {};
  const alerts = data?.briefing?.customerAlerts ?? [];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* 早报头图区 */}
        <section className="rounded-2xl border border-[#CFE3E0] bg-gradient-to-br from-[#0B7A75] to-[#065A56] p-6 text-white shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#CBE9E6]">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-medium">
                  每日商机早报
                </span>
                <span>{data?.briefing?.briefDate || "今日"}</span>
                <span>·</span>
                <span>5 秒扫简报，再决定是否打开原始公告</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold leading-snug">
                {data?.briefing?.headline || "正在加载今日商机早报..."}
              </h1>
              <p className="text-sm text-[#D8F0ED] leading-relaxed">
                {data?.briefing?.summaryText}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {data && data.recentDates.length > 1 ? (
                <select
                  aria-label="切换早报日期"
                  value={selectedDate}
                  onChange={(e) => loadBriefing(e.target.value)}
                  className="rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs text-white focus:outline-none"
                >
                  {data.recentDates.map((d) => (
                    <option
                      key={d.briefDate}
                      value={d.briefDate}
                      className="text-[#182523]"
                    >
                      {d.briefDate}
                    </option>
                  ))}
                </select>
              ) : null}
              <button
                type="button"
                disabled={refreshing}
                onClick={handleRefreshBriefing}
                className="rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#065A56] hover:bg-[#EAF6F5] disabled:opacity-60"
              >
                {refreshing ? "正在汇编..." : "立即刷新早报"}
              </button>
              <Link
                href="/customers"
                className="rounded-lg border border-white/30 bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20"
              >
                + 录入客户反查
              </Link>
            </div>
          </div>

          {/* 4 枚精简核心 KPI（严格基于近期新鲜标讯） */}
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white/10 px-4 py-3">
              <div className="text-[11px] text-[#CBE9E6]">近 7 天新标讯</div>
              <div className="mt-1 text-2xl font-bold text-[#A7F3D0]">
                {stats.recent7dCount ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-3">
              <div className="text-[11px] text-[#CBE9E6]">近 30 天有效标讯</div>
              <div className="mt-1 text-2xl font-bold">{stats.totalValid ?? 0}</div>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-3">
              <div className="text-[11px] text-[#CBE9E6]">近期 4~5 星必看</div>
              <div className="mt-1 text-2xl font-bold text-[#FDE68A]">
                {stats.highValueCount ?? 0}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 px-4 py-3">
              <div className="text-[11px] text-[#CBE9E6]">重点客户近期动态</div>
              <div className="mt-1 text-2xl font-bold text-[#FDBA74]">
                {alerts.length}
              </div>
            </div>
          </div>
        </section>

        {toast ? (
          <div className="rounded-xl border border-[#BFE3DF] bg-[#E9F5F4] px-4 py-3 text-xs font-medium text-[#065A56]">
            {toast}
          </div>
        ) : null}

        {/* 重点 / 现有客户异动区 */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#182523]">
                重点与现有客户异动
              </h2>
              <p className="text-xs text-[#5A6D68]">
                销售录入并开启巡检的潜在客户 / 现有客户，一旦出现新招中标动态将优先浮出
              </p>
            </div>
            <Link
              href="/customers"
              className="text-xs font-medium text-[#0B7A75] hover:underline"
            >
              进入客户中心 →
            </Link>
          </div>

          {alerts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {alerts.slice(0, 6).map((alert) => (
                <div
                  key={`${alert.customerId}-${alert.latestTenderId}`}
                  className="rounded-xl border border-[#E6DFD5] bg-white p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${
                          alert.customerStage === "COMPETITOR"
                            ? "bg-rose-100 text-rose-800"
                            : alert.customerStage === "EXISTING"
                              ? "bg-[#FEF3C7] text-[#92400E]"
                              : "bg-[#E9F5F4] text-[#065A56]"
                        }`}
                      >
                        {alert.customerStage === "COMPETITOR"
                          ? "竞品动态"
                          : stageLabel(alert.customerStage)}
                      </span>
                      <span className="text-[#7D8F8A]">
                        {alert.latestTenderDate || "近期"}
                      </span>
                    </div>
                    <Link
                      href={`/customers/${alert.customerId}`}
                      className="mt-2 block text-sm font-semibold text-[#182523] hover:text-[#0B7A75]"
                    >
                      {alert.customerName}
                    </Link>
                    <div className="mt-0.5 text-[11px] text-[#5A6D68]">
                      {roleLabel(alert.customerRole)}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#384B47]">
                      {alert.summary}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#F2F4F3] text-xs">
                    <Link
                      href={`/customers/${alert.customerId}`}
                      className="font-medium text-[#0B7A75] hover:underline"
                    >
                      看客户画像简报
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDrawerTenderId(alert.latestTenderId)}
                      className="text-[#5A6D68] hover:text-[#182523]"
                    >
                      看关联公告 ↗
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D4DCDA] bg-white px-5 py-6 text-center text-xs text-[#5A6D68]">
              暂无重点客户异动。前往{" "}
              <Link href="/customers" className="font-medium text-[#0B7A75] underline">
                客户中心
              </Link>{" "}
              录入你在跟的潜在客户或现有客户，系统将立刻秒查并定期巡检异动。
            </div>
          )}
        </section>

        {/* 今日精选标讯 Top N */}
        <section className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#182523]">
                今日精选标讯简报（Top {filteredTenders.length}）
              </h2>
              <p className="text-xs text-[#5A6D68]">
                已自动排除后勤/保洁/食材等噪音，按安樵产品匹配星级与重点区域排序
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["all", "全部精选"],
                  ["must", "4~5星必看"],
                  ["integrator", "找中标乙方"],
                  ["buyer", "找采购甲方"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterMode(key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    filterMode === key
                      ? "bg-[#0B7A75] text-white"
                      : "border border-[#DCE3E0] bg-white text-[#425550] hover:bg-[#F2F5F4]"
                  }`}
                >
                  {label}
                </button>
              ))}
              <Link
                href="/tenders"
                className="ml-1 text-xs font-medium text-[#0B7A75] hover:underline"
              >
                查看全量标讯 →
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[#E3E8E6] bg-white py-12 text-center text-sm text-[#5A6D68]">
              正在加载早报简报卡...
            </div>
          ) : filteredTenders.length > 0 ? (
            <div className="space-y-3">
              {filteredTenders.map((t) => (
                <TenderBriefCard
                  key={t.id}
                  tender={t}
                  onOpenDetail={setDrawerTenderId}
                  onQuickStatus={handleQuickStatus}
                  onClaimCustomer={handleClaimCustomer}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E3E8E6] bg-white py-12 text-center text-sm text-[#5A6D68]">
              当前筛选条件下暂无标讯，可切换筛选或进入「标讯简报」查看全部。
            </div>
          )}
        </section>
      </div>

      <TenderDrawer
        tenderId={drawerTenderId}
        onClose={() => setDrawerTenderId(null)}
        onUpdated={() => loadBriefing(selectedDate)}
      />
    </AppShell>
  );
}
