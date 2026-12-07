"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SHANGJI_BASE_PATH, shangjiApi } from "@/lib/shangji/auth-constants";

interface SeedSuggestion {
  name: string;
  count: number;
}

interface DiscoveredUnit {
  name: string;
  count: number;
  role: "purchaser" | "winner";
  regions: string[];
  sampleTitle: string;
  sampleUrl: string;
  sampleAmount: string | null;
}

interface DiscoveredSite {
  host: string;
  origin: string;
  count: number;
  sourceKind: "gov" | "other";
  alreadyConfigured: boolean;
  sampleTitle: string;
  sampleUrl: string;
  discoveredBy?: string[];
  adoptedProtocol?: "zcygov" | "gov_search";
}

interface FlywheelAnnouncement {
  id: string;
  title: string;
  url: string;
  siteHost: string;
  purchaser: string | null;
  winner: string | null;
  amount: string | null;
  publishDate: string | null;
  region: string | null;
  opportunityType: string;
  basis: string;
  isLiveNew: boolean;
}

interface FlywheelResult {
  seedUnitName: string;
  normalizedSeed: string;
  mode: "live" | "local";
  liveFoundCount: number;
  liveSavedCount: number;
  totalAnnouncements: number;
  discoveredPurchasers: DiscoveredUnit[];
  discoveredWinners: DiscoveredUnit[];
  discoveredSites: DiscoveredSite[];
  announcements: FlywheelAnnouncement[];
  opportunitiesCreated: number;
}

interface SourceDiscoveryResult {
  seedsUsed: string[];
  totalSitesFound: number;
  newGovSitesCount: number;
  adoptedCount: number;
  adoptedSites: Array<{
    host: string;
    protocol: "zcygov" | "gov_search";
    sourceNames: string[];
  }>;
  discoveredSites: DiscoveredSite[];
  configuredSourceCount: number;
  configuredGovHostCount: number;
}

const SOURCE_FLYWHEEL_TOPICS = [
  { label: "全部重点中标单位", keywords: [] as string[] },
  { label: "长护险中标单位", keywords: ["长期护理险", "长护险", "长期护理保险"] },
  { label: "雷达/跌倒监测单位", keywords: ["毫米波雷达", "跌倒监测", "睡眠监测"] },
  { label: "适老化/智慧养老单位", keywords: ["适老化改造", "智慧养老", "养老院"] },
];

function FlywheelContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // ── 源头网站自动扩充飞轮（核心主功能）──
  const [topicIdx, setTopicIdx] = useState(0);
  const [autoAdoptGov, setAutoAdoptGov] = useState(true);
  const [discovering, setDiscovering] = useState(false);
  const [sourceResult, setSourceResult] = useState<SourceDiscoveryResult | null>(
    null,
  );

  // ── 单单位深度反查 ──
  const [seed, setSeed] = useState("");
  const [mode, setMode] = useState<"live" | "local">("live");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FlywheelResult | null>(null);
  const [trail, setTrail] = useState<string[]>([]);

  const [suggestions, setSuggestions] = useState<{
    winners: SeedSuggestion[];
    purchasers: SeedSuggestion[];
    totalAnnouncements: number;
    configuredSourceCount: number;
    configuredGovHostCount: number;
  }>({
    winners: [],
    purchasers: [],
    totalAnnouncements: 0,
    configuredSourceCount: 0,
    configuredGovHostCount: 0,
  });

  const [addingSite, setAddingSite] = useState<string | null>(null);
  const [addedSites, setAddedSites] = useState<Record<string, string>>({});
  const [trackedWinners, setTrackedWinners] = useState<Record<string, boolean>>(
    {},
  );
  const [siteNotice, setSiteNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(shangjiApi("/flywheel"))
      .then((res) => {
        if (res.status === 401) {
          router.push(`${SHANGJI_BASE_PATH}/login`);
          return null;
        }
        return res.json();
      })
      .then(
        (
          data: {
            winners?: SeedSuggestion[];
            purchasers?: SeedSuggestion[];
            totalAnnouncements?: number;
            configuredSourceCount?: number;
            configuredGovHostCount?: number;
          } | null,
        ) => {
          if (!active || !data) return;
          setSuggestions({
            winners: data.winners ?? [],
            purchasers: data.purchasers ?? [],
            totalAnnouncements: data.totalAnnouncements ?? 0,
            configuredSourceCount: data.configuredSourceCount ?? 0,
            configuredGovHostCount: data.configuredGovHostCount ?? 0,
          });
        },
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  async function runSourceFlywheel() {
    setDiscovering(true);
    setError(null);
    setSiteNotice(null);
    try {
      const topic = SOURCE_FLYWHEEL_TOPICS[topicIdx];
      const res = await fetch(shangjiApi("/flywheel"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "discover_sources",
          keywords: topic.keywords,
          maxSeeds: 6,
          autoAdoptGov,
        }),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as SourceDiscoveryResult & {
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "源头网站飞轮执行失败");
        return;
      }
      setSourceResult(data);
      setSuggestions((prev) => ({
        ...prev,
        configuredSourceCount: data.configuredSourceCount,
        configuredGovHostCount: data.configuredGovHostCount,
      }));
      setSiteNotice(
        data.adoptedCount > 0
          ? `✓ 源头网站飞轮完成：通过 ${data.seedsUsed.length} 家中标单位反挖出 ${data.newGovSitesCount} 个新政务源头站，已自动探测协议并收录 ${data.adoptedCount} 个新站点且启动首次抓取！`
          : `✓ 源头网站飞轮完成：反查了 ${data.seedsUsed.length} 家中标单位，发现 ${data.totalSitesFound} 个招投标源头网站（其中未收录官方源 ${data.newGovSitesCount} 个）。`,
      );
    } catch {
      setError("源头网站飞轮请求超时，请重试");
    } finally {
      setDiscovering(false);
    }
  }

  async function adoptDiscoveredSite(site: DiscoveredSite) {
    setAddingSite(site.host);
    setSiteNotice(null);
    try {
      const res = await fetch(shangjiApi("/flywheel"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adopt_site",
          host: site.host,
          origin: site.origin,
          sampleTitle: site.sampleTitle,
          crawlNow: true,
        }),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        protocol?: "zcygov" | "gov_search";
        createdCount?: number;
        crawlTriggered?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setSiteNotice(`收录 ${site.host} 失败：${data.error || "域名无效"}`);
        return;
      }
      const protoLabel =
        data.protocol === "zcygov" ? "政采云原生API" : "官方源定向监控";
      setAddedSites((prev) => ({ ...prev, [site.host]: protoLabel }));
      setSiteNotice(
        `✓ 已将 ${site.host} 智能接入「站点配置」（协议：${protoLabel}${data.crawlTriggered ? "，已自动触发首次抓取" : ""}）`,
      );
    } catch {
      setSiteNotice(`收录 ${site.host} 网络失败`);
    } finally {
      setAddingSite(null);
    }
  }

  const executeSearch = useCallback(
    async (targetSeed: string, targetMode: "live" | "local") => {
      const clean = targetSeed.trim();
      if (clean.length < 2) {
        setError("请输入至少 2 个字的单位名称");
        return;
      }
      setSeed(clean);
      setError(null);
      setSiteNotice(null);
      setLoading(true);
      try {
        const res = await fetch(shangjiApi("/flywheel"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            seedUnitName: clean,
            mode: targetMode,
            persist: true,
          }),
        });
        if (res.status === 401) {
          router.push(`${SHANGJI_BASE_PATH}/login`);
          return;
        }
        const data = (await res.json()) as FlywheelResult & { error?: string };
        if (!res.ok) {
          setError(typeof data.error === "string" ? data.error : "反查失败");
          return;
        }
        setResult(data);
        setTrail((prev) => {
          const idx = prev.indexOf(clean);
          if (idx >= 0) return prev.slice(0, idx + 1);
          return [...prev.slice(-7), clean];
        });
      } catch {
        setError("反查请求超时或网络异常，请重试或切换“仅查本地库”");
      } finally {
        setLoading(false);
      }
    },
    [router],
  );

  const urlSeed = searchParams.get("seed");
  useEffect(() => {
    if (!urlSeed) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      if (!cancelled) void executeSearch(urlSeed, "live");
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [urlSeed, executeSearch]);

  async function trackWinnerUnit(unitName: string) {
    setSiteNotice(null);
    const res = await fetch(shangjiApi("/winners"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: unitName,
        tags: ["养老智能化集成商"],
        autoScan: true,
      }),
    });
    if (res.status === 401) {
      router.push(`${SHANGJI_BASE_PATH}/login`);
      return;
    }
    if (res.ok) {
      setTrackedWinners((prev) => ({ ...prev, [unitName]: true }));
      setSiteNotice(
        `✓ 已将「${unitName}」收录至中标单位库并开启定期扫描`,
      );
    }
  }

  return (
    <main className="mx-auto max-w-6xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            源头网站扩充飞轮（以中标单位反挖全国新政务源头站）
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            中标单位在全国多地投标 → 飞轮反查这些中标单位在全国的公开中标记录 → 自动发现尚未收录的省市政府采购网/公共资源交易中心 → 自动探测协议并写入「站点配置」持续反哺采集。
          </p>
        </div>
        <Link
          href={`${SHANGJI_BASE_PATH}/sources`}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          查看站点配置（已接入 {suggestions.configuredSourceCount} 条通道 ·{" "}
          {suggestions.configuredGovHostCount} 个源头域名）→
        </Link>
      </div>

      {/* 核心区 1：批量源头网站自动扩充飞轮 */}
      <section className="mt-4 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50/70 via-white to-teal-50/40 p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              🌐 一键启动源头网站扩充飞轮（自动过滤千里马等商业站，只收干净源头网）
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              选取一组中标单位作为种子，反查它们在全国政府采购网（*.gov.cn）的中标足迹，自动识别政采云原生接口或建立政务站点监控，反过来持续做大招投标源头库。
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-600">种子来源：</span>
          {SOURCE_FLYWHEEL_TOPICS.map((t, idx) => (
            <button
              key={t.label}
              type="button"
              onClick={() => setTopicIdx(idx)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                topicIdx === idx
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
              }`}
            >
              {t.label}
            </button>
          ))}

          <label className="ml-2 flex cursor-pointer items-center gap-1.5 text-xs text-teal-800">
            <input
              type="checkbox"
              checked={autoAdoptGov}
              onChange={(e) => setAutoAdoptGov(e.target.checked)}
            />
            发现新官方 .gov.cn 源后自动探测接入并立即首抓
          </label>

          <button
            type="button"
            disabled={discovering}
            onClick={() => void runSourceFlywheel()}
            className="ml-auto rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            {discovering
              ? "正在反挖全国源头网站并探测协议..."
              : "🚀 启动源头网站飞轮"}
          </button>
        </div>

        {/* 批量飞轮战果 */}
        {sourceResult && (
          <div className="mt-4 space-y-3 border-t border-amber-100 pt-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="rounded bg-white px-2.5 py-1 font-medium text-slate-700 shadow-2xs">
                本轮种子单位：{sourceResult.seedsUsed.join("、")}
              </span>
              <span className="rounded bg-teal-100 px-2.5 py-1 font-semibold text-teal-900">
                新发现官方源头站：{sourceResult.newGovSitesCount} 个
              </span>
              <span className="rounded bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-900">
                已自动接入站点配置：{sourceResult.adoptedCount} 个
              </span>
            </div>

            {sourceResult.discoveredSites.length > 0 && (
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                {sourceResult.discoveredSites.map((s) => {
                  const isAdded =
                    s.alreadyConfigured || Boolean(addedSites[s.host]);
                  const protoText =
                    addedSites[s.host] ||
                    (s.adoptedProtocol === "zcygov"
                      ? "政采云原生API"
                      : s.adoptedProtocol === "gov_search"
                        ? "官方源定向监控"
                        : null);
                  return (
                    <div
                      key={s.host}
                      className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-xs"
                    >
                      <span
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          s.sourceKind === "gov"
                            ? "bg-teal-100 text-teal-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.sourceKind === "gov" ? "🏛️ 官方政务源" : "行业/企采源"}
                      </span>
                      <a
                        href={s.origin}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono font-semibold text-blue-700 hover:underline"
                      >
                        {s.host}
                      </a>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">
                        命中 {s.count} 条
                      </span>
                      {s.discoveredBy && s.discoveredBy.length > 0 && (
                        <span className="text-slate-400">
                          由「{s.discoveredBy[0]}」等反挖
                        </span>
                      )}
                      <a
                        href={s.sampleUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="max-w-xs truncate text-slate-500 hover:underline"
                      >
                        例：{s.sampleTitle}
                      </a>
                      {isAdded ? (
                        <span className="ml-auto rounded bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800">
                          ✓ 已在站点库{protoText ? ` (${protoText})` : ""}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={addingSite === s.host}
                          onClick={() => void adoptDiscoveredSite(s)}
                          className="ml-auto rounded bg-amber-600 px-2.5 py-1 font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          {addingSite === s.host
                            ? "探测接入中..."
                            : "+ 智能探测并接入站点库"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {siteNotice && (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {siteNotice}
        </p>
      )}
      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {/* 核心区 2：指定单个单位精细飞轮反查 */}
      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="text-sm font-bold text-slate-900">
          🔎 按单个中标/招标单位精细反查（挖出其所有中标项目、甲方及发布源头网站）
        </h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeSearch(seed, mode);
          }}
          className="mt-3 flex flex-wrap gap-2"
        >
          <input
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            placeholder="输入中标单位或招标单位，如：江苏居家乐健康产业有限公司"
            className="min-w-[260px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            required
          />
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as "live" | "local")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="live">全网实时反查 + 本地库（推荐）</option>
            <option value="local">仅查本地公告库（秒出）</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-slate-900 px-5 py-2 text-sm text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? "全网反查中..." : "反查此单位"}
          </button>
        </form>

        {trail.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
            <span className="font-medium text-slate-400">反查链条：</span>
            {trail.map((node, idx) => (
              <span key={node} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span className="text-slate-400">→</span>}
                <button
                  type="button"
                  onClick={() => void executeSearch(node, mode)}
                  className={`rounded px-2 py-0.5 ${
                    idx === trail.length - 1
                      ? "bg-slate-900 text-white"
                      : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                  }`}
                >
                  {node}
                </button>
              </span>
            ))}
          </div>
        )}

        {(suggestions.winners.length > 0 ||
          suggestions.purchasers.length > 0) && (
          <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            {suggestions.winners.length > 0 && (
              <div>
                <p className="text-xs font-medium text-emerald-700">
                  高频中标单位（点选直接反查其全国其他源头网站）：
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {suggestions.winners.slice(0, 12).map((w) => (
                    <button
                      key={w.name}
                      type="button"
                      disabled={loading}
                      onClick={() => void executeSearch(w.name, mode)}
                      className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                    >
                      {w.name} ({w.count})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {loading && (
        <div className="mt-5 rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          正在并发检索全国政务源（360 官方政务网 + 多省政采云 + 重庆政府采购网 + 本地库）并提炼新发现的源头网站与关联单位，请稍候约 5~10 秒...
        </div>
      )}

      {result && !loading && (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-sm text-slate-700">
              当前反查种子：
              <span className="font-bold text-slate-900">
                {result.seedUnitName}
              </span>
              <span className="ml-3 text-xs text-slate-500">
                关联公告 {result.totalAnnouncements} 条（新入库 +
                {result.liveSavedCount}） · 发现源头网站{" "}
                {result.discoveredSites.length} 个 · 招标方{" "}
                {result.discoveredPurchasers.length} 个
              </span>
            </div>
            <button
              type="button"
              disabled={trackedWinners[result.seedUnitName]}
              onClick={() => void trackWinnerUnit(result.seedUnitName)}
              className="rounded bg-amber-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-600 disabled:opacity-60"
            >
              {trackedWinners[result.seedUnitName]
                ? "✓ 已收入中标单位库"
                : "⭐ 收入「中标单位库」"}
            </button>
          </div>

          {/* 发现的招投标源头网站 */}
          {result.discoveredSites.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="text-base font-bold text-slate-900">
                本次反查发现的招投标源头网站（{result.discoveredSites.length}{" "}
                个，已自动过滤商业风控站）
              </h2>
              <div className="mt-3 divide-y divide-slate-100">
                {result.discoveredSites.map((s) => {
                  const isAdded =
                    s.alreadyConfigured || Boolean(addedSites[s.host]);
                  return (
                    <div
                      key={s.host}
                      className="flex flex-wrap items-center gap-2 py-2.5 text-sm"
                    >
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                          s.sourceKind === "gov"
                            ? "bg-teal-100 text-teal-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {s.sourceKind === "gov" ? "🏛️ 官方政务源" : "源头站"}
                      </span>
                      <a
                        href={s.origin}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono font-medium text-blue-700 hover:underline"
                      >
                        {s.host}
                      </a>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                        命中 {s.count} 条
                      </span>
                      <a
                        href={s.sampleUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="max-w-md truncate text-xs text-slate-500 hover:underline"
                      >
                        例：{s.sampleTitle}
                      </a>
                      {isAdded ? (
                        <span className="ml-auto rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700">
                          ✓ 已在站点库
                          {addedSites[s.host] ? ` (${addedSites[s.host]})` : ""}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={addingSite === s.host}
                          onClick={() => void adoptDiscoveredSite(s)}
                          className="ml-auto rounded bg-amber-600 px-2.5 py-1 text-xs text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          {addingSite === s.host
                            ? "探测接入中..."
                            : "+ 智能探测并接入站点库"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 挖出的招标方与中标方 */}
          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-bold text-blue-900">
                关联招标/采购单位（{result.discoveredPurchasers.length}）
              </h2>
              <div className="mt-2.5 space-y-2">
                {result.discoveredPurchasers.slice(0, 12).map((u) => (
                  <div
                    key={u.name}
                    className="rounded border border-slate-100 bg-slate-50 p-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">
                        {u.name}
                      </span>
                      <span className="rounded bg-blue-100 px-1.5 py-0.5 text-blue-700">
                        {u.count} 条
                      </span>
                      <button
                        type="button"
                        onClick={() => void executeSearch(u.name, mode)}
                        className="ml-auto rounded bg-blue-700 px-2 py-0.5 text-white hover:bg-blue-800"
                      >
                        继续反查 →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="text-sm font-bold text-emerald-900">
                关联中标/集成商单位（{result.discoveredWinners.length}）
              </h2>
              <div className="mt-2.5 space-y-2">
                {result.discoveredWinners.slice(0, 12).map((u) => (
                  <div
                    key={u.name}
                    className="rounded border border-slate-100 bg-slate-50 p-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">
                        {u.name}
                      </span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-700">
                        {u.count} 条
                      </span>
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          disabled={trackedWinners[u.name]}
                          onClick={() => void trackWinnerUnit(u.name)}
                          className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                        >
                          {trackedWinners[u.name] ? "✓ 已入库" : "⭐ 入中标库"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void executeSearch(u.name, mode)}
                          className="rounded bg-emerald-700 px-2 py-0.5 text-white hover:bg-emerald-800"
                        >
                          继续反查 →
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}

export default function FlywheelPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-6xl p-6 text-sm text-slate-500">
          加载源头网站飞轮中...
        </main>
      }
    >
      <FlywheelContent />
    </Suspense>
  );
}
