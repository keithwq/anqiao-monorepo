"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SHANGJI_BASE_PATH, shangjiApi } from "@/lib/shangji/auth-constants";

interface Announcement {
  id: string;
  title: string;
  url: string;
  purchaser: string | null;
  winner: string | null;
  amount: string | null;
  publishDate: string | null;
  region: string | null;
}

const PAGE_SIZE = 30;

export default function AnnouncementsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Announcement[]>([]);
  const [allTotal, setAllTotal] = useState(0);
  const [winnerTotal, setWinnerTotal] = useState(0);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [keyword, setKeyword] = useState("");
  const [region, setRegion] = useState("");
  const [onlyWinner, setOnlyWinner] = useState(false);

  const [loading, setLoading] = useState(true);
  const [tracked, setTracked] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const fetchList = useCallback(
    async (opts: {
      kw: string;
      reg: string;
      winOnly: boolean;
      pg: number;
    }) => {
      const params = new URLSearchParams({
        page: String(opts.pg),
        pageSize: String(PAGE_SIZE),
      });
      if (opts.kw.trim()) params.set("keyword", opts.kw.trim());
      if (opts.reg.trim()) params.set("region", opts.reg.trim());
      if (opts.winOnly) params.set("onlyWinner", "true");
      const res = await fetch(shangjiApi(`/announcements?${params}`));
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return null;
      }
      const data = (await res.json()) as {
        items?: Announcement[];
        total?: number;
        allTotal?: number;
        winnerTotal?: number;
      };
      return {
        items: data.items ?? [],
        total: data.total ?? 0,
        allTotal: data.allTotal ?? 0,
        winnerTotal: data.winnerTotal ?? 0,
      };
    },
    [router],
  );

  useEffect(() => {
    let active = true;
    fetchList({ kw: keyword, reg: region, winOnly: onlyWinner, pg: page }).then(
      (res) => {
        if (!active || res === null) return;
        setItems(res.items);
        setTotal(res.total);
        setAllTotal(res.allTotal);
        setWinnerTotal(res.winnerTotal);
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [fetchList, keyword, onlyWinner, page, region]);

  async function saveToWinnerDb(winnerName: string) {
    const res = await fetch(shangjiApi("/winners"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: winnerName,
        tags: ["养老智能化集成商"],
        autoScan: true,
      }),
    });
    if (res.status === 401) {
      router.push(`${SHANGJI_BASE_PATH}/login`);
      return;
    }
    if (res.ok) {
      setTracked((prev) => ({ ...prev, [winnerName]: true }));
      setNotice(
        `✓ 已将「${winnerName}」收入中标单位库并开启定期扫描，可到「中标单位库」调整标签或一键搜集联系方式`,
      );
    }
  }

  function switchTab(winOnly: boolean) {
    setOnlyWinner(winOnly);
    setPage(1);
    setLoading(true);
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setLoading(true);
    const res = await fetchList({
      kw: keyword,
      reg: region,
      winOnly: onlyWinner,
      pg: 1,
    });
    if (res !== null) {
      setItems(res.items);
      setTotal(res.total);
      setAllTotal(res.allTotal);
      setWinnerTotal(res.winnerTotal);
      setLoading(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">
            公告库（全部 {allTotal} 条 · 含中标单位 {winnerTotal} 条）
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            点击任意「采购单位」或「中标单位」进入飞轮全网反查；点击「⭐跟踪」可将中标单位加入定期扫描库。
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 text-sm">
          <button
            type="button"
            onClick={() => switchTab(false)}
            className={`rounded px-3 py-1 ${
              !onlyWinner
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            全部公告 ({allTotal})
          </button>
          <button
            type="button"
            onClick={() => switchTab(true)}
            className={`rounded px-3 py-1 ${
              onlyWinner
                ? "bg-emerald-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            仅看中标公告 ({winnerTotal})
          </button>
        </div>
      </div>

      <form onSubmit={handleSearch} className="mt-4 flex flex-wrap gap-2">
        <input
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value);
            setPage(1);
          }}
          placeholder="搜索标题 / 采购单位 / 中标单位，如：养老、跌倒、适老化"
          className="min-w-[220px] flex-1 rounded border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
        />
        <input
          value={region}
          onChange={(e) => {
            setRegion(e.target.value);
            setPage(1);
          }}
          placeholder="按地区筛选（如：浙江、上海、苏州、重庆）"
          className="w-56 rounded border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800"
        >
          搜索
        </button>
      </form>

      {notice && (
        <p className="mt-3 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">加载中...</p>
      ) : items.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">
          暂无符合条件的公告。可切换「全部公告」或到「站点配置」执行抓取。
        </p>
      ) : (
        <>
          <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-3 py-2">地区</th>
                  <th className="px-3 py-2">标题</th>
                  <th className="px-3 py-2">采购单位（点此反查）</th>
                  <th className="px-3 py-2">中标单位（点此反查）</th>
                  <th className="px-3 py-2">金额</th>
                  <th className="px-3 py-2">日期</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => (
                  <tr
                    key={a.id}
                    className="border-b border-slate-100 hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                      {a.region ?? "—"}
                    </td>
                    <td className="px-3 py-2">
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {a.title}
                      </a>
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {a.purchaser ? (
                        <Link
                          href={`${SHANGJI_BASE_PATH}/flywheel?seed=${encodeURIComponent(a.purchaser)}`}
                          title="点击飞轮反查该采购单位"
                          className="text-blue-700 underline decoration-dotted hover:text-blue-900"
                        >
                          {a.purchaser}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {a.winner ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`${SHANGJI_BASE_PATH}/flywheel?seed=${encodeURIComponent(a.winner)}`}
                            title="点击飞轮反查该中标单位的其他中标与招标网站"
                            className="text-emerald-700 underline decoration-dotted hover:text-emerald-900"
                          >
                            {a.winner}
                          </Link>
                          <button
                            type="button"
                            disabled={tracked[a.winner]}
                            onClick={() => void saveToWinnerDb(a.winner!)}
                            className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                          >
                            {tracked[a.winner] ? "已入库" : "⭐跟踪"}
                          </button>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                      {a.amount ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                      {a.publishDate?.slice(0, 10) ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            <span>
              当前筛选共 {total} 条，第 {page} / {totalPages} 页
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => Math.max(1, p - 1));
                }}
                className="rounded border border-slate-300 bg-white px-3 py-1 hover:bg-slate-100 disabled:opacity-40"
              >
                上一页
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => {
                  setLoading(true);
                  setPage((p) => Math.min(totalPages, p + 1));
                }}
                className="rounded border border-slate-300 bg-white px-3 py-1 hover:bg-slate-100 disabled:opacity-40"
              >
                下一页
              </button>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
