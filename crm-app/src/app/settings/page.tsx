"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, formatDateShort } from "@/lib/api-client";
import type { KeywordConfig } from "@/lib/keywords";

interface DataSourceRow {
  id: string;
  code: string;
  name: string;
  adapterType: string;
  region: string;
  tier: number;
  enabled: boolean;
  lastRunAt: string | null;
  lastStatus: string | null;
  lastCount: number;
}

interface JobRow {
  id: string;
  type: string;
  status: string;
  priority: number;
  errorText: string | null;
  createdAt: string;
  finishedAt: string | null;
}

interface SettingsPayload {
  keywordsConfig: KeywordConfig;
  sources: DataSourceRow[];
  recentJobs: JobRow[];
}

function splitTerms(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[,，、\n]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
}

export default function SettingsPage() {
  const [data, setData] = useState<SettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [groupA, setGroupA] = useState("");
  const [groupB, setGroupB] = useState("");
  const [groupC, setGroupC] = useState("");
  const [groupD, setGroupD] = useState("");
  const [negNoise, setNegNoise] = useState("");
  const [regions, setRegions] = useState("");
  const [competitors, setCompetitors] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<SettingsPayload>("/api/settings");
      setData(res);
      const k = res.keywordsConfig;
      setGroupA(k.groupA_hardware.join("、"));
      setGroupB(k.groupB_projects.join("、"));
      setGroupC(k.groupC_scenarios.join("、"));
      setGroupD(k.groupD_reverseLookup.join("、"));
      setNegNoise(k.negativeNoise.join("、"));
      setRegions(k.priorityRegions.join("、"));
      setCompetitors((k.competitorNames ?? []).join("、"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function saveKeywords(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setToast(null);
    try {
      await apiFetch("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({
          keywordsConfig: {
            groupA_hardware: splitTerms(groupA),
            groupB_projects: splitTerms(groupB),
            groupC_scenarios: splitTerms(groupC),
            groupD_reverseLookup: splitTerms(groupD),
            negativeNoise: splitTerms(negNoise),
            priorityRegions: splitTerms(regions),
            competitorNames: splitTerms(competitors),
          },
        }),
      });
      setToast("关键词、噪音排除词与重点区域已保存，后续大盘采集与评分即时生效。");
      await loadSettings();
    } catch (err) {
      setToast((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleSource(id: string, enabled: boolean) {
    await apiFetch("/api/settings", {
      method: "PATCH",
      body: JSON.stringify({ toggleSource: { id, enabled } }),
    });
    await loadSettings();
  }

  async function trigger(
    action: "BROAD_CRAWL_TIER1" | "BROAD_CRAWL_ALL" | "DAILY_BRIEFING",
  ) {
    setSaving(true);
    try {
      await apiFetch("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({ triggerAction: action }),
      });
      setToast("任务已投递到独立后台 Worker 队列，不会阻塞销售页面访问。");
      await loadSettings();
    } catch (err) {
      setToast((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#182523]">
              系统配置 · 关键词与插件信源
            </h1>
            <p className="text-xs text-[#5A6D68]">
              销售日常无需关注本页；管理员可在此微调匹配词、启停官方/商业适配器并查看 Worker 队列健康状态
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => trigger("BROAD_CRAWL_TIER1")}
              className="rounded-lg bg-[#0B7A75] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065A56]"
            >
              采集长三角优先源
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => trigger("DAILY_BRIEFING")}
              className="rounded-lg border border-[#0B7A75] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B7A75] hover:bg-[#E9F5F4]"
            >
              重编今日早报
            </button>
          </div>
        </div>

        {toast ? (
          <div className="rounded-xl border border-[#BFE3DF] bg-[#E9F5F4] px-4 py-3 text-xs font-medium text-[#065A56]">
            {toast}
          </div>
        ) : null}

        {loading || !data ? (
          <div className="rounded-2xl border border-[#E3E8E6] bg-white py-14 text-center text-sm text-[#5A6D68]">
            正在加载配置...
          </div>
        ) : (
          <>
            {/* 推荐关键词配置 */}
            <form
              onSubmit={saveKeywords}
              className="rounded-2xl border border-[#E3E8E6] bg-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#182523]">
                  推荐关键词与噪音过滤规则（逗号或顿号分隔）
                </h2>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#0B7A75] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#065A56]"
                >
                  保存词表
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-[#065A56]">
                    A 组 · 高精准硬件/技术词（命中即高星且豁免排除）
                  </label>
                  <textarea
                    rows={3}
                    value={groupA}
                    onChange={(e) => setGroupA(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#D4DCDA] p-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#065A56]">
                    B 组 · 高价值项目/改造词
                  </label>
                  <textarea
                    rows={3}
                    value={groupB}
                    onChange={(e) => setGroupB(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#D4DCDA] p-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#3B4E49]">
                    C 组 · 核心机构/场景词
                  </label>
                  <textarea
                    rows={3}
                    value={groupC}
                    onChange={(e) => setGroupC(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#D4DCDA] p-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#3B4E49]">
                    D 组 · 客户反查专用扩展词
                  </label>
                  <textarea
                    rows={3}
                    value={groupD}
                    onChange={(e) => setGroupD(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#D4DCDA] p-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#9A5B25]">
                    负向噪音排除词（自动挡在早报之外）
                  </label>
                  <textarea
                    rows={3}
                    value={negNoise}
                    onChange={(e) => setNegNoise(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#D4DCDA] p-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#3B4E49]">
                    重点关注区域（前 4 项享受最高优先级加权）
                  </label>
                  <textarea
                    rows={3}
                    value={regions}
                    onChange={(e) => setRegions(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#D4DCDA] p-2.5 text-xs"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold text-rose-700">
                    同业竞品名单（命中自动归入「竞品雷达」，绝不误标为潜在客户）
                  </label>
                  <textarea
                    rows={2}
                    value={competitors}
                    onChange={(e) => setCompetitors(e.target.value)}
                    placeholder="如：清雷科技、迈动互联、麦乐克、精华隆..."
                    className="mt-1.5 w-full rounded-xl border border-rose-200 p-2.5 text-xs"
                  />
                </div>
              </div>
            </form>

            {/* 插件化信源列表 */}
            <section className="rounded-2xl border border-[#E3E8E6] bg-white p-5 space-y-3">
              <h2 className="text-base font-semibold text-[#182523]">
                分级插件数据源（{data.sources.length}）
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E3E8E6] text-[#5A6D68]">
                      <th className="py-2 pr-3">梯队</th>
                      <th className="py-2 pr-3">信源名称</th>
                      <th className="py-2 pr-3">适配器</th>
                      <th className="py-2 pr-3">区域</th>
                      <th className="py-2 pr-3">最近状态</th>
                      <th className="py-2 text-right">启停</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F3F2]">
                    {data.sources.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-3 font-medium">
                          Tier {s.tier}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-[#182523]">
                          {s.name}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded bg-[#F2F5F4] px-2 py-0.5 font-mono text-[11px]">
                            {s.adapterType}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 text-[#5A6D68]">{s.region}</td>
                        <td className="py-2.5 pr-3 text-[#5A6D68]">
                          {s.lastStatus || "待首次运行"}
                          {s.lastRunAt ? ` (${formatDateShort(s.lastRunAt)})` : ""}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => toggleSource(s.id, !s.enabled)}
                            className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                              s.enabled
                                ? "bg-[#E9F5F4] text-[#065A56]"
                                : "bg-[#F2F5F4] text-[#7D8F8A]"
                            }`}
                          >
                            {s.enabled ? "已启用" : "已停用"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Worker 任务队列最近记录 */}
            <section className="rounded-2xl border border-[#E3E8E6] bg-white p-5 space-y-3">
              <h2 className="text-base font-semibold text-[#182523]">
                后台 Worker 异步任务队列（最近 20 条）
              </h2>
              {data.recentJobs.length > 0 ? (
                <div className="space-y-1.5 text-xs">
                  {data.recentJobs.map((j) => (
                    <div
                      key={j.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#EDF1EF] bg-[#FAFBFB] px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[#182523]">
                          {j.type}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            j.status === "DONE"
                              ? "bg-[#ECFDF5] text-[#047857]"
                              : j.status === "FAILED"
                                ? "bg-red-50 text-red-700"
                                : "bg-[#FEF3C7] text-[#92400E]"
                          }`}
                        >
                          {j.status}
                        </span>
                        {j.errorText ? (
                          <span className="text-red-600 truncate max-w-md">
                            {j.errorText}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[#7D8F8A]">
                        {formatDateShort(j.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#7D8F8A]">暂无队列任务记录。</p>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
