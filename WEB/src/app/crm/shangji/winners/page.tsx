"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { SHANGJI_BASE_PATH, shangjiApi } from "@/lib/shangji/auth-constants";
import {
  CONTACT_TYPE_LABEL,
  PRESET_WINNER_TAGS,
} from "@/lib/shangji/winner-constants";
import {
  KEYWORD_PRESET_GROUPS,
  parseKeywordList,
} from "@/lib/shangji/search-presets";

interface WinnerContact {
  type: "mobile" | "phone" | "email" | "website" | "address" | "person";
  value: string;
  label?: string;
  source: string;
  updatedAt: string;
}

interface WinnerProjectItem {
  id: string;
  title: string;
  purchaser: string | null;
  amount: string | null;
  publishDate: string | null;
  region: string | null;
  url: string;
  sourceKind: "gov" | "commercial" | "other";
  sourceLabel: string;
  officialSearchUrl: string;
}

interface TrackedWinnerItem {
  id: string;
  name: string;
  normalizedName: string;
  tags: string[];
  autoScan: boolean;
  scanIntervalDays: number;
  contacts: WinnerContact[];
  hasPhone: boolean;
  notes: string | null;
  regions: string[];
  winCount: number;
  projects: WinnerProjectItem[];
  lastScannedAt: string | null;
  lastScanStatus: string | null;
}

interface AnnouncementAIBrief {
  oneLineSummary: string;
  projectType: string;
  budgetOrAmount: string | null;
  keyDates: string | null;
  purchaserInfo: {
    name: string | null;
    contactPerson: string | null;
    phone: string | null;
  };
  winnerInfo: {
    name: string | null;
    contactPerson: string | null;
    phone: string | null;
    address: string | null;
  };
  coreRequirements: string[];
  anqiaoFit: "高" | "中" | "低";
  actionAdvice: string;
}

const BUILD_COMBOS = [
  { label: "长护险中标库", tag: "长护险", keywords: ["长期护理险", "长护险", "长期护理保险"] },
  { label: "毫米波雷达/跌倒监测", tag: "毫米波雷达", keywords: ["毫米波雷达", "跌倒监测", "跌倒报警", "睡眠监测"] },
  { label: "适老化改造集成商", tag: "适老化改造", keywords: ["适老化改造", "居家养老", "适老化"] },
  { label: "智慧养老平台/院方", tag: "智慧养老", keywords: ["智慧养老", "养老院", "护理院", "养老平台"] },
];

