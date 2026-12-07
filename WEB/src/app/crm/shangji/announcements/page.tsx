"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { SHANGJI_BASE_PATH, shangjiApi } from "@/lib/shangji/auth-constants";
import {
  KEYWORD_PRESET_GROUPS,
  parseKeywordList,
} from "@/lib/shangji/search-presets";

type SearchScope = "all" | "title" | "content" | "attachment";
type NoticeType = "all" | "bid" | "win";
type MatchMode = "or" | "and";

interface AttachmentMeta {
  name: string;
  url: string;
  ext: string;
  extracted?: boolean;
}

interface MatchSnippet {
  where: "正文" | "附件";
  keyword: string;
  text: string;
}

interface AnnouncementItem {
  id: string;
  title: string;
  url: string;
  sourceKind: "gov" | "commercial" | "other";
  sourceLabel: string;
  officialSearchUrl: string;
  purchaser: string | null;
  winner: string | null;
  amount: string | null;
  publishDate: string | null;
  region: string | null;
  isWinnerNotice: boolean;
  hasContent: boolean;
  attachments: AttachmentMeta[];
  attachmentStatus: "parsed" | "checked_empty" | "pending";
  attachmentChars: number;
  matchedKeywords: string[];
  hitIn: Array<"标题" | "单位" | "正文" | "附件">;
  snippets: MatchSnippet[];
}

interface AnnouncementDetail {
  id: string;
  title: string;
  url: string;
  region: string | null;
  publishDate: string | null;
  amount: string | null;
  purchaser: string | null;
  winner: string | null;
  content: string | null;
  attachments: AttachmentMeta[];
  attachmentText: string | null;
  sourceKind: "gov" | "commercial" | "other";
  sourceLabel: string;
  officialSearchUrl: string;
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

const PAGE_SIZE = 30;
const CUSTOM_KW_STORAGE_KEY = "anqiao_shangji_custom_keywords_v1";

const QUICK_COMBOS: Array<{ label: string; keywords: string[] }> = [
  {
    label: "长护险组合",
    keywords: ["长期护理险", "长护险", "长期护理保险"],
  },
  {
    label: "无感跌倒雷达组合",
    keywords: ["毫米波雷达", "跌倒监测", "跌倒报警", "睡眠监测"],
  },
  {
    label: "适老化改造组合",
    keywords: ["适老化改造", "居家养老", "智慧养老"],
  },
];

// 使用 useSyncExternalStore 读取 localStorage 中的自定义常用词，避免 SSR 水合不一致
const customKwListeners = new Set<() => void>();
function subscribeCustomKw(cb: () => void) {
  customKwListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === CUSTOM_KW_STORAGE_KEY) cb();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    customKwListeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}
