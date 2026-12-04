"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SHANGJI_BASE_PATH, shangjiApi } from "@/lib/shangji/auth-constants";

interface Opp {
  id: string;
  title: string;
  type: string;
  seedUnitName: string | null;
  basis: string | null;
  status: string;
  createdAt: string;
  refAnnouncement: {
    title: string;
    url: string;
    purchaser: string | null;
    winner: string | null;
  } | null;
}

const STATUS_LABEL: Record<string, string> = {
  new: "新",
  跟进中: "跟进中",
  已归档: "已归档",
};

export default function OpportunitiesPage() {
  const router = useRouter();
  const [items, setItems] = useState<Opp[]>([]);
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchList = useCallback(async () => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (type) params.set("type", type);
    const res = await fetch(shangjiApi(`/opportunities?${params}`));
    if (res.status === 401) {
      router.push(`${SHANGJI_BASE_PATH}/login`);
      return null;
    }
    const data = (await res.json()) as { items?: Opp[] };
    return data.items ?? [];
  }, [router, status, type]);

  useEffect(() => {
    let active = true;
    fetchList().then((list) => {
      if (!active || list === null) return;
      setItems(list);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchList]);

  async function changeStatus(id: string, newStatus: string) {
    const res = await fetch(shangjiApi("/opportunities"), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: newStatus }),
    });
    if (res.status === 401) {
      router.push(`${SHANGJI_BASE_PATH}/login`);
      return;
    }
    setLoading(true);
    const list = await fetchList();
    if (list !== null) {
      setItems(list);
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="text-xl font-bold">商机看板</h1>

      <div className="mt-4 flex gap-2 text-sm">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded border border-slate-300 bg-white px-2 py-1.5"
        >
          <option value="">全部状态</option>
          <option value="new">新</option>
          <option value="跟进中">跟进中</option>
          <option value="已归档">已归档</option>
        </select>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded border border-slate-300 bg-white px-2 py-1.5"
        >
          <option value="">全部类型</option>
          <option value="存量扩项">存量扩项</option>
          <option value="增购信号">增购信号</option>
          <option value="渠道合作">渠道合作</option>
        </select>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">加载中...</p>
      ) : items.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">
          暂无商机。可到「飞轮反查」生成，或等抓取任务入库。
        </p>
      ) : (
        <div className="mt-6 space-y-3">
          {items.map((o) => (
            <div
              key={o.id}
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="flex items-center gap-2">
                <span className="rounded bg-slate-900 px-2 py-0.5 text-xs text-white">
                  {o.type}
                </span>
                <span className="rounded border border-slate-300 px-2 py-0.5 text-xs text-slate-600">
                  {STATUS_LABEL[o.status] ?? o.status}
                </span>
                {o.seedUnitName && (
                  <span className="text-sm text-slate-500">
                    种子：{o.seedUnitName}
                  </span>
                )}
                <select
                  value={o.status}
                  onChange={(e) => changeStatus(o.id, e.target.value)}
                  className="ml-auto rounded border border-slate-300 px-2 py-1 text-xs"
                >
                  <option value="new">新</option>
                  <option value="跟进中">跟进中</option>
                  <option value="已归档">已归档</option>
                </select>
              </div>
              <h3 className="mt-2 font-medium">{o.title}</h3>
              {o.basis && (
                <p className="mt-1 text-sm text-slate-600">{o.basis}</p>
              )}
              {o.refAnnouncement && (
                <a
                  href={o.refAnnouncement.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-sm text-blue-600 hover:underline"
                >
                  来源公告：{o.refAnnouncement.title}
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
