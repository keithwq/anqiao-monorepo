"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SHANGJI_BASE_PATH, shangjiApi } from "@/lib/shangji/auth-constants";

const NAV = [
  { href: `${SHANGJI_BASE_PATH}/opportunities`, label: "商机看板" },
  { href: `${SHANGJI_BASE_PATH}/flywheel`, label: "飞轮反查" },
  { href: `${SHANGJI_BASE_PATH}/winners`, label: "中标单位库" },
  { href: `${SHANGJI_BASE_PATH}/announcements`, label: "公告库" },
  { href: `${SHANGJI_BASE_PATH}/sources`, label: "站点配置" },
];

export default function ClientNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [username, setUsername] = useState<string | null>(null);
  const [crawling, setCrawling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (pathname === `${SHANGJI_BASE_PATH}/login`) return;
    fetch(shangjiApi("/auth/me"))
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { user?: { username?: string } } | null) =>
        d?.user?.username ?? null,
      )
      .then(setUsername)
      .catch(() => setUsername(null));
  }, [pathname]);

  async function runCrawler() {
    setCrawling(true);
    setToast(null);
    try {
      const res = await fetch(shangjiApi("/crawler/run"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as { error?: string; message?: string };
      setToast(
        data.error ? `抓取失败：${data.error}` : data.message || "已开始抓取",
      );
      setTimeout(() => router.refresh(), 10000);
      setTimeout(() => setToast(null), 15000);
    } catch {
      setToast("抓取请求失败");
    } finally {
      setCrawling(false);
    }
  }

  async function logout() {
    await fetch(shangjiApi("/auth/logout"), { method: "POST" });
    router.push(`${SHANGJI_BASE_PATH}/login`);
    router.refresh();
  }

  if (pathname === `${SHANGJI_BASE_PATH}/login`) return null;

  return (
    <nav className="sticky top-0 z-10 flex items-center gap-1 border-b border-slate-200 bg-white px-4 py-2 text-slate-900">
      <Link
        href={`${SHANGJI_BASE_PATH}/opportunities`}
        className="mr-4 font-bold text-slate-900"
      >
        安樵商机
      </Link>
      {NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`rounded px-3 py-1.5 text-sm ${
            pathname === item.href
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          {item.label}
        </Link>
      ))}
      <div className="ml-auto flex items-center gap-3 text-sm text-slate-600">
        <Link
          href="/"
          className="rounded px-2 py-1 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          返回官网
        </Link>
        <button
          type="button"
          onClick={runCrawler}
          disabled={crawling}
          className="rounded bg-emerald-600 px-3 py-1.5 text-sm text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {crawling ? "启动中..." : "立即抓取"}
        </button>
        {username && <span>{username}</span>}
        <button
          type="button"
          onClick={logout}
          className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-100"
        >
          退出
        </button>
      </div>
      {toast && (
        <div className="fixed right-4 top-16 z-20 rounded bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
          {toast}
        </div>
      )}
    </nav>
  );
}
