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

export default function AnnouncementsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Announcement[]>([]);
  const [total, setTotal] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(true);
  const [tracked, setTracked] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);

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

  const fetchList = useCallback(
    async (kw: string) => {
      const params = new URLSearchParams({ pageSize: "50" });
      if (kw) params.set("keyword", kw);
      const res = await fetch(shangjiApi(`/announcements?${params}`));
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return null;
      }
      const data = (await res.json()) as {
        items?: Announcement[];
        total?: number;
      };
      return { items: data.items ?? [], total: data.total ?? 0 };
    },
    [router],
  );

  useEffect(() => {
    let active = true;
    fetchList(keyword).then((res) => {
      if (!active || res === null) return;
      setItems(res.items);
      setTotal(res.total);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchList, keyword]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetchList(keyword);
    if (res !== null) {
      setItems(res.items);
      setTotal(res.total);
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="flex items-baseline justify-between">
        <div>
          <h1 className="text-xl font-bold">公告库（共 {total} 条）</h1>
          <p className="mt-1 text-sm text-slate-500">
            点击任意「采购单位」或「中标单位」可直接进入飞轮全网反查其关联招标方与招标网站。
          </p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="mt-4 flex gap-2">
        <input
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="按标题搜索，如：养老、跌倒、适老化"
          className="flex-1 rounded border border-slate-300 bg-white px-3 py-2 focus:border-slate-900 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded bg-slate-900 px-4 py-2 text-white hover:bg-slate-800"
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
          暂无公告数据。可到「站点配置」执行抓取。
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white">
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
      )}
    </main>
  );
}
