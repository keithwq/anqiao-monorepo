"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SHANGJI_BASE_PATH, shangjiApi } from "@/lib/shangji/auth-constants";

interface Source {
  id: string;
  name: string;
  region: string;
  type: string;
  enabled: boolean;
  listUrl: string;
  lastRunAt: string | null;
  lastStatus: string | null;
}

export default function SourcesPage() {
  const router = useRouter();
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  // 新增表单状态
  const [name, setName] = useState("");
  const [region, setRegion] = useState("江苏省");
  const [type, setType] = useState<"json_api" | "html">("html");
  const [listUrl, setListUrl] = useState("");
  const [linkSelector, setLinkSelector] = useState("a");
  const [submitting, setSubmitting] = useState(false);

  const fetchSources = useCallback(async () => {
    const res = await fetch(shangjiApi("/sources"));
    if (res.status === 401) {
      router.push(`${SHANGJI_BASE_PATH}/login`);
      return null;
    }
    const data = (await res.json()) as { sources?: Source[] };
    return data.sources ?? [];
  }, [router]);

  useEffect(() => {
    let active = true;
    fetchSources().then((list) => {
      if (!active || list === null) return;
      setSources(list);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchSources]);

  async function runCrawler(sourceId?: string) {
    setRunning(sourceId ?? "all");
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/crawler/run"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sourceId ? { sourceId } : {}),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as {
        error?: string;
        fail?: string;
        message?: string;
      };
      if (!res.ok || data.error || data.fail) {
        setMessage(`抓取失败：${data.error || data.fail || "未知错误"}`);
      } else {
        setMessage(`✓ ${data.message || "已开始抓取，请稍后刷新查看"}`);
      }
      const list = await fetchSources();
      if (list !== null) setSources(list);
    } catch {
      setMessage("抓取请求失败");
    } finally {
      setRunning(null);
    }
  }

  async function seedPresets() {
    setRunning("presets");
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/sources"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed_presets" }),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as {
        added?: number;
        updated?: number;
        total?: number;
        error?: string;
      };
      if (!res.ok) {
        setMessage(`导入失败：${data.error || "未知错误"}`);
      } else {
        setMessage(
          `✓ 已导入推荐站点：新增 ${data.added ?? 0} 个，修复 ${data.updated ?? 0} 个，当前共 ${data.total ?? 0} 个站点`,
        );
      }
      const list = await fetchSources();
      if (list !== null) setSources(list);
    } catch {
      setMessage("导入推荐站点失败");
    } finally {
      setRunning(null);
    }
  }

  async function addSource(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/sources"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          region: region.trim(),
          type,
          listUrl: listUrl.trim(),
          fields: { title: linkSelector || "a", url: linkSelector || "a" },
        }),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setMessage(`添加失败：${data.error || "参数错误"}`);
        return;
      }
      setName("");
      setListUrl("");
      setShowAdd(false);
      setMessage("✓ 已新增站点");
      const list = await fetchSources();
      if (list !== null) setSources(list);
    } catch {
      setMessage("添加站点请求失败");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleEnabled(s: Source) {
    const res = await fetch(shangjiApi("/sources"), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: s.id, enabled: !s.enabled }),
    });
    if (res.status === 401) {
      router.push(`${SHANGJI_BASE_PATH}/login`);
      return;
    }
    const list = await fetchSources();
    if (list !== null) setSources(list);
  }

  async function deleteSource(s: Source) {
    if (!window.confirm(`确认删除站点「${s.name}」吗？`)) return;
    const res = await fetch(
      shangjiApi(`/sources?id=${encodeURIComponent(s.id)}`),
      { method: "DELETE" },
    );
    if (res.status === 401) {
      router.push(`${SHANGJI_BASE_PATH}/login`);
      return;
    }
    const list = await fetchSources();
    if (list !== null) setSources(list);
  }

  const enabledCount = sources.filter((s) => s.enabled).length;

  return (
    <main className="mx-auto max-w-5xl p-6">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h1 className="text-xl font-bold">站点配置</h1>
          <p className="mt-1 text-sm text-slate-500">
            共 {sources.length} 个站点（已启用 {enabledCount} 个）。支持政采云
            JSON API、苏州政务接口、Bing 检索及静态 HTML 站点。
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-100"
          >
            {showAdd ? "收起表单" : "+ 新增站点"}
          </button>
          <button
            type="button"
            onClick={seedPresets}
            disabled={running !== null}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-100 disabled:opacity-50"
          >
            {running === "presets" ? "导入中..." : "一键补齐推荐站点"}
          </button>
          <button
            type="button"
            onClick={() => runCrawler()}
            disabled={running !== null}
            className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {running === "all" ? "抓取中..." : "立即抓取全部"}
          </button>
        </div>
      </div>

      {message && (
        <p className="mt-4 rounded bg-slate-100 px-3 py-2 text-sm text-slate-700">
          {message}
        </p>
      )}

      {showAdd && (
        <form
          onSubmit={addSource}
          className="mt-4 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600">
              站点名称
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="如：浙江省政府采购网 - 政府采购"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              所属地区/分类
            </label>
            <input
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              placeholder="如：江苏省/苏州市 或 全国/政策"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              抓取类型
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "json_api" | "html")}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="html">html（静态网页列表）</option>
              <option value="json_api">
                json_api（zcygov: / suzhou: / bing:）
              </option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              链接 CSS 选择器（仅 html 站点）
            </label>
            <input
              value={linkSelector}
              onChange={(e) => setLinkSelector(e.target.value)}
              placeholder="默认 a，如 a.artitlelist"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600">
              列表地址 / API 协议串
            </label>
            <input
              value={listUrl}
              onChange={(e) => setListUrl(e.target.value)}
              placeholder="https://... 或 zcygov:https://www.zfcg.sh.gov.cn|ZcyAnnouncement3001|养老,照护"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
              required
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-slate-900 px-4 py-1.5 text-sm text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? "保存中..." : "保存站点"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">加载中...</p>
      ) : sources.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">
          暂无站点源。可点击右上角「一键补齐推荐站点」快速导入。
        </p>
      ) : (
        <div className="mt-6 space-y-3">
          {sources.map((s) => (
            <div
              key={s.id}
              className="rounded-lg border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-medium">{s.name}</h3>
                <span className="rounded border border-slate-300 px-2 py-0.5 text-xs text-slate-600">
                  {s.region}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                  {s.type}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-xs ${
                    s.enabled
                      ? "bg-green-100 text-green-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {s.enabled ? "启用" : "停用"}
                </span>
                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleEnabled(s)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs hover:bg-slate-100"
                  >
                    {s.enabled ? "停用" : "启用"}
                  </button>
                  <button
                    type="button"
                    onClick={() => runCrawler(s.id)}
                    disabled={running !== null || !s.enabled}
                    className="rounded border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100 disabled:opacity-50"
                  >
                    {running === s.id ? "抓取中..." : "立即抓取"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSource(s)}
                    className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    删除
                  </button>
                </div>
              </div>
              <p className="mt-2 truncate text-xs text-slate-500">{s.listUrl}</p>
              <p className="mt-1 text-xs text-slate-500">
                最近抓取：
                {s.lastRunAt
                  ? new Date(s.lastRunAt).toLocaleString("zh-CN")
                  : "从未"}{" "}
                · {s.lastStatus ?? "—"}
              </p>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
