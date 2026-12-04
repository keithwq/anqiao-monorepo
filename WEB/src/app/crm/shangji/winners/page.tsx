"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SHANGJI_BASE_PATH, shangjiApi } from "@/lib/shangji/auth-constants";
import {
  CONTACT_TYPE_LABEL,
  PRESET_WINNER_TAGS,
} from "@/lib/shangji/winner-constants";

interface WinnerContact {
  type: "mobile" | "phone" | "email" | "website" | "address" | "person";
  value: string;
  label?: string;
  source: string;
  updatedAt: string;
}

interface TrackedWinnerItem {
  id: string;
  name: string;
  normalizedName: string;
  tags: string[];
  autoScan: boolean;
  scanIntervalDays: number;
  contacts: WinnerContact[];
  notes: string | null;
  regions: string[];
  winCount: number;
  lastScannedAt: string | null;
  lastScanStatus: string | null;
}

export default function WinnersPage() {
  const router = useRouter();
  const [items, setItems] = useState<TrackedWinnerItem[]>([]);
  const [tagCounts, setTagCounts] = useState<Record<string, number>>({});
  const [autoScanCount, setAutoScanCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [autoScanOnly, setAutoScanOnly] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // 新增中标单位表单
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTag, setNewTag] = useState<string>(PRESET_WINNER_TAGS[0]);
  const [newNotes, setNewNotes] = useState("");

  // 每张卡片的自定义标签输入 / 手动联系方式表单 / 备注编辑
  const [customTagInput, setCustomTagInput] = useState<Record<string, string>>(
    {},
  );
  const [addingContactFor, setAddingContactFor] = useState<string | null>(null);
  const [contactType, setContactType] =
    useState<WinnerContact["type"]>("mobile");
  const [contactValue, setContactValue] = useState("");
  const [contactLabel, setContactLabel] = useState("");
  const [editingNoteFor, setEditingNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const fetchWinners = useCallback(async () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (selectedTag) params.set("tag", selectedTag);
    if (autoScanOnly) params.set("autoScan", "true");
    const res = await fetch(shangjiApi(`/winners?${params}`));
    if (res.status === 401) {
      router.push(`${SHANGJI_BASE_PATH}/login`);
      return null;
    }
    const data = (await res.json()) as {
      items?: TrackedWinnerItem[];
      tagCounts?: Record<string, number>;
      autoScanCount?: number;
    };
    return {
      items: data.items ?? [],
      tagCounts: data.tagCounts ?? {},
      autoScanCount: data.autoScanCount ?? 0,
    };
  }, [autoScanOnly, query, router, selectedTag]);

  useEffect(() => {
    let active = true;
    fetchWinners().then((data) => {
      if (!active || !data) return;
      setItems(data.items);
      setTagCounts(data.tagCounts);
      setAutoScanCount(data.autoScanCount);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchWinners]);

  async function reload() {
    const data = await fetchWinners();
    if (!data) return;
    setItems(data.items);
    setTagCounts(data.tagCounts);
    setAutoScanCount(data.autoScanCount);
  }

  async function syncFromAnnouncements() {
    setBusyId("sync");
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/winners"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync_from_announcements" }),
      });
      const data = (await res.json()) as {
        added?: number;
        updated?: number;
        total?: number;
      };
      setMessage(
        `✓ 已从公告库同步中标单位：新增 ${data.added ?? 0} 家，更新 ${data.updated ?? 0} 家，当前库内共 ${data.total ?? 0} 家。给重点集成商打上标签即自动纳入定期扫描！`,
      );
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function scanAllTracked() {
    setBusyId("scan_batch");
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/winners"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "scan_batch", dueOnly: false }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      setMessage(data.error ? `扫描失败：${data.error}` : `✓ ${data.message}`);
    } finally {
      setBusyId(null);
    }
  }

  async function addWinner(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("add");
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/winners"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          tags: newTag ? [newTag] : [],
          autoScan: true,
          notes: newNotes.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMessage(`录入失败：${data.error || "参数错误"}`);
        return;
      }
      setNewName("");
      setNewNotes("");
      setShowAdd(false);
      setMessage("✓ 已录入中标单位并开启定期扫描");
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function toggleTag(w: TrackedWinnerItem, tag: string) {
    const has = w.tags.includes(tag);
    const nextTags = has ? w.tags.filter((t) => t !== tag) : [...w.tags, tag];
    // 打上标签时自动开启定期扫描，便于系统定期追踪
    const nextAutoScan = !has ? true : w.autoScan;
    const res = await fetch(shangjiApi("/winners"), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: w.id,
        tags: nextTags,
        autoScan: nextAutoScan,
      }),
    });
    if (res.ok) await reload();
  }

  async function addCustomTag(w: TrackedWinnerItem) {
    const raw = (customTagInput[w.id] ?? "").trim();
    if (!raw) return;
    setCustomTagInput((prev) => ({ ...prev, [w.id]: "" }));
    if (w.tags.includes(raw)) return;
    await toggleTag(w, raw);
  }

  async function updateScanSettings(
    w: TrackedWinnerItem,
    patch: { autoScan?: boolean; scanIntervalDays?: number },
  ) {
    const res = await fetch(shangjiApi("/winners"), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: w.id, ...patch }),
    });
    if (res.ok) await reload();
  }

  async function scanOne(w: TrackedWinnerItem) {
    setBusyId(`scan:${w.id}`);
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/winners"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "scan_one", id: w.id }),
      });
      const data = (await res.json()) as { status?: string; error?: string };
      setMessage(
        data.error
          ? `扫描「${w.name}」失败：${data.error}`
          : `✓ 「${w.name}」${data.status}`,
      );
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function collectContacts(w: TrackedWinnerItem) {
    setBusyId(`contact:${w.id}`);
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/winners"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "collect_contacts", id: w.id }),
      });
      const data = (await res.json()) as {
        contacts?: WinnerContact[];
        added?: number;
        error?: string;
      };
      setMessage(
        data.error
          ? `搜集失败：${data.error}`
          : `✓ 「${w.name}」联系方式搜集完成：共 ${data.contacts?.length ?? 0} 条（新增 +${data.added ?? 0}）`,
      );
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function saveManualContact(w: TrackedWinnerItem) {
    const val = contactValue.trim();
    if (!val) return;
    const next: WinnerContact[] = [
      ...w.contacts,
      {
        type: contactType,
        value: val,
        label: contactLabel.trim() || undefined,
        source: "手动录入",
        updatedAt: new Date().toISOString().slice(0, 10),
      },
    ];
    const res = await fetch(shangjiApi("/winners"), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: w.id, contacts: next }),
    });
    if (res.ok) {
      setAddingContactFor(null);
      setContactValue("");
      setContactLabel("");
      await reload();
    }
  }

  async function removeContact(w: TrackedWinnerItem, idx: number) {
    const next = w.contacts.filter((_, i) => i !== idx);
    const res = await fetch(shangjiApi("/winners"), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: w.id, contacts: next }),
    });
    if (res.ok) await reload();
  }

  async function saveNotes(w: TrackedWinnerItem) {
    const res = await fetch(shangjiApi("/winners"), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: w.id, notes: noteDraft.trim() || null }),
    });
    if (res.ok) {
      setEditingNoteFor(null);
      await reload();
    }
  }

  async function deleteWinner(w: TrackedWinnerItem) {
    if (!window.confirm(`确认从「中标单位库」移除「${w.name}」吗？`)) return;
    await fetch(shangjiApi(`/winners?id=${encodeURIComponent(w.id)}`), {
      method: "DELETE",
    });
    await reload();
  }

  const allTags = Array.from(
    new Set([...PRESET_WINNER_TAGS, ...Object.keys(tagCounts)]),
  );

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="flex flex-wrap items-center gap-2">
        <div>
          <h1 className="text-xl font-bold">
            中标单位库（共 {items.length} 家 · 已开启定期扫描 {autoScanCount}{" "}
            家）
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            保存并管理养老行业中标集成商/代理商：给重点单位打上标签（如「养老智能化集成商」）即自动开启定期扫描（每日凌晨自动扫描到期单位最新中标并搜集公开联系方式）。
          </p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-100"
          >
            {showAdd ? "收起表单" : "+ 手动录入"}
          </button>
          <button
            type="button"
            onClick={syncFromAnnouncements}
            disabled={busyId !== null}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-100 disabled:opacity-50"
          >
            {busyId === "sync" ? "同步中..." : "从公告库同步中标单位"}
          </button>
          <button
            type="button"
            onClick={scanAllTracked}
            disabled={busyId !== null || autoScanCount === 0}
            className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {busyId === "scan_batch"
              ? "启动中..."
              : `立即扫描定期跟踪单位 (${autoScanCount})`}
          </button>
        </div>
      </div>

      {message && (
        <p className="mt-4 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {message}
        </p>
      )}

      {showAdd && (
        <form
          onSubmit={addWinner}
          className="mt-4 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-3"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600">
              中标单位名称
            </label>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="如：江苏居家乐健康产业有限公司"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              初始标签
            </label>
            <select
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">暂不打标</option>
              {PRESET_WINNER_TAGS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">
              备注（可选）
            </label>
            <input
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="如：专注苏州养老院智能化改造"
              className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-100"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={busyId === "add"}
              className="rounded bg-slate-900 px-4 py-1.5 text-sm text-white hover:bg-slate-800 disabled:opacity-50"
            >
              保存并开启定期扫描
            </button>
          </div>
        </form>
      )}

      {/* 搜索与标签筛选栏 */}
      <div className="mt-4 space-y-2.5 rounded-lg border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="按中标单位名称或备注搜索..."
            className="min-w-[220px] flex-1 rounded border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          />
          <label className="flex cursor-pointer items-center gap-1.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={autoScanOnly}
              onChange={(e) => setAutoScanOnly(e.target.checked)}
              className="rounded border-slate-300"
            />
            只看开启定期扫描的单位
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400">按标签筛选：</span>
          <button
            type="button"
            onClick={() => setSelectedTag("")}
            className={`rounded-full px-2.5 py-1 ${
              selectedTag === ""
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            全部
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(selectedTag === tag ? "" : tag)}
              className={`rounded-full px-2.5 py-1 ${
                selectedTag === tag
                  ? "bg-emerald-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {tag}
              {tagCounts[tag] ? ` (${tagCounts[tag]})` : ""}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-slate-500">加载中...</p>
      ) : items.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">
          暂无符合条件的中标单位。点击右上角「从公告库同步中标单位」可一键导入当前公告库中的全部中标公司。
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          {items.map((w) => (
            <div
              key={w.id}
              className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs"
            >
              {/* 顶部信息与核心操作 */}
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">{w.name}</h3>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                  关联中标 {w.winCount} 条
                </span>
                {w.regions.slice(0, 3).map((r) => (
                  <span
                    key={r}
                    className="rounded border border-slate-200 px-1.5 py-0.5 text-xs text-slate-500"
                  >
                    {r}
                  </span>
                ))}

                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <label className="flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs">
                    <input
                      type="checkbox"
                      checked={w.autoScan}
                      onChange={(e) =>
                        void updateScanSettings(w, {
                          autoScan: e.target.checked,
                        })
                      }
                    />
                    <span
                      className={
                        w.autoScan
                          ? "font-medium text-emerald-700"
                          : "text-slate-500"
                      }
                    >
                      定期扫描
                    </span>
                  </label>
                  {w.autoScan && (
                    <select
                      value={w.scanIntervalDays}
                      onChange={(e) =>
                        void updateScanSettings(w, {
                          scanIntervalDays: Number(e.target.value),
                        })
                      }
                      className="rounded border border-slate-200 px-1.5 py-1 text-xs text-slate-600"
                    >
                      <option value={1}>每 1 天</option>
                      <option value={3}>每 3 天</option>
                      <option value={7}>每 7 天</option>
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => void scanOne(w)}
                    disabled={busyId !== null}
                    className="rounded bg-slate-900 px-2.5 py-1 text-xs text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {busyId === `scan:${w.id}`
                      ? "扫描中..."
                      : "立即扫描(中标+联系方式)"}
                  </button>
                  <Link
                    href={`${SHANGJI_BASE_PATH}/flywheel?seed=${encodeURIComponent(w.name)}`}
                    className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs text-blue-700 hover:bg-blue-100"
                  >
                    飞轮反查 →
                  </Link>
                  <button
                    type="button"
                    onClick={() => void deleteWinner(w)}
                    className="rounded border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    删除
                  </button>
                </div>
              </div>

              {/* 标签打标区（一键勾选/取消 + 自定义标签） */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-slate-400">标签：</span>
                {PRESET_WINNER_TAGS.map((tag) => {
                  const active = w.tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => void toggleTag(w, tag)}
                      className={`rounded-full px-2.5 py-0.5 transition-colors ${
                        active
                          ? "bg-emerald-600 text-white"
                          : "border border-slate-200 bg-white text-slate-500 hover:border-emerald-400 hover:text-emerald-700"
                      }`}
                    >
                      {active ? `✓ ${tag}` : `+ ${tag}`}
                    </button>
                  );
                })}
                {w.tags
                  .filter(
                    (t) =>
                      !(PRESET_WINNER_TAGS as readonly string[]).includes(t),
                  )
                  .map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => void toggleTag(w, tag)}
                      className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-white hover:bg-indigo-700"
                      title="点击移除该自定义标签"
                    >
                      ✓ {tag} ×
                    </button>
                  ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void addCustomTag(w);
                  }}
                  className="inline-flex items-center gap-1"
                >
                  <input
                    value={customTagInput[w.id] ?? ""}
                    onChange={(e) =>
                      setCustomTagInput((prev) => ({
                        ...prev,
                        [w.id]: e.target.value,
                      }))
                    }
                    placeholder="自定义标签回车"
                    className="w-28 rounded border border-slate-200 px-2 py-0.5 text-xs focus:border-slate-500 focus:outline-none"
                  />
                </form>
              </div>

              {/* 联系方式区 */}
              <div className="mt-3 rounded border border-slate-100 bg-slate-50 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    联系方式（{w.contacts.length} 条）
                  </span>
                  <button
                    type="button"
                    onClick={() => void collectContacts(w)}
                    disabled={busyId !== null}
                    className="rounded border border-emerald-300 bg-white px-2 py-0.5 text-xs text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    {busyId === `contact:${w.id}`
                      ? "全网搜集中..."
                      : "🔍 自动搜集联系方式"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAddingContactFor(
                        addingContactFor === w.id ? null : w.id,
                      )
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-100"
                  >
                    + 手动补充
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingNoteFor === w.id) {
                        setEditingNoteFor(null);
                      } else {
                        setEditingNoteFor(w.id);
                        setNoteDraft(w.notes ?? "");
                      }
                    }}
                    className="ml-auto text-xs text-slate-500 hover:text-slate-800 hover:underline"
                  >
                    {w.notes ? "编辑备注" : "+ 添加备注"}
                  </button>
                </div>

                {w.contacts.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">
                    暂未采集到联系方式，点击「🔍
                    自动搜集联系方式」可从公告原文与全网公开信息自动提取。
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {w.contacts.map((c, idx) => (
                      <div
                        key={`${c.type}-${c.value}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs"
                      >
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">
                          {c.label || CONTACT_TYPE_LABEL[c.type] || c.type}
                        </span>
                        {c.type === "website" ? (
                          <a
                            href={
                              c.value.startsWith("http")
                                ? c.value
                                : `https://${c.value}`
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-blue-700 hover:underline"
                          >
                            {c.value}
                          </a>
                        ) : c.type === "email" ? (
                          <a
                            href={`mailto:${c.value}`}
                            className="font-medium text-blue-700 hover:underline"
                          >
                            {c.value}
                          </a>
                        ) : c.type === "mobile" || c.type === "phone" ? (
                          <a
                            href={`tel:${c.value}`}
                            className="font-mono font-medium text-slate-900 hover:text-blue-700"
                          >
                            {c.value}
                          </a>
                        ) : (
                          <span className="text-slate-800">{c.value}</span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          [{c.source}]
                        </span>
                        <button
                          type="button"
                          onClick={() => void removeContact(w, idx)}
                          className="ml-0.5 text-slate-300 hover:text-red-500"
                          title="删除该联系方式"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {addingContactFor === w.id && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2.5 text-xs">
                    <select
                      value={contactType}
                      onChange={(e) =>
                        setContactType(e.target.value as WinnerContact["type"])
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1"
                    >
                      <option value="mobile">手机</option>
                      <option value="phone">座机</option>
                      <option value="person">联系人</option>
                      <option value="email">邮箱</option>
                      <option value="website">官网</option>
                      <option value="address">地址</option>
                    </select>
                    <input
                      value={contactValue}
                      onChange={(e) => setContactValue(e.target.value)}
                      placeholder="联系方式内容"
                      className="min-w-[180px] flex-1 rounded border border-slate-300 bg-white px-2 py-1"
                    />
                    <input
                      value={contactLabel}
                      onChange={(e) => setContactLabel(e.target.value)}
                      placeholder="说明（如：王经理）"
                      className="w-32 rounded border border-slate-300 bg-white px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => void saveManualContact(w)}
                      className="rounded bg-slate-900 px-3 py-1 text-white"
                    >
                      保存
                    </button>
                  </div>
                )}

                {w.notes && editingNoteFor !== w.id && (
                  <p className="mt-2 text-xs text-slate-600">
                    <span className="font-medium text-slate-500">备注：</span>
                    {w.notes}
                  </p>
                )}

                {editingNoteFor === w.id && (
                  <div className="mt-2 flex gap-2 border-t border-slate-200 pt-2 text-xs">
                    <input
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="填写跟进备注或集成商画像..."
                      className="flex-1 rounded border border-slate-300 bg-white px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => void saveNotes(w)}
                      className="rounded bg-slate-900 px-3 py-1 text-white"
                    >
                      保存备注
                    </button>
                  </div>
                )}
              </div>

              {/* 最近扫描状态 */}
              <p className="mt-2 text-xs text-slate-400">
                最近扫描：
                {w.lastScannedAt
                  ? new Date(w.lastScannedAt).toLocaleString("zh-CN")
                  : "尚未扫描"}{" "}
                · {w.lastScanStatus ?? "—"}
              </p>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
