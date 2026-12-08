"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      router.replace("/");
    } catch (err) {
      setError((err as Error).message || "登录失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F7F6] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E3E8E6] bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B7A75] text-base font-bold text-white">
            安樵
          </span>
          <div>
            <h1 className="text-lg font-semibold text-[#182523]">
              安樵 CRM · AI 商机工作台
            </h1>
            <p className="text-xs text-[#5A6D68]">
              对内销售系统 · 简报优先 · 客户反查与标讯找客
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-medium text-[#3B4E49]"
            >
              账号
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#D4DCDA] px-3.5 py-2.5 text-sm text-[#182523] focus:border-[#0B7A75] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-[#3B4E49]"
            >
              密码
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入登录密码"
              className="mt-1.5 w-full rounded-xl border border-[#D4DCDA] px-3.5 py-2.5 text-sm text-[#182523] focus:border-[#0B7A75] focus:outline-none"
            />
          </div>

          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#0B7A75] py-2.5 text-sm font-medium text-white hover:bg-[#065A56] disabled:opacity-50"
          >
            {submitting ? "正在登录..." : "进入商机工作台"}
          </button>
        </form>
      </div>
    </div>
  );
}
