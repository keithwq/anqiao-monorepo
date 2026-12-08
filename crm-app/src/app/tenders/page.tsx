"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { TenderBriefCard } from "@/components/TenderBriefCard";
import { TenderDrawer } from "@/components/TenderDrawer";
import { apiFetch } from "@/lib/api-client";
import type { TenderListItem } from "@/lib/types";

interface TendersResponse {
  items: TenderListItem[];
  total: number;
  page: number;
  totalPages: number;
}

export default function TendersPage() {
  const [items, setItems] = useState<TenderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [roleTarget, setRoleTarget] = useState("");
  const [noticeType, setNoticeType] = useState("ALL");
  const [stars, setStars] = useState("0");
  const [days, setDays] = useState("30");
  const [sort, setSort] = useState<"latest" | "stars">("latest");
  const [region, setRegion] = useState("");
  const [hasContact, setHasContact] = useState(false);

  const [drawerTenderId, setDrawerTenderId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchList = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", "15");
        params.set("days", days);
        params.set("sort", sort);
        if (q.trim()) params.set("q", q.trim());
        if (roleTarget) params.set("roleTarget", roleTarget);
        if (noticeType !== "ALL") params.set("noticeType", noticeType);
        if (stars !== "0") params.set("stars", stars);
        if (region.trim()) params.set("region", region.trim());
        if (hasContact) params.set("hasContact", "true");

        const res = await apiFetch<TendersResponse>(
          `/api/tenders?${params.toString()}`,
        );
        setItems(res.items);
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(res.totalPages);
      } finally {
        setLoading(false);
      }
    },
    [page, q, roleTarget, noticeType, stars, days, sort, region, hasContact],
  );

  useEffect(() => {
    fetchList(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roleTarget, noticeType, stars, days, sort, hasContact]);

  async function handleQuickStatus(id: string, status: "STARRED" | "IGNORED") {
    try {
      await apiFetch(`/api/tenders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ salesStatus: status }),
      });
      setToast(status === "STARRED" ? "已标为重点标讯" : "已忽略该标讯");
      fetchList(page);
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
        `已转入客户库「${res.customer.name}」，本地秒命中 ${res.instantLocalHits} 条历史标讯，后台已开启定向深挖。`,
      );
    } catch (e) {
      setToast((e as Error).message);
    }
  }

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold text-[#182523]">标讯简报流</h1>
          <p className="text-xs text-[#5A6D68]">
            全文检索覆盖公告标题、甲方/乙方、清洗正文与已提取的 PDF/Word/Excel 附件内容 · 共 {total} 条有效标讯
          </p>
        </div>

        {/* 简洁单行筛选栏 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchList(1);
          }}
          className="rounded-2xl border border-[#E3E8E6] bg-white p-4 space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜关键词（如：毫米波、跌倒、家庭养老床位、护理院、或公司全称）..."
              className="flex-1 rounded-xl border border-[#D4DCDA] px-3.5 py-2 text-sm text-[#182523] focus:border-[#0B7A75] focus:outline-none"
            />
            <input
              type="text"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="区域（如：苏州、上海、浙江）"
              className="sm:w-44 rounded-xl border border-[#D4DCDA] px-3.5 py-2 text-sm text-[#182523] focus:border-[#0B7A75] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#0B7A75] px-5 py-2 text-sm font-medium text-white hover:bg-[#065A56]"
            >
              搜索
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="发布时间范围"
              value={days}
              onChange={(e) => setDays(e.target.value)}
              className="rounded-lg border border-[#0B7A75] bg-[#E9F5F4] px-2.5 py-1.5 font-medium text-[#065A56]"
            >
              <option value="7">近 7 天最新</option>
              <option value="30">近 30 天（默认）</option>
              <option value="90">近 90 天</option>
              <option value="all">全部历史档案</option>
            </select>

            <select
              aria-label="排序方式"
              value={sort}
              onChange={(e) => setSort(e.target.value as "latest" | "stars")}
              className="rounded-lg border border-[#D4DCDA] bg-white px-2.5 py-1.5 text-[#2C3E3A]"
            >
              <option value="latest">最新发布优先</option>
              <option value="stars">匹配星级优先</option>
            </select>

            <select
              aria-label="目标对象"
              value={roleTarget}
              onChange={(e) => setRoleTarget(e.target.value)}
              className="rounded-lg border border-[#D4DCDA] bg-white px-2.5 py-1.5 text-[#2C3E3A]"
            >
              <option value="">全部对象（甲+乙）</option>
              <option value="integrator">优先找乙方中标集成商</option>
              <option value="buyer">优先找甲方采购单位</option>
            </select>

            <select
              aria-label="公告类型"
              value={noticeType}
              onChange={(e) => setNoticeType(e.target.value)}
              className="rounded-lg border border-[#D4DCDA] bg-white px-2.5 py-1.5 text-[#2C3E3A]"
            >
              <option value="ALL">全部公告类型</option>
              <option value="AWARD">中标成交</option>
              <option value="BIDDING">招标采购</option>
              <option value="INTENT">采购意向（早期）</option>
              <option value="CONTRACT">采购合同</option>
            </select>

            <select
              aria-label="最低匹配星级"
              value={stars}
              onChange={(e) => setStars(e.target.value)}
              className="rounded-lg border border-[#D4DCDA] bg-white px-2.5 py-1.5 text-[#2C3E3A]"
            >
              <option value="0">全部星级</option>
              <option value="4">4~5 星必看</option>
              <option value="3">3 星及以上</option>
              <option value="2">2 星及以上</option>
            </select>

            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DCDA] px-2.5 py-1.5 text-[#2C3E3A] cursor-pointer">
              <input
                type="checkbox"
                checked={hasContact}
                onChange={(e) => setHasContact(e.target.checked)}
                className="accent-[#0B7A75]"
              />
              <span>仅看含联系方式</span>
            </label>
          </div>
        </form>

        {toast ? (
          <div className="rounded-xl border border-[#BFE3DF] bg-[#E9F5F4] px-4 py-2.5 text-xs font-medium text-[#065A56]">
            {toast}
          </div>
        ) : null}

        {loading ? (
          <div className="rounded-2xl border border-[#E3E8E6] bg-white py-14 text-center text-sm text-[#5A6D68]">
            正在加载标讯简报...
          </div>
        ) : items.length > 0 ? (
          <div className="space-y-3">
            {items.map((t) => (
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
          <div className="rounded-2xl border border-[#E3E8E6] bg-white py-14 text-center text-sm text-[#5A6D68]">
            未找到符合条件的标讯，请放宽检索词或筛选条件。
          </div>
        )}

        {/* 分页 */}
        {totalPages > 1 ? (
          <div className="flex items-center justify-center gap-3 pt-2 text-xs">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => fetchList(page - 1)}
              className="rounded-lg border border-[#DCE3E0] bg-white px-3 py-1.5 disabled:opacity-40"
            >
              上一页
            </button>
            <span className="text-[#5A6D68]">
              第 {page} / {totalPages} 页
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => fetchList(page + 1)}
              className="rounded-lg border border-[#DCE3E0] bg-white px-3 py-1.5 disabled:opacity-40"
            >
              下一页
            </button>
          </div>
        ) : null}
      </div>

      <TenderDrawer
        tenderId={drawerTenderId}
        onClose={() => setDrawerTenderId(null)}
        onUpdated={() => fetchList(page)}
      />
    </AppShell>
  );
}
