"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

interface CurrentUser {
  uid: string;
  username: string;
  displayName: string;
  role: string;
}

const NAV_ITEMS = [
  { href: "/", label: "今日早报", desc: "商机早报与异动" },
  { href: "/tenders", label: "标讯简报", desc: "招中标简报流" },
  { href: "/customers", label: "客户中心", desc: "录入反查与画像" },
  { href: "/settings", label: "系统配置", desc: "关键词与信源" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [checking, setChecking] = useState(true);

  const webUrl = process.env.NEXT_PUBLIC_WEB_URL || "";

  useEffect(() => {
    let mounted = true;
    apiFetch<{ user: CurrentUser }>("/api/auth/me")
      .then((res) => {
        if (mounted) {
          setUser(res.user);
          setChecking(false);
        }
      })
      .catch(() => {
        if (mounted) {
          setChecking(false);
          router.replace("/login");
        }
      });
    return () => {
      mounted = false;
    };
  }, [router]);

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F7F6] text-sm text-[#5A6D68]">
        正在加载安樵 CRM 工作台...
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7F6]">
      <header className="sticky top-0 z-30 border-b border-[#E3E8E6] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B7A75] text-sm font-bold text-white shadow-sm">
                安樵
              </span>
              <div className="leading-tight">
                <div className="text-sm font-semibold text-[#182523] group-hover:text-[#0B7A75]">
                  安樵 CRM · AI 商机台
                </div>
                <div className="text-[11px] text-[#5A6D68]">
                  简报优先 · 客户反查与标讯找客
                </div>
              </div>
            </Link>

            <nav aria-label="主导航" className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[#E9F5F4] text-[#065A56]"
                        : "text-[#425550] hover:bg-[#F2F5F4] hover:text-[#182523]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-sm">
            {webUrl ? (
              <a
                href={webUrl}
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[#DCE3E0] px-2.5 py-1.5 text-xs text-[#4B5E59] hover:border-[#0B7A75] hover:text-[#0B7A75]"
              >
                对外官网 ↗
              </a>
            ) : null}
            <span className="rounded-full bg-[#F2F5F4] px-3 py-1 text-xs font-medium text-[#2C3E3A]">
              {user.displayName}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg px-2.5 py-1.5 text-xs text-[#5A6D68] hover:bg-[#F2F5F4] hover:text-[#182523]"
            >
              退出
            </button>
          </div>
        </div>

        {/* 移动端二级导航条 */}
        <nav
          aria-label="移动端主导航"
          className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-[#EDF1EF] px-3 py-1.5"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium ${
                  active
                    ? "bg-[#E9F5F4] text-[#065A56]"
                    : "text-[#425550] hover:bg-[#F2F5F4]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