function getCustomKwSnapshot(): string {
  if (typeof window === "undefined") return "[]";
  return window.localStorage.getItem(CUSTOM_KW_STORAGE_KEY) || "[]";
}
function saveCustomKeywordsToStorage(list: string[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CUSTOM_KW_STORAGE_KEY, JSON.stringify(list));
  for (const cb of customKwListeners) cb();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function HighlightText({
  text,
  keywords,
}: {
  text: string;
  keywords: string[];
}) {
  if (!text || keywords.length === 0) return <>{text}</>;
  const sorted = [...keywords]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (sorted.length === 0) return <>{text}</>;
  const regex = new RegExp(`(${sorted.map(escapeRegExp).join("|")})`, "gi");
  const parts = text.split(regex);
  return (
    <>
      {parts.map((part, idx) => {
        const isHit = sorted.some(
          (kw) => kw.toLowerCase() === part.toLowerCase(),
        );
        return isHit ? (
          <mark
            key={idx}
            className="rounded bg-amber-200 px-0.5 font-medium text-slate-900"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        );
      })}
    </>
  );
}

export default function AnnouncementsPage() {
  const router = useRouter();
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [allTotal, setAllTotal] = useState(0);
  const [winnerTotal, setWinnerTotal] = useState(0);
  const [bidTotal, setBidTotal] = useState(0);
  const [govTotal, setGovTotal] = useState(0);
  const [attachmentIndexedCount, setAttachmentIndexedCount] = useState(0);
  const [attachmentPendingCount, setAttachmentPendingCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [selectedKeywords, setSelectedKeywords] = useState<string[]>([]);
  const [inputText, setInputText] = useState("");
  const [region, setRegion] = useState("");
  const [noticeType, setNoticeType] = useState<NoticeType>("all");
  const [scope, setScope] = useState<SearchScope>("all");
  const [matchMode, setMatchMode] = useState<MatchMode>("or");
  const [onlyGov, setOnlyGov] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const [loading, setLoading] = useState(true);
  const [tracked, setTracked] = useState<Record<string, boolean>>({});
  const [parsingId, setParsingId] = useState<string | null>(null);
  const [backfilling, setBackfilling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [presetExpanded, setPresetExpanded] = useState(true);

  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<AnnouncementDetail | null>(null);
  const [previewTab, setPreviewTab] = useState<"ai" | "content" | "attachment">("content");
  const [aiBriefLoading, setAiBriefLoading] = useState(false);
  const [aiBrief, setAiBrief] = useState<AnnouncementAIBrief | null>(null);
  const [aiBriefError, setAiBriefError] = useState<string | null>(null);
  const [buildingWinnerDb, setBuildingWinnerDb] = useState(false);
  const [liveCrawling, setLiveCrawling] = useState(false);

  const customKwRaw = useSyncExternalStore(
    subscribeCustomKw,
    getCustomKwSnapshot,
    () => "[]",
  );
  const customKeywords = useMemo<string[]>(() => {
    try {
      const parsed = JSON.parse(customKwRaw);
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === "string" && x.length > 0)
        : [];
    } catch {
      return [];
    }
  }, [customKwRaw]);

  // 合并「已点选词」与「输入框中的自由词」
  const activeKeywords = useMemo(() => {
    const fromInput = parseKeywordList(inputText);
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const kw of [...selectedKeywords, ...fromInput]) {
      if (!seen.has(kw)) {
        seen.add(kw);
        merged.push(kw);
      }
    }
    return merged.slice(0, 12);
  }, [selectedKeywords, inputText]);

  const activeKeywordsKey = activeKeywords.join(",");

  const fetchList = useCallback(
    async (opts: {
      kwKey: string;
      reg: string;
      nType: NoticeType;
      sc: SearchScope;
      mode: MatchMode;
      govOnly: boolean;
      pg: number;
    }) => {
      const params = new URLSearchParams({
        page: String(opts.pg),
        pageSize: String(PAGE_SIZE),
        scope: opts.sc,
        matchMode: opts.mode,
        noticeType: opts.nType,
      });
      if (opts.kwKey) params.set("keywords", opts.kwKey);
      if (opts.reg.trim()) params.set("region", opts.reg.trim());
      if (opts.govOnly) params.set("onlyGov", "true");

      const res = await fetch(shangjiApi(`/announcements?${params}`));
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return null;
      }
      const data = (await res.json()) as {
        items?: AnnouncementItem[];
        total?: number;
        allTotal?: number;
        winnerTotal?: number;
        bidTotal?: number;
        govTotal?: number;
        attachmentIndexedCount?: number;
        attachmentPendingCount?: number;
      };
      return {
        items: data.items ?? [],
        total: data.total ?? 0,
        allTotal: data.allTotal ?? 0,
        winnerTotal: data.winnerTotal ?? 0,
        bidTotal: data.bidTotal ?? 0,
        govTotal: data.govTotal ?? 0,
        attachmentIndexedCount: data.attachmentIndexedCount ?? 0,
        attachmentPendingCount: data.attachmentPendingCount ?? 0,
      };
    },
    [router],
  );

  useEffect(() => {
    let active = true;
    fetchList({
      kwKey: activeKeywordsKey,
      reg: region,
      nType: noticeType,
      sc: scope,
      mode: matchMode,
      govOnly: onlyGov,
      pg: page,
    }).then((res) => {
      if (!active || res === null) return;
      setItems(res.items);
      setTotal(res.total);
      setAllTotal(res.allTotal);
      setWinnerTotal(res.winnerTotal);
      setBidTotal(res.bidTotal);
      setGovTotal(res.govTotal);
      setAttachmentIndexedCount(res.attachmentIndexedCount);
      setAttachmentPendingCount(res.attachmentPendingCount);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [
    fetchList,
    activeKeywordsKey,
    region,
    noticeType,
    scope,
    matchMode,
    onlyGov,
    page,
    reloadTick,
  ]);

  useEffect(() => {
    if (!previewData && !previewLoading) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPreviewData(null);
        setPreviewLoading(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewData, previewLoading]);

  async function runAiBriefFor(id: string) {
    setAiBriefLoading(true);
    setAiBriefError(null);
    setAiBrief(null);
    try {
      const res = await fetch(shangjiApi(`/announcements/${id}/analyze`), {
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
        setAiBrief(data.brief);
      } else {
        setAiBriefError(data.error || "AI 提炼失败，请稍后重试");
      }
    } finally {
      setAiBriefLoading(false);
    }
  }

  async function openPreview(
    id: string,
    defaultTab: "ai" | "content" | "attachment" = "content",
  ) {
    setPreviewLoading(true);
    setPreviewTab(defaultTab);
    setAiBrief(null);
    setAiBriefError(null);
    try {
      const res = await fetch(shangjiApi(`/announcements/${id}`));
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as AnnouncementDetail;
        setPreviewData(data);
        if (defaultTab === "ai") {
          void runAiBriefFor(id);
        } else if (
          defaultTab === "content" &&
          (!data.content || data.content.length < 20) &&
          data.attachmentText
        ) {
          setPreviewTab("attachment");
        }
      }
    } finally {
      setPreviewLoading(false);
    }
  }

  async function liveCrawlByKeywords() {
    if (activeKeywords.length === 0) return;
    setLiveCrawling(true);
    setNotice(null);
    try {
      const res = await fetch(shangjiApi("/announcements/live-search"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywords: activeKeywords }),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as { message?: string; error?: string };
      setNotice(data.message || data.error || "已完成官方源实时穿透抓取");
      setReloadTick((t) => t + 1);
    } finally {
      setLiveCrawling(false);
    }
  }

  async function buildWinnerDbFromCurrentKeywords() {
    if (activeKeywords.length === 0) return;
    setBuildingWinnerDb(true);
    setNotice(null);
    try {
      const res = await fetch(shangjiApi("/winners"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "build_by_keywords",
          keywords: activeKeywords,
          tagName: activeKeywords[0],
          autoCollectContacts: true,
        }),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as {
        tag?: string;
        winnersFound?: number;
        contactsUpdatedNow?: number;
        error?: string;
      };
      if (res.ok) {
        setNotice(
          `✓ 已按「${activeKeywords.join(" / ")}」生成【${data.tag}】中标单位库（共汇总 ${data.winnersFound ?? 0} 家，即时采电话+AI画像 ${data.contactsUpdatedNow ?? 0} 家），点击导航栏「中标单位库」即可直接查看与导出！`,
        );
      } else {
        setNotice(`建库失败：${data.error || "请重试"}`);
      }
    } finally {
      setBuildingWinnerDb(false);
    }
  }

  function toggleKeyword(kw: string) {
    setLoading(true);
    setPage(1);
    setSelectedKeywords((prev) =>
      prev.includes(kw) ? prev.filter((x) => x !== kw) : [...prev, kw],
    );
  }

  function applyCombo(kws: string[]) {
    setLoading(true);
    setPage(1);
    setMatchMode("or");
    setSelectedKeywords(kws);
    setInputText("");
  }

  function clearFilters() {
    setLoading(true);
    setPage(1);
    setSelectedKeywords([]);
    setInputText("");
    setRegion("");
    setScope("all");
    setMatchMode("or");
    setNoticeType("all");
    setOnlyGov(false);
  }

  function saveInputAsCustom() {
    const toAdd = parseKeywordList(inputText);
    if (toAdd.length === 0) {
      setNotice("请先在搜索框输入要保存为常用的关键词（多个词可用空格或逗号分隔）");
      return;
    }
    const next = Array.from(new Set([...customKeywords, ...toAdd])).slice(0, 30);
    saveCustomKeywordsToStorage(next);
    setSelectedKeywords((prev) => Array.from(new Set([...prev, ...toAdd])));
    setInputText("");
    setPage(1);
    setLoading(true);
    setNotice(`✓ 已将「${toAdd.join("、")}」加入我的常用检索词，下次可直接点选`);
  }

  function removeCustomKeyword(kw: string) {
    const next = customKeywords.filter((x) => x !== kw);
    saveCustomKeywordsToStorage(next);
    setSelectedKeywords((prev) => prev.filter((x) => x !== kw));
  }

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

  async function parseRowAttachments(id: string) {
    setParsingId(id);
    setNotice(null);
    try {
      const res = await fetch(shangjiApi("/announcements/attachments"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        attachmentCount?: number;
        extractedChars?: number;
        error?: string;
      };
      if (res.ok && data.ok) {
        setNotice(
          data.extractedChars && data.extractedChars > 0
            ? `✓ 附件解析完成：发现 ${data.attachmentCount} 个附件，提取文本 ${data.extractedChars} 字，已支持关键词全文检索`
            : `已完成检查：发现 ${data.attachmentCount ?? 0} 个附件（无额外可解析文本或该公告无附件）`,
        );
        setReloadTick((t) => t + 1);
      } else {
        setNotice(`解析失败：${data.error || "网络或站点限制"}`);
      }
    } finally {
      setParsingId(null);
    }
  }

  async function triggerBatchBackfill() {
    setBackfilling(true);
    setNotice(null);
    try {
      const res = await fetch(shangjiApi("/announcements/attachments"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "backfill",
          batchSize: 80,
          keywords: activeKeywords,
        }),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as { message?: string; error?: string };
      setNotice(data.message || data.error || "已触发历史附件补采");
      setTimeout(() => setReloadTick((t) => t + 1), 3500);
    } finally {
      setBackfilling(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="mx-auto max-w-6xl p-6">
      {/* 顶部标题 + 公告类型切换 */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            公告与附件全文检索（共 {allTotal} 条 · 招标 {bidTotal} · 中标{" "}
            {winnerTotal}）
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            支持对招标/中标公告的标题、正文及 PDF/Word/Excel 附件内容进行多词联合检索；点选下方常用词即可一键筛选。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 text-sm">
            {(
              [
                { key: "all", label: `全部 (${allTotal})`, activeCls: "bg-slate-900 text-white" },
                { key: "bid", label: `仅招标 (${bidTotal})`, activeCls: "bg-blue-700 text-white" },
                { key: "win", label: `仅中标 (${winnerTotal})`, activeCls: "bg-emerald-700 text-white" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setNoticeType(tab.key);
                  setPage(1);
                  setLoading(true);
                }}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  noticeType === tab.key
                    ? tab.activeCls
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setOnlyGov((v) => !v);
              setPage(1);
              setLoading(true);
            }}
            title="只显示各省市政府采购网与公共资源交易中心直连公告，避开商业站人机验证"
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              onlyGov
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            {onlyGov
              ? `✓ 仅看政府官方源 (${govTotal})`
              : `🛡️ 只看政府官方源 (${govTotal})`}
          </button>
          <button
            type="button"
            disabled={backfilling}
            onClick={() => void triggerBatchBackfill()}
            title="从已入库公告原网页批量下载并解析 PDF/Word/Excel 附件文本，优先处理当前检索词相关公告"
            className="rounded-lg border border-purple-300 bg-purple-50 px-3 py-1.5 text-xs font-medium text-purple-800 hover:bg-purple-100 disabled:opacity-60"
          >
            {backfilling
              ? "正在启动补采..."
              : `📎 补采历史附件（已解析 ${attachmentIndexedCount} · 待查 ${attachmentPendingCount}）`}
          </button>
        </div>
      </div>

      {/* 常用检索词点选面板 */}
      <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-800">
              常用检索词（点击直接筛选，支持多选）
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_COMBOS.map((combo) => (
                <button
                  key={combo.label}
                  type="button"
                  onClick={() => applyCombo(combo.keywords)}
                  className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                >
                  ⚡ {combo.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPresetExpanded((v) => !v)}
            className="text-xs text-slate-500 hover:text-slate-800"
          >
            {presetExpanded ? "收起词库 ▲" : "展开词库 ▼"}
          </button>
        </div>

        {presetExpanded && (
          <div className="mt-3 space-y-2.5">
            {KEYWORD_PRESET_GROUPS.map((group) => (
              <div key={group.label} className="flex flex-wrap items-center gap-1.5">
                <span className="w-32 shrink-0 text-xs font-medium text-slate-500">
                  {group.label}
                </span>
                <div className="flex flex-1 flex-wrap gap-1.5">
                  {group.keywords.map((kw) => {
                    const active = selectedKeywords.includes(kw);
                    return (
                      <button
                        key={kw}
                        type="button"
                        onClick={() => toggleKeyword(kw)}
                        className={`rounded-full border px-2.5 py-0.5 text-xs transition ${
                          active
                            ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400 hover:bg-white"
                        }`}
                      >
                        {active ? `✓ ${kw}` : kw}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* 我的自定义常用词 */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
              <span className="w-32 shrink-0 text-xs font-medium text-amber-700">
                我的常用词
              </span>
              <div className="flex flex-1 flex-wrap items-center gap-1.5">
                {customKeywords.length === 0 ? (
                  <span className="text-xs text-slate-400">
                    在下方输入框输入任意词后点「+ 存为常用」，即可固定在这里随时点选
                  </span>
                ) : (
                  customKeywords.map((kw) => {
                    const active = selectedKeywords.includes(kw);
                    return (
                      <span
                        key={kw}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs ${
                          active
                            ? "border-amber-700 bg-amber-600 text-white"
                            : "border-amber-200 bg-amber-50 text-amber-900"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleKeyword(kw)}
                          className="hover:underline"
                        >
                          {active ? `✓ ${kw}` : kw}
                        </button>
                        <button
                          type="button"
                          title="移出我的常用词"
                          onClick={() => removeCustomKeyword(kw)}
                          className="ml-0.5 opacity-70 hover:opacity-100"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* 自由输入 + 范围 + 多词模式 + 地区 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setLoading(true);
            setReloadTick((t) => t + 1);
          }}
          className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3"
        >
          <input
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              setPage(1);
            }}
            placeholder="追加自由检索词（空格或逗号分隔，如：长期护理险 失能评估）"
            className="min-w-[240px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={saveInputAsCustom}
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
          >
            + 存为常用
          </button>
          <select
            value={scope}
            onChange={(e) => {
              setScope(e.target.value as SearchScope);
              setPage(1);
              setLoading(true);
            }}
            aria-label="检索范围"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="all">范围：标题 + 正文 + 附件</option>
            <option value="content">范围：仅公告正文</option>
            <option value="attachment">范围：仅附件内容 (PDF/Word/Excel)</option>
            <option value="title">范围：仅标题与采购/中标单位</option>
          </select>
          <select
            value={matchMode}
            onChange={(e) => {
              setMatchMode(e.target.value as MatchMode);
              setPage(1);
              setLoading(true);
            }}
            aria-label="多词匹配逻辑"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="or">多词：命中任一词 (OR)</option>
            <option value="and">多词：同时包含全部 (AND)</option>
          </select>
          <input
            value={region}
            onChange={(e) => {
              setRegion(e.target.value);
              setPage(1);
            }}
            placeholder="地区（如：浙江、上海）"
            className="w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            检索
          </button>
          {(activeKeywords.length > 0 ||
            region ||
            scope !== "all" ||
            noticeType !== "all" ||
            onlyGov) && (
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
            >
              清空
            </button>
          )}
        </form>

        {/* 当前生效的关键词条 */}
        {activeKeywords.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500">
              当前检索（{matchMode === "or" ? "命中任一词" : "同时包含"}）：
            </span>
            {activeKeywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-0.5 text-white"
              >
                {kw}
                {selectedKeywords.includes(kw) && (
                  <button
                    type="button"
                    onClick={() => toggleKeyword(kw)}
                    className="opacity-75 hover:opacity-100"
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={liveCrawling}
                onClick={() => void liveCrawlByKeywords()}
                title="直接用当前关键词实时查询浙江/上海/安徽/广西/重庆/苏州官方采购网并下载解析 PDF/Word/Excel/ZIP 附件入库"
                className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50"
              >
                {liveCrawling
                  ? "正在穿透官方源抓取附件..."
                  : "🌐 按当前词实时抓最新官方公告与附件"}
              </button>
              <button
                type="button"
                disabled={buildingWinnerDb}
                onClick={() => void buildWinnerDbFromCurrentKeywords()}
                className="rounded-lg bg-indigo-700 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                {buildingWinnerDb
                  ? "正在建库+采电话+AI画像..."
                  : `🎯 一键沉淀为「${activeKeywords[0]}」中标单位库（含电话与项目）`}
              </button>
            </div>
          </div>
        )}
      </section>

      {notice && (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {/* 结果列表 */}
      {loading ? (
        <p className="mt-6 text-sm text-slate-500">检索中...</p>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          <p>暂无符合当前条件的公告。</p>
          {scope === "attachment" && attachmentPendingCount > 0 && (
            <p className="mt-2 text-xs text-purple-700">
              当前还有 {attachmentPendingCount} 条历史公告尚未解析附件，可点击右上角「📎 补采历史附件」后再检索。
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="mt-4 space-y-3">
            {items.map((a) => (
              <article
                key={a.id}
                className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
              >
                {/* 头部元信息 + 命中位置标签 */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 font-medium ${
                        a.isWinnerNotice
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {a.isWinnerNotice ? "中标" : "招标"}
                    </span>
                    {a.sourceKind === "gov" ? (
                      <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[11px] font-medium text-teal-800">
                        🏛️ 官方政务源
                      </span>
                    ) : a.sourceKind === "commercial" ? (
                      <span
                        title="商业聚合站可能触发人机验证或付费截断，建议先点「站内预览」或「搜官方原文」"
                        className="rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-medium text-orange-800"
                      >
                        ⚠️ {a.sourceLabel}（可能有校验）
                      </span>
                    ) : null}
                    <span className="text-slate-500">{a.region ?? "全国"}</span>
                    <span className="text-slate-300">|</span>
                    <span className="text-slate-500">
                      {a.publishDate?.slice(0, 10) ?? "未知日期"}
                    </span>
                    {a.amount && (
                      <>
                        <span className="text-slate-300">|</span>
                        <span className="font-medium text-amber-700">
                          {a.amount}
                        </span>
                      </>
                    )}
                    {a.hitIn.length > 0 && (
                      <div className="ml-1 flex flex-wrap items-center gap-1">
                        {a.hitIn.map((loc) => (
                          <span
                            key={loc}
                            className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                              loc === "附件"
                                ? "bg-purple-100 text-purple-800"
                                : loc === "正文"
                                  ? "bg-sky-100 text-sky-800"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            命中{loc}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* AI 提炼 + 站内阅读 + 搜官方原文 + 单条解析附件按钮 */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void openPreview(a.id, "ai")}
                      className="rounded border border-purple-300 bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-800 hover:bg-purple-100"
                    >
                      ✨ AI 提炼要点
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void openPreview(
                          a.id,
                          a.hitIn.includes("附件") ? "attachment" : "content",
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-slate-900 hover:bg-slate-900 hover:text-white"
                    >
                      📖 站内预览
                    </button>
                    {a.sourceKind === "commercial" && (
                      <a
                        href={a.officialSearchUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded border border-teal-300 bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800 hover:bg-teal-100"
                      >
                        🔍 搜官方原文
                      </a>
                    )}
                    {a.sourceKind === "commercial" ? (
                      <span className="text-[11px] text-slate-400">
                        商业站无原附件
                      </span>
                    ) : a.attachmentStatus === "parsed" ? (
                      <button
                        type="button"
                        onClick={() => void openPreview(a.id, "attachment")}
                        className="text-[11px] text-purple-700 hover:underline"
                      >
                        ✓ 已解析附件 {a.attachmentChars} 字
                      </button>
                    ) : a.attachmentStatus === "checked_empty" ? (
                      <span className="text-[11px] text-slate-400">
                        已检无附件文本
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={parsingId === a.id}
                        onClick={() => void parseRowAttachments(a.id)}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600 hover:border-purple-300 hover:bg-purple-50 hover:text-purple-800 disabled:opacity-50"
                      >
                        {parsingId === a.id ? "解析中..." : "📎 解析此条附件"}
                      </button>
                    )}
                  </div>
                </div>

                {/* 标题：官方政务源直达原页，商业聚合站优先打开站内快照避免触发人机验证 */}
                <h2 className="mt-1.5 text-sm font-semibold leading-snug">
                  {a.sourceKind === "commercial" ? (
                    <button
                      type="button"
                      onClick={() => void openPreview(a.id, "content")}
                      title="来自商业聚合站，默认在站内打开全文快照，避免跳外链触发人机验证"
                      className="text-left text-blue-700 hover:underline"
                    >
                      <HighlightText text={a.title} keywords={activeKeywords} />
                    </button>
                  ) : (
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-700 hover:underline"
                    >
                      <HighlightText text={a.title} keywords={activeKeywords} />
                    </a>
                  )}
                </h2>

                {/* 采购单位 & 中标单位 */}
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-600">
                  <div>
                    <span className="text-slate-400">采购单位：</span>
                    {a.purchaser ? (
                      <Link
                        href={`${SHANGJI_BASE_PATH}/flywheel?seed=${encodeURIComponent(a.purchaser)}`}
                        title="点击飞轮反查该采购单位"
                        className="text-blue-700 underline decoration-dotted hover:text-blue-900"
                      >
                        <HighlightText
                          text={a.purchaser}
                          keywords={activeKeywords}
                        />
                      </Link>
                    ) : (
                      "—"
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-slate-400">中标单位：</span>
                    {a.winner ? (
                      <>
                        <Link
                          href={`${SHANGJI_BASE_PATH}/flywheel?seed=${encodeURIComponent(a.winner)}`}
                          title="点击飞轮反查该中标单位的其他中标与招标网站"
                          className="text-emerald-700 underline decoration-dotted hover:text-emerald-900"
                        >
                          <HighlightText
                            text={a.winner}
                            keywords={activeKeywords}
                          />
                        </Link>
                        <button
                          type="button"
                          disabled={tracked[a.winner]}
                          onClick={() => void saveToWinnerDb(a.winner!)}
                          className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                        >
                          {tracked[a.winner] ? "已入库" : "⭐跟踪"}
                        </button>
                      </>
                    ) : (
                      "—"
                    )}
                  </div>
                </div>

                {/* 正文 / 附件命中上下文高亮摘录 */}
                {a.snippets.length > 0 && (
                  <div className="mt-2.5 space-y-1.5 rounded-lg bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700">
                    {a.snippets.map((snip, idx) => (
                      <div key={idx} className="flex items-start gap-1.5">
                        <span
                          className={`mt-0.5 shrink-0 rounded px-1 py-0.2 text-[10px] font-medium ${
                            snip.where === "附件"
                              ? "bg-purple-200 text-purple-900"
                              : "bg-sky-200 text-sky-900"
                          }`}
                        >
                          {snip.where}
                        </span>
                        <span className="break-all">
                          <HighlightText
                            text={snip.text}
                            keywords={activeKeywords}
                          />
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* 附件下载列表 */}
                {a.attachments.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-slate-400">附件：</span>
                    {a.attachments.map((att, idx) => (
                      <a
                        key={`${att.url}-${idx}`}
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-purple-200 bg-purple-50/70 px-2 py-0.5 text-[11px] text-purple-800 hover:bg-purple-100"
                      >
                        <span className="uppercase opacity-70">
                          {att.ext || "file"}
                        </span>
                        <span className="max-w-[260px] truncate">{att.name}</span>
                        {att.extracted && (
                          <span className="text-emerald-600" title="已提取全文">
                            ✓
                          </span>
                        )}
                      </a>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            <span>
              当前检索命中 {total} 条，第 {page} / {totalPages} 页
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

      {/* 站内正文与附件全文预览抽屉（免跳外链、免人机验证） */}
      {(previewLoading || previewData) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => {
            setPreviewData(null);
            setPreviewLoading(false);
          }}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {previewLoading || !previewData ? (
              <div className="p-8 text-center text-sm text-slate-500">
                正在加载站内全文快照...
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          previewData.sourceKind === "gov"
                            ? "bg-teal-100 text-teal-800"
                            : previewData.sourceKind === "commercial"
                              ? "bg-orange-100 text-orange-800"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {previewData.sourceKind === "gov"
                          ? "🏛️ 政府官方源"
                          : previewData.sourceLabel}
                      </span>
                      <span className="text-slate-500">
                        {previewData.region ?? "全国"}
                      </span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-500">
                        {previewData.publishDate?.slice(0, 10) ?? "未知日期"}
                      </span>
                      {previewData.amount && (
                        <>
                          <span className="text-slate-300">|</span>
                          <span className="font-medium text-amber-700">
                            {previewData.amount}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-bold text-slate-900">
                      <HighlightText
                        text={previewData.title}
                        keywords={activeKeywords}
                      />
                    </h3>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-slate-600">
                      <span>采购单位：{previewData.purchaser ?? "—"}</span>
                      <span>中标单位：{previewData.winner ?? "—"}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewData(null)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100"
                  >
                    关闭 (Esc)
                  </button>
                </div>

                {/* AI 提炼 / 正文 / 附件文本切换 Tab */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewTab("ai");
                        if (!aiBrief && !aiBriefLoading) {
                          void runAiBriefFor(previewData.id);
                        }
                      }}
                      className={`rounded-md px-3 py-1 font-semibold ${
                        previewTab === "ai"
                          ? "bg-indigo-700 text-white"
                          : "bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                      }`}
                    >
                      ✨ AI 关键信息简报
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab("content")}
                      className={`rounded-md px-3 py-1 font-medium ${
                        previewTab === "content"
                          ? "bg-slate-900 text-white"
                          : "bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      公告正文（{previewData.content?.length ?? 0} 字）
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab("attachment")}
                      className={`rounded-md px-3 py-1 font-medium ${
                        previewTab === "attachment"
                          ? "bg-purple-700 text-white"
                          : "bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      附件解析全文（{previewData.attachmentText?.length ?? 0} 字）
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {previewData.sourceKind === "commercial" && (
                      <a
                        href={previewData.officialSearchUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded border border-teal-300 bg-teal-50 px-2.5 py-1 font-medium text-teal-800 hover:bg-teal-100"
                      >
                        🔍 搜政府官网原文（免校验）
                      </a>
                    )}
                    <a
                      href={previewData.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-100"
                    >
                      访问原网页 ↗
                    </a>
                  </div>
                </div>

                {/* AI 简报 / 正文 / 附件内容滚动区 */}
                <div className="flex-1 overflow-y-auto p-5 text-sm leading-relaxed text-slate-800">
                  {previewTab === "ai" ? (
                    aiBriefLoading ? (
                      <p className="py-10 text-center text-sm text-slate-500">
                        AI 大模型正在精读正文与 PDF/Word 附件并提炼关键情报，请稍候约 3~6 秒...
                      </p>
                    ) : aiBriefError ? (
                      <p className="rounded bg-red-50 p-3 text-xs text-red-600">
                        {aiBriefError}
                      </p>
                    ) : aiBrief ? (
                      <div className="space-y-3">
                        <div className="rounded-lg bg-indigo-50 p-3">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="rounded bg-indigo-700 px-2 py-0.5 text-white">
                              {aiBrief.projectType}
                            </span>
                            <span
                              className={`rounded px-2 py-0.5 font-semibold ${
                                aiBrief.anqiaoFit === "高"
                                  ? "bg-emerald-600 text-white"
                                  : aiBrief.anqiaoFit === "中"
                                    ? "bg-amber-500 text-white"
                                    : "bg-slate-400 text-white"
                              }`}
                            >
                              安樵产品匹配度：{aiBrief.anqiaoFit}
                            </span>
                            {aiBrief.budgetOrAmount && (
                              <span className="font-semibold text-amber-800">
                                金额：{aiBrief.budgetOrAmount}
                              </span>
                            )}
                          </div>
                          <p className="mt-2 font-semibold text-slate-900">
                            {aiBrief.oneLineSummary}
                          </p>
                          {aiBrief.keyDates && (
                            <p className="mt-1 text-xs text-slate-600">
                              关键时间：{aiBrief.keyDates}
                            </p>
                          )}
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-lg border border-slate-200 p-3 text-xs">
                            <div className="font-semibold text-blue-800">
                              甲方（采购单位）
                            </div>
                            <p className="mt-1 text-slate-800">
                              {aiBrief.purchaserInfo.name ?? "未披露"}
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              联系人：{aiBrief.purchaserInfo.contactPerson ?? "—"} ·
                              电话：{aiBrief.purchaserInfo.phone ?? "—"}
                            </p>
                          </div>
                          <div className="rounded-lg border border-slate-200 p-3 text-xs">
                            <div className="font-semibold text-emerald-800">
                              乙方（中标供应商）
                            </div>
                            <p className="mt-1 text-slate-800">
                              {aiBrief.winnerInfo.name ?? "未披露"}
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              联系人：{aiBrief.winnerInfo.contactPerson ?? "—"} ·
                              电话：{aiBrief.winnerInfo.phone ?? "—"}
                            </p>
                            {aiBrief.winnerInfo.address && (
                              <p className="mt-0.5 text-slate-500">
                                地址：{aiBrief.winnerInfo.address}
                              </p>
                            )}
                          </div>
                        </div>
                        {aiBrief.coreRequirements.length > 0 && (
                          <div className="rounded-lg border border-slate-200 p-3 text-xs">
                            <div className="font-semibold text-slate-800">
                              核心采购内容与关键参数要点
                            </div>
                            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">
                              {aiBrief.coreRequirements.map((req, idx) => (
                                <li key={idx}>{req}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                          <span className="font-semibold">💡 商机跟进建议：</span>
                          {aiBrief.actionAdvice}
                        </div>
                      </div>
                    ) : null
                  ) : previewTab === "content" ? (
                    previewData.content && previewData.content.trim() ? (
                      <div className="whitespace-pre-wrap">
                        <HighlightText
                          text={previewData.content}
                          keywords={activeKeywords}
                        />
                      </div>
                    ) : (
                      <p className="text-slate-400">
                        该公告暂无入库正文，可切换查看「附件解析全文」或点击「搜政府官网原文」。
                      </p>
                    )
                  ) : previewData.attachmentText &&
                    previewData.attachmentText.trim() ? (
                    <div className="whitespace-pre-wrap">
                      <HighlightText
                        text={previewData.attachmentText}
                        keywords={activeKeywords}
                      />
                    </div>
                  ) : (
                    <p className="text-slate-400">
                      {previewData.sourceKind === "commercial"
                        ? "该记录来自商业聚合站，未提供原始标书附件；建议点击右上角「搜政府官网原文」直达政务网下载标书。"
                        : "该公告尚未提取到附件文本，可关闭后点击卡片右上角「📎 解析此条附件」。"}
                    </p>
                  )}
                </div>

                {/* 底部附件直链栏 */}
                {previewData.attachments.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs">
                    <span className="font-medium text-slate-500">原始附件：</span>
                    {previewData.attachments.map((att, idx) => (
                      <a
                        key={`${att.url}-${idx}`}
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-purple-200 bg-white px-2 py-0.5 text-[11px] text-purple-800 hover:bg-purple-50"
                      >
                        <span className="uppercase opacity-70">
                          {att.ext || "file"}
                        </span>
                        <span className="max-w-[260px] truncate">{att.name}</span>
                      </a>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
