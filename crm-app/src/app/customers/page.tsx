"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import {
  apiFetch,
  formatDateShort,
  roleLabel,
  stageLabel,
} from "@/lib/api-client";
import type { CustomerListItem } from "@/lib/types";

interface CustomersResponse {
  items: CustomerListItem[];
  total: number;
  page: number;
  totalPages: number;
  countsByStage: Record<string, number>;
}

export default function CustomersPage() {
  const [items, setItems] = useState<CustomerListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  // 列表筛选
  const [q, setQ] = useState("");
  const [stage, setStage] = useState("ALL");
  const [role, setRole] = useState("ALL");

  // 引擎 A：销售一键录入表单
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState<
    "INTEGRATOR" | "BUYER" | "BOTH" | "COMPETITOR"
  >("INTEGRATOR");
  const [newStage, setNewStage] = useState<
    "POTENTIAL" | "EXISTING" | "COMPETITOR"
  >("POTENTIAL");
  const [newRegion, setNewRegion] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [showExtra, setShowExtra] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    customerId: string;
    name: string;
    hits: number;
  } | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const fetchCustomers = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(targetPage));
        params.set("pageSize", "18");
        if (q.trim()) params.set("q", q.trim());
        if (stage !== "ALL") params.set("stage", stage);
        if (role !== "ALL") params.set("role", role);

        const res = await apiFetch<CustomersResponse>(
          `/api/customers?${params.toString()}`,
        );
        setItems(res.items);
        setTotal(res.total);
        setPage(res.page);
        setTotalPages(res.totalPages);
        setCounts(res.countsByStage);
      } finally {
        setLoading(false);
      }
    },
    [page, q, stage, role],
  );

  useEffect(() => {
    fetchCustomers(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, role]);

  async function handleQuickCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSubmitting(true);
    setErrMsg(null);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        customer: { id: string; name: string };
        instantLocalHits: number;
      }>("/api/customers", {
        method: "POST",
        body: JSON.stringify({
          name: newName.trim(),
          role: newRole,
          stage: newStage,
          region: newRegion.trim() || undefined,
          contactPhone: newPhone.trim() || undefined,
          notes: newNotes.trim() || undefined,
          watchEnabled: true,
        }),
      });
      setFeedback({
        customerId: res.customer.id,
        name: res.customer.name,
        hits: res.instantLocalHits,
      });
      setNewName("");
      setNewRegion("");
      setNewPhone("");
      setNewNotes("");
      fetchCustomers(1);
    } catch (err) {
      setErrMsg((err as Error).message || "录入失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* 引擎 A：顶部一键录入客户并反查卡片 */}
        <section className="rounded-2xl border border-[#CBE2DF] bg-white p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <div>
              <h1 className="text-lg font-bold text-[#182523]">
                录入客户 · 自动反查合作机会与挖掘潜力
              </h1>
              <p className="text-xs text-[#5A6D68]">
                只需输入公司/机构名称，提交后毫秒级秒查本地标讯库，同时后台队列定向深挖政务源并生成「客户画像简报」
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowExtra((v) => !v)}
              className="self-start sm:self-auto text-xs font-medium text-[#0B7A75] hover:underline"
            >
              {showExtra ? "收起选填项" : "+ 展开区域/电话/备注选填"}
            </button>
          </div>

          <form onSubmit={handleQuickCreate} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="输入潜在客户或现有客户全称（如：苏州XX养老服务有限公司 / XX市民政局）"
                className="md:col-span-6 rounded-xl border border-[#D4DCDA] px-3.5 py-2.5 text-sm text-[#182523] focus:border-[#0B7A75] focus:outline-none"
              />
              <select
                aria-label="客户角色"
                value={newRole}
                onChange={(e) => {
                  const v = e.target.value as
                    | "INTEGRATOR"
                    | "BUYER"
                    | "BOTH"
                    | "COMPETITOR";
                  setNewRole(v);
                  if (v === "COMPETITOR") setNewStage("COMPETITOR");
                  else if (newStage === "COMPETITOR") setNewStage("POTENTIAL");
                }}
                className="md:col-span-2 rounded-xl border border-[#D4DCDA] bg-white px-3 py-2.5 text-xs font-medium text-[#2C3E3A]"
              >
                <option value="INTEGRATOR">乙方 · 中标集成商</option>
                <option value="BUYER">甲方 · 终端采购方</option>
                <option value="BOTH">甲乙兼有</option>
                <option value="COMPETITOR">同业竞品 · 友商</option>
              </select>
              <select
                aria-label="客户阶段"
                value={newStage}
                onChange={(e) => {
                  const v = e.target.value as
                    | "POTENTIAL"
                    | "EXISTING"
                    | "COMPETITOR";
                  setNewStage(v);
                  if (v === "COMPETITOR") setNewRole("COMPETITOR");
                }}
                className="md:col-span-2 rounded-xl border border-[#D4DCDA] bg-white px-3 py-2.5 text-xs font-medium text-[#2C3E3A]"
              >
                <option value="POTENTIAL">潜在客户（查合作机会）</option>
                <option value="EXISTING">现有客户（查二次挖掘）</option>
                <option value="COMPETITOR">竞品监控（盯友商挖甲方）</option>
              </select>
              <button
                type="submit"
                disabled={submitting}
                className="md:col-span-2 rounded-xl bg-[#0B7A75] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#065A56] disabled:opacity-50"
              >
                {submitting ? "正在反查..." : "录入并反查"}
              </button>
            </div>

            {showExtra ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <input
                  type="text"
                  value={newRegion}
                  onChange={(e) => setNewRegion(e.target.value)}
                  placeholder="所在区域（选填，如：苏州市）"
                  className="rounded-xl border border-[#D4DCDA] px-3 py-2 text-xs text-[#182523]"
                />
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="已有联系电话（选填）"
                  className="rounded-xl border border-[#D4DCDA] px-3 py-2 text-xs text-[#182523]"
                />
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="简短备注（选填，如：展会认识/老客户）"
                  className="rounded-xl border border-[#D4DCDA] px-3 py-2 text-xs text-[#182523]"
                />
              </div>
            ) : null}
          </form>

          {errMsg ? (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {errMsg}
            </div>
          ) : null}

          {feedback ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BFE3DF] bg-[#E9F5F4] px-4 py-3 text-xs text-[#065A56]">
              <span>
                已录入「<strong>{feedback.name}</strong>」：本地秒命中{" "}
                <strong>{feedback.hits}</strong>{" "}
                条历史标讯，后台 Worker 已启动官方源定向深挖与定期巡检！
              </span>
              <Link
                href={`/customers/${feedback.customerId}`}
                className="rounded-lg bg-[#0B7A75] px-3 py-1.5 font-semibold text-white hover:bg-[#065A56]"
              >
                立即查看客户画像简报 →
              </Link>
            </div>
          ) : null}
        </section>

        {/* 客户库筛选栏 */}
        <section className="space-y-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(
                [
                  ["ALL", `全部客户（不含竞品）`],
                  ["EXISTING", `现有客户 (${counts.EXISTING ?? 0})`],
                  ["POTENTIAL", `潜在客户 (${counts.POTENTIAL ?? 0})`],
                  ["DISCOVERED", `标讯新发现 (${counts.DISCOVERED ?? 0})`],
                  ["COMPETITOR", `竞品雷达 (${counts.COMPETITOR ?? 0})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStage(key)}
                  className={`rounded-lg px-3 py-1.5 font-medium ${
                    stage === key
                      ? key === "COMPETITOR"
                        ? "bg-rose-700 text-white"
                        : "bg-[#0B7A75] text-white"
                      : key === "COMPETITOR"
                        ? "border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100"
                        : "border border-[#DCE3E0] bg-white text-[#425550] hover:bg-[#F2F5F4]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchCustomers(1);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <select
                aria-label="按客户角色筛选"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="rounded-lg border border-[#D4DCDA] bg-white px-2.5 py-1.5 text-xs text-[#2C3E3A]"
              >
                <option value="ALL">全部角色（甲+乙）</option>
                <option value="INTEGRATOR">仅乙方 · 中标集成商</option>
                <option value="BUYER">仅甲方 · 终端采购方</option>
                <option value="BOTH">甲乙兼有</option>
              </select>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜客户名称或区域..."
                className="w-48 sm:w-56 rounded-lg border border-[#D4DCDA] bg-white px-3 py-1.5 text-xs text-[#182523] focus:border-[#0B7A75] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg border border-[#0B7A75] px-3 py-1.5 text-xs font-medium text-[#0B7A75] hover:bg-[#E9F5F4]"
              >
                筛选
              </button>
            </form>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-[#E3E8E6] bg-white py-14 text-center text-sm text-[#5A6D68]">
              正在加载客户库...
            </div>
          ) : items.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {items.map((c) => (
                <Link
                  key={c.id}
                  href={`/customers/${c.id}`}
                  className="group rounded-2xl border border-[#E3E8E6] bg-white p-4 flex flex-col justify-between gap-3 hover:border-[#0B7A75] hover:shadow-sm transition-all"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            c.stage === "COMPETITOR"
                              ? "bg-rose-100 text-rose-800"
                              : c.stage === "EXISTING"
                                ? "bg-[#FEF3C7] text-[#92400E]"
                                : c.stage === "POTENTIAL"
                                  ? "bg-[#E9F5F4] text-[#065A56]"
                                  : "bg-[#F2F5F4] text-[#5A6D68]"
                          }`}
                        >
                          {stageLabel(c.stage)}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 font-medium ${
                            c.role === "COMPETITOR"
                              ? "bg-rose-50 text-rose-700"
                              : c.role === "BUYER"
                                ? "bg-[#EFF6FF] text-[#1D4ED8]"
                                : "bg-[#FDF6F0] text-[#9A5B25]"
                          }`}
                        >
                          {roleLabel(c.role)}
                        </span>
                      </div>
                      {c.hasUnreadAlert ? (
                        <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                          新异动
                        </span>
                      ) : null}
                    </div>

                    <h2 className="mt-2.5 text-sm font-semibold text-[#182523] group-hover:text-[#0B7A75] line-clamp-2">
                      {c.name}
                    </h2>

                    <p className="mt-1.5 text-xs text-[#4B5E59] line-clamp-2 leading-relaxed">
                      {c.aiBrief?.headline ||
                        c.aiBrief?.cooperationOrMiningAngle ||
                        (c.tenderLinks[0]
                          ? `最新标讯：${c.tenderLinks[0].tender.title}`
                          : c.notes || "点击进入查看详情与一键深度反查")}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-[#F0F3F2] text-[11px] text-[#5A6D68]">
                    <div className="flex items-center gap-3">
                      <span>标讯 {c._count.tenderLinks}</span>
                      <span>联系人 {c._count.contacts}</span>
                      {c.region ? <span>{c.region}</span> : null}
                    </div>
                    <span className="text-[#0B7A75] font-medium">
                      {c.scanStatus === "QUEUED" || c.scanStatus === "SCANNING"
                        ? "深挖中..."
                        : c.watchEnabled
                          ? "巡检中 · 画像 →"
                          : `查看画像 →`}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E3E8E6] bg-white py-14 text-center text-sm text-[#5A6D68]">
              当前筛选下暂无客户，可直接在上方输入框录入第一个客户并触发反查。
            </div>
          )}

          {totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 pt-2 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => fetchCustomers(page - 1)}
                className="rounded-lg border border-[#DCE3E0] bg-white px-3 py-1.5 disabled:opacity-40"
              >
                上一页
              </button>
              <span className="text-[#5A6D68]">
                第 {page} / {totalPages} 页 · 共 {total} 家
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => fetchCustomers(page + 1)}
                className="rounded-lg border border-[#DCE3E0] bg-white px-3 py-1.5 disabled:opacity-40"
              >
                下一页
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}