export default function WinnersPage() {
  const router = useRouter();
  const [items, setItems] = useState<TrackedWinnerItem[]>([]);
  const [tagCounts, setTagCounts] = useState<Record<string, number>>({});
  const [allTotal, setAllTotal] = useState(0);
  const [withPhoneCount, setWithPhoneCount] = useState(0);
  const [autoScanCount, setAutoScanCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [autoScanOnly, setAutoScanOnly] = useState(false);
  const [hasPhoneOnly, setHasPhoneOnly] = useState(false);

  // 按关键词一键建库面板状态
  const [buildKeywords, setBuildKeywords] = useState<string[]>([
    "长期护理险",
    "长护险",
    "长期护理保险",
  ]);
  const [buildInput, setBuildInput] = useState("");
  const [buildTagName, setBuildTagName] = useState("长护险");
  const [builderExpanded, setBuilderExpanded] = useState(true);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [expandedProjects, setExpandedProjects] = useState<Record<string, boolean>>({});

  // AI 公告简报弹窗
  const [briefTitle, setBriefTitle] = useState<string>("");
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefData, setBriefData] = useState<AnnouncementAIBrief | null>(null);

  // 新增中标单位表单
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTag, setNewTag] = useState<string>(PRESET_WINNER_TAGS[0]);
  const [newNotes, setNewNotes] = useState("");

  // 每张卡片的自定义标签 / 手动联系方式 / 备注编辑
  const [customTagInput, setCustomTagInput] = useState<Record<string, string>>({});
  const [addingContactFor, setAddingContactFor] = useState<string | null>(null);
  const [contactType, setContactType] = useState<WinnerContact["type"]>("mobile");
  const [contactValue, setContactValue] = useState("");
  const [contactLabel, setContactLabel] = useState("");
  const [editingNoteFor, setEditingNoteFor] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const mergedBuildKeywords = useMemo(() => {
    const extra = parseKeywordList(buildInput);
    return Array.from(new Set([...buildKeywords, ...extra])).slice(0, 12);
  }, [buildKeywords, buildInput]);

  const fetchWinners = useCallback(async () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (selectedTag) params.set("tag", selectedTag);
    if (autoScanOnly) params.set("autoScan", "true");
    if (hasPhoneOnly) params.set("hasPhone", "true");
    const res = await fetch(shangjiApi(`/winners?${params}`));
    if (res.status === 401) {
      router.push(`${SHANGJI_BASE_PATH}/login`);
      return null;
    }
    const data = (await res.json()) as {
      items?: TrackedWinnerItem[];
      tagCounts?: Record<string, number>;
      allTotal?: number;
      withPhoneCount?: number;
      autoScanCount?: number;
    };
    return {
      items: data.items ?? [],
      tagCounts: data.tagCounts ?? {},
      allTotal: data.allTotal ?? 0,
      withPhoneCount: data.withPhoneCount ?? 0,
      autoScanCount: data.autoScanCount ?? 0,
    };
  }, [autoScanOnly, hasPhoneOnly, query, router, selectedTag]);

  useEffect(() => {
    let active = true;
    fetchWinners().then((data) => {
      if (!active || !data) return;
      setItems(data.items);
      setTagCounts(data.tagCounts);
      setAllTotal(data.allTotal);
      setWithPhoneCount(data.withPhoneCount);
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
    setAllTotal(data.allTotal);
    setWithPhoneCount(data.withPhoneCount);
    setAutoScanCount(data.autoScanCount);
  }

  function toggleBuildKw(kw: string) {
    setBuildKeywords((prev) =>
      prev.includes(kw) ? prev.filter((x) => x !== kw) : [...prev, kw],
    );
  }

  async function buildByKeywords() {
    if (mergedBuildKeywords.length === 0) {
      setMessage("请先点选或输入至少 1 个关键词（例如：长期护理险、长护险）");
      return;
    }
    setBusyId("build_kw");
    setMessage(null);
    try {
      const tagToUse = buildTagName.trim() || mergedBuildKeywords[0];
      const res = await fetch(shangjiApi("/winners"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "build_by_keywords",
          keywords: mergedBuildKeywords,
          tagName: tagToUse,
          autoCollectContacts: true,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        tag?: string;
        matchedAnnouncements?: number;
        rescuedWinners?: number;
        winnersFound?: number;
        added?: number;
        updated?: number;
        contactsUpdatedNow?: number;
        backgroundContactsQueued?: number;
      };
      if (!res.ok) {
        setMessage(`建库失败：${data.error || "请稍后重试"}`);
        return;
      }
      setSelectedTag(data.tag || tagToUse);
      setMessage(
        `✓ 已按「${mergedBuildKeywords.join(" / ")}」生成【${data.tag}】中标单位库：扫描命中 ${data.matchedAnnouncements ?? 0} 条中标公告（AI 补抽 ${data.rescuedWinners ?? 0} 条），汇总中标单位 ${data.winnersFound ?? 0} 家（新增 ${data.added ?? 0} / 更新 ${data.updated ?? 0}），已即时采集电话与 AI 画像 ${data.contactsUpdatedNow ?? 0} 家${data.backgroundContactsQueued ? `，另有 ${data.backgroundContactsQueued} 家正在后台持续补采电话` : ""}。`,
      );
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function batchCollectPhones() {
    setBusyId("batch_phones");
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/winners"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "collect_contacts_batch",
          tag: selectedTag || undefined,
        }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      setMessage(data.error ? `采集失败：${data.error}` : `✓ ${data.message}`);
    } finally {
      setBusyId(null);
    }
  }

  async function runAIProfile(w: TrackedWinnerItem) {
    setBusyId(`ai:${w.id}`);
    setMessage(null);
    try {
      const res = await fetch(shangjiApi("/winners"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ai_profile", id: w.id }),
      });
      const data = (await res.json()) as {
        error?: string;
        profile?: { formattedNotes: string };
      };
      if (!res.ok) {
        setMessage(`AI 提炼失败：${data.error || "请重试"}`);
        return;
      }
      setMessage(`✓ AI 大模型已完成「${w.name}」的业务画像与切入建议提炼`);
      await reload();
    } finally {
      setBusyId(null);
    }
  }

  async function analyzeProjectWithAI(p: WinnerProjectItem) {
    setBriefTitle(p.title);
    setBriefData(null);
    setBriefLoading(true);
    try {
      const res = await fetch(shangjiApi(`/announcements/${p.id}/analyze`), {
        method: "POST",
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as {
        brief?: AnnouncementAIBrief;
        error?: string;
      };
      if (res.ok && data.brief) {
        setBriefData(data.brief);
      } else {
        setMessage(`AI 提炼失败：${data.error || "请稍后重试"}`);
        setBriefTitle("");
      }
    } finally {
      setBriefLoading(false);
    }
  }

  function exportCsv() {
    const params = new URLSearchParams({ format: "csv" });
    if (query.trim()) params.set("q", query.trim());
    if (selectedTag) params.set("tag", selectedTag);
    if (autoScanOnly) params.set("autoScan", "true");
    if (hasPhoneOnly) params.set("hasPhone", "true");
    window.open(shangjiApi(`/winners?${params}`), "_blank");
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
    new Set([...Object.keys(tagCounts), ...PRESET_WINNER_TAGS]),
  );

  return (
    <main className="mx-auto max-w-6xl p-6">
      {/* 顶部标题与导出/批处理操作 */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            中标单位成果库（共 {allTotal} 家 · 已有电话 {withPhoneCount} 家 · 定期跟踪{" "}
            {autoScanCount} 家）
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            直接交付可直接打单的「中标单位 + 联系电话 + 中标项目明细 + AI 商机画像」，告别啃原始公告材料。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
          >
            📥 导出 Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => void batchCollectPhones()}
            disabled={busyId !== null}
            className="rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-50"
          >
            {busyId === "batch_phones" ? "启动中..." : "📞 批量补采缺电话单位"}
          </button>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs hover:bg-slate-100"
          >
            {showAdd ? "收起录入" : "+ 手动录入"}
          </button>
          <button
            type="button"
            onClick={() => void scanAllTracked()}
            disabled={busyId !== null || autoScanCount === 0}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {busyId === "scan_batch"
              ? "扫描中..."
              : `定期跟踪扫描 (${autoScanCount})`}
          </button>
        </div>
      </div>

      {/* 核心引擎：按指定关键词一键构建中标单位库 */}
      <section className="mt-4 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/70 via-white to-emerald-50/40 p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              🎯 按指定关键词一键生成中标单位库（AI 自动提炼中标方 + 深采电话 + 生成画像）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              点选常用词或输入自定义关键词，系统自动穿透公告正文与 PDF/Word 附件汇总所有中标公司，直接交付电话与中标项目清单。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBuilderExpanded((v) => !v)}
            className="text-xs text-slate-500 hover:text-slate-900"
          >
            {builderExpanded ? "收起建库面板 ▲" : "展开建库面板 ▼"}
          </button>
        </div>

        {builderExpanded && (
          <div className="mt-3 space-y-3">
            {/* 一键场景组合 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500">
                一键选词组合：
              </span>
              {BUILD_COMBOS.map((combo) => (
                <button
                  key={combo.label}
                  type="button"
                  onClick={() => {
                    setBuildKeywords(combo.keywords);
                    setBuildTagName(combo.tag);
                    setBuildInput("");
                  }}
                  className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                >
                  ⚡ {combo.label}
                </button>
              ))}
            </div>

            {/* 常用关键词点选 */}
            <div className="space-y-1.5">
              {KEYWORD_PRESET_GROUPS.map((g) => (
                <div key={g.label} className="flex flex-wrap items-center gap-1.5">
                  <span className="w-28 shrink-0 text-[11px] font-medium text-slate-500">
                    {g.label}
                  </span>
                  <div className="flex flex-1 flex-wrap gap-1">
                    {g.keywords.map((kw) => {
                      const active = buildKeywords.includes(kw);
                      return (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => toggleBuildKw(kw)}
                          className={`rounded-full border px-2 py-0.5 text-[11px] transition ${
                            active
                              ? "border-indigo-700 bg-indigo-700 text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:border-indigo-400"
                          }`}
                        >
                          {active ? `✓ ${kw}` : kw}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* 自由关键词 + 归类标签 + 一键执行 */}
            <div className="flex flex-wrap items-center gap-2 border-t border-indigo-100 pt-2.5">
              <input
                value={buildInput}
                onChange={(e) => setBuildInput(e.target.value)}
                placeholder="追加自定义关键词（空格或逗号分隔）"
                className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-700 focus:outline-none"
              />
              <input
                value={buildTagName}
                onChange={(e) => setBuildTagName(e.target.value)}
                placeholder="生成标签名（如：长护险）"
                className="w-40 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-700 focus:outline-none"
              />
              <button
                type="button"
                disabled={busyId !== null || mergedBuildKeywords.length === 0}
                onClick={() => void buildByKeywords()}
                className="rounded-lg bg-indigo-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                {busyId === "build_kw"
                  ? "正在建库并采电话+AI画像..."
                  : `🚀 一键生成「${buildTagName.trim() || mergedBuildKeywords[0] || "指定词"}」中标单位库`}
              </button>
            </div>
          </div>
        )}
      </section>

      {message && (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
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

      {/* 成果库筛选栏 */}
      <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索中标单位名称 / 联系电话 / 中标项目 / 甲方单位..."
            className="min-w-[240px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          />
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-emerald-800">
            <input
              type="checkbox"
              checked={hasPhoneOnly}
              onChange={(e) => setHasPhoneOnly(e.target.checked)}
              className="rounded border-slate-300"
            />
            📞 只看已有电话 ({withPhoneCount})
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={autoScanOnly}
              onChange={(e) => setAutoScanOnly(e.target.checked)}
              className="rounded border-slate-300"
            />
            只看定期跟踪 ({autoScanCount})
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400">按关键词/行业标签筛选：</span>
          <button
            type="button"
            onClick={() => setSelectedTag("")}
            className={`rounded-full px-2.5 py-0.5 ${
              selectedTag === ""
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            全部 ({allTotal})
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(selectedTag === tag ? "" : tag)}
              className={`rounded-full px-2.5 py-0.5 ${
                selectedTag === tag
                  ? "bg-indigo-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {tag}
              {tagCounts[tag] ? ` (${tagCounts[tag]})` : ""}
            </button>
          ))}
        </div>
      </div>

      {/* 中标单位成果卡片列表 */}
      {loading ? (
        <p className="mt-6 text-sm text-slate-500">加载中...</p>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          暂无符合条件的中标单位。点上方「🚀 一键生成中标单位库」即可自动按指定关键词汇总出中标公司、联系电话与中标项目。
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {items.map((w) => {
            const showAllProj = expandedProjects[w.id] ?? false;
            const visibleProjects = showAllProj
              ? w.projects
              : w.projects.slice(0, 3);
            const phoneList = w.contacts.filter(
              (c) => c.type === "mobile" || c.type === "phone",
            );

            return (
              <article
                key={w.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs"
              >
                {/* 头部：单位名 + 电话速览 + 操作 */}
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    {w.name}
                  </h3>
                  <span className="rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-800">
                    中标 {Math.max(w.winCount, w.projects.length)} 项
                  </span>
                  {phoneList.length > 0 ? (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-800">
                      📞 {phoneList[0].value}
                      {phoneList.length > 1 ? ` +${phoneList.length - 1}` : ""}
                    </span>
                  ) : (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-400">
                      待采电话
                    </span>
                  )}
                  {w.regions.slice(0, 3).map((r) => (
                    <span
                      key={r}
                      className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-500"
                    >
                      {r}
                    </span>
                  ))}

                  <div className="ml-auto flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void runAIProfile(w)}
                      disabled={busyId !== null}
                      className="rounded border border-purple-300 bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-800 hover:bg-purple-100 disabled:opacity-50"
                    >
                      {busyId === `ai:${w.id}` ? "AI分析中..." : "✨ AI 提炼画像"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void collectContacts(w)}
                      disabled={busyId !== null}
                      className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                    >
                      {busyId === `contact:${w.id}` ? "采集中..." : "📞 采电话"}
                    </button>
                    <Link
                      href={`${SHANGJI_BASE_PATH}/flywheel?seed=${encodeURIComponent(w.name)}`}
                      className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs text-blue-700 hover:bg-blue-100"
                    >
                      🌐 飞轮扩源 →
                    </Link>
                    <button
                      type="button"
                      onClick={() => void scanOne(w)}
                      disabled={busyId !== null}
                      className="rounded bg-slate-900 px-2.5 py-1 text-xs text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {busyId === `scan:${w.id}` ? "扫描中..." : "全量刷新"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteWinner(w)}
                      className="rounded border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                    >
                      删
                    </button>
                  </div>
                </div>

                {/* AI 提炼画像与合作切入建议 */}
                {w.notes && editingNoteFor !== w.id && (
                  <div className="mt-2.5 rounded-lg border border-purple-100 bg-purple-50/60 px-3 py-2 text-xs leading-relaxed text-slate-800">
                    <div className="flex items-start justify-between gap-2">
                      <span>{w.notes}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteFor(w.id);
                          setNoteDraft(w.notes ?? "");
                        }}
                        className="shrink-0 text-[11px] text-purple-700 hover:underline"
                      >
                        编辑
                      </button>
                    </div>
                  </div>
                )}

                {editingNoteFor === w.id && (
                  <div className="mt-2 flex gap-2 text-xs">
                    <input
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="填写跟进备注或 AI 画像..."
                      className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => void saveNotes(w)}
                      className="rounded bg-slate-900 px-3 py-1 text-white"
                    >
                      保存
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingNoteFor(null)}
                      className="rounded border border-slate-200 px-2 py-1 text-slate-500"
                    >
                      取消
                    </button>
                  </div>
                )}

                {/* 联系方式完整区 */}
                <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-700">
                      联系方式（{w.contacts.length} 条）
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAddingContactFor(
                          addingContactFor === w.id ? null : w.id,
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100"
                    >
                      + 手动补充
                    </button>
                    <label className="ml-auto flex cursor-pointer items-center gap-1 text-[11px] text-slate-500">
                      <input
                        type="checkbox"
                        checked={w.autoScan}
                        onChange={(e) =>
                          void updateScanSettings(w, {
                            autoScan: e.target.checked,
                          })
                        }
                      />
                      定期自动追踪
                    </label>
                    {w.autoScan && (
                      <select
                        value={w.scanIntervalDays}
                        onChange={(e) =>
                          void updateScanSettings(w, {
                            scanIntervalDays: Number(e.target.value),
                          })
                        }
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] text-slate-600"
                      >
                        <option value={1}>每 1 天</option>
                        <option value={3}>每 3 天</option>
                        <option value={7}>每 7 天</option>
                      </select>
                    )}
                  </div>

                  {w.contacts.length === 0 ? (
                    <p className="mt-1.5 text-xs text-slate-400">
                      暂未采集到公开电话，点击右上角「📞 采电话」将穿透中标公告正文、PDF 附件与全网官网自动提取。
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
                              className="font-mono font-semibold text-emerald-800 hover:underline"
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
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-2 text-xs">
                      <select
                        value={contactType}
                        onChange={(e) =>
                          setContactType(
                            e.target.value as WinnerContact["type"],
                          )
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
                        placeholder="电话 / 姓名 / 网址"
                        className="min-w-[160px] flex-1 rounded border border-slate-300 bg-white px-2 py-1"
                      />
                      <input
                        value={contactLabel}
                        onChange={(e) => setContactLabel(e.target.value)}
                        placeholder="备注（如：项目负责人）"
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
                </div>

                {/* 中标项目明细清单（结构化直读 + 单项目 AI 提炼） */}
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      🏆 已关联中标项目（{w.projects.length} 项）
                    </span>
                    {w.projects.length > 3 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedProjects((prev) => ({
                            ...prev,
                            [w.id]: !showAllProj,
                          }))
                        }
                        className="text-indigo-700 hover:underline"
                      >
                        {showAllProj
                          ? "收起部分项目 ▲"
                          : `展开全部 ${w.projects.length} 项 ▼`}
                      </button>
                    )}
                  </div>
                  {visibleProjects.length === 0 ? (
                    <p className="mt-1 text-xs text-slate-400">
                      暂未挂载中标项目明细，点击「全量刷新」可自动反查该单位历次中标记录。
                    </p>
                  ) : (
                    <div className="mt-1.5 divide-y divide-slate-100 rounded-lg border border-slate-100 bg-white">
                      {visibleProjects.map((p) => (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-slate-50"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <a
                                href={
                                  p.sourceKind === "commercial"
                                    ? p.officialSearchUrl
                                    : p.url
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-blue-700 hover:underline"
                              >
                                {p.title}
                              </a>
                              {p.amount && (
                                <span className="rounded bg-amber-50 px-1.5 py-0.5 font-medium text-amber-800">
                                  {p.amount}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-slate-500">
                              <span>甲方：{p.purchaser ?? "未标注"}</span>
                              <span>{p.region ?? "全国"}</span>
                              <span>{p.publishDate ?? ""}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void analyzeProjectWithAI(p)}
                            className="shrink-0 rounded border border-purple-200 bg-purple-50 px-2 py-0.5 text-[11px] font-medium text-purple-800 hover:bg-purple-100"
                          >
                            ✨ AI 提炼要点
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 标签打标区 */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 text-xs">
                  <span className="text-slate-400">标签：</span>
                  {w.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => void toggleTag(w, tag)}
                      className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-white hover:bg-indigo-700"
                      title="点击移除该标签"
                    >
                      ✓ {tag} ×
                    </button>
                  ))}
                  {PRESET_WINNER_TAGS.filter((t) => !w.tags.includes(t))
                    .slice(0, 4)
                    .map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => void toggleTag(w, tag)}
                        className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-slate-500 hover:border-indigo-400 hover:text-indigo-700"
                      >
                        + {tag}
                      </button>
                    ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void addCustomTag(w);
                    }}
                    className="inline-flex items-center"
                  >
                    <input
                      value={customTagInput[w.id] ?? ""}
                      onChange={(e) =>
                        setCustomTagInput((prev) => ({
                          ...prev,
                          [w.id]: e.target.value,
                        }))
                      }
                      placeholder="+自定义标签回车"
                      className="w-28 rounded border border-slate-200 px-2 py-0.5 text-xs focus:border-slate-500 focus:outline-none"
                    />
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 单项目中标公告 AI 提炼简报弹窗 */}
      {(briefLoading || briefData) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => {
            setBriefData(null);
            setBriefLoading(false);
          }}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <span className="rounded bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-800">
                  ✨ AI 大模型情报提炼
                </span>
                <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                  {briefTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBriefData(null);
                  setBriefLoading(false);
                }}
                className="rounded border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100"
              >
                关闭
              </button>
            </div>

            {briefLoading || !briefData ? (
              <p className="py-10 text-center text-sm text-slate-500">
                AI 大模型正在阅读公告正文与附件并提炼关键情报，请稍候约 3~6 秒...
              </p>
            ) : (
              <div className="mt-4 space-y-3 text-sm">
                <div className="rounded-lg bg-indigo-50 p-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-indigo-700 px-2 py-0.5 text-white">
                      {briefData.projectType}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-semibold ${
                        briefData.anqiaoFit === "高"
                          ? "bg-emerald-600 text-white"
                          : briefData.anqiaoFit === "中"
                            ? "bg-amber-500 text-white"
                            : "bg-slate-400 text-white"
                      }`}
                    >
                      安樵产品匹配度：{briefData.anqiaoFit}
                    </span>
                    {briefData.budgetOrAmount && (
                      <span className="font-semibold text-amber-800">
                        金额：{briefData.budgetOrAmount}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 font-medium text-slate-900">
                    {briefData.oneLineSummary}
                  </p>
                  {briefData.keyDates && (
                    <p className="mt-1 text-xs text-slate-600">
                      关键时间：{briefData.keyDates}
                    </p>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 p-3 text-xs">
                    <div className="font-semibold text-blue-800">甲方（采购单位）</div>
                    <p className="mt-1 text-slate-800">
                      {briefData.purchaserInfo.name ?? "未披露"}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      联系人：{briefData.purchaserInfo.contactPerson ?? "—"} · 电话：
                      {briefData.purchaserInfo.phone ?? "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 text-xs">
                    <div className="font-semibold text-emerald-800">乙方（中标供应商）</div>
                    <p className="mt-1 text-slate-800">
                      {briefData.winnerInfo.name ?? "未披露"}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      联系人：{briefData.winnerInfo.contactPerson ?? "—"} · 电话：
                      {briefData.winnerInfo.phone ?? "—"}
                    </p>
                    {briefData.winnerInfo.address && (
                      <p className="mt-0.5 text-slate-500">
                        地址：{briefData.winnerInfo.address}
                      </p>
                    )}
                  </div>
                </div>

                {briefData.coreRequirements.length > 0 && (
                  <div className="rounded-lg border border-slate-200 p-3 text-xs">
                    <div className="font-semibold text-slate-800">
                      核心采购内容与关键参数要点
                    </div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                      {briefData.coreRequirements.map((req, idx) => (
                        <li key={idx}>{req}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                  <span className="font-semibold">💡 商机跟进建议：</span>
                  {briefData.actionAdvice}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
