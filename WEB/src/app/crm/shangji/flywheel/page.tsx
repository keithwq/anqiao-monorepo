"use client";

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
  alreadyConfigured: boolean;
  sampleTitle: string;
  sampleUrl: string;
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

function FlywheelContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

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
  }>({ winners: [], purchasers: [], totalAnnouncements: 0 });
  const [addingSite, setAddingSite] = useState<string | null>(null);
  const [addedSites, setAddedSites] = useState<Record<string, boolean>>({});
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
          } | null,
        ) => {
          if (!active || !data) return;
          setSuggestions({
            winners: data.winners ?? [],
            purchasers: data.purchasers ?? [],
            totalAnnouncements: data.totalAnnouncements ?? 0,
          });
        },
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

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

  // 支持从公告库 ?seed=xxx 直接跳转并自动开转飞轮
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
        `✓ 已将「${unitName}」加入中标单位库并打上「养老智能化集成商」标签（已开启定期扫描）`,
      );
    }
  }

  async function addDiscoveredSite(site: DiscoveredSite) {
    setAddingSite(site.host);
    setSiteNotice(null);
    try {
      const res = await fetch(shangjiApi("/sources"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `飞轮发现(中标) - ${site.host}`,
          region: "飞轮发现",
          type: "json_api",
          listUrl: `bing:site:${site.host} 养老 中标,site:${site.host} 养老 成交,site:${site.host} 适老化 中标`,
          fields: { title: "a", url: "a" },
        }),
      });
      if (res.status === 401) {
        router.push(`${SHANGJI_BASE_PATH}/login`);
        return;
      }
      if (!res.ok) {
        setSiteNotice(`收录 ${site.host} 失败`);
        return;
      }
      setAddedSites((prev) => ({ ...prev, [site.host]: true }));
      setSiteNotice(`✓ 已将 ${site.host} 收录进「站点配置」`);
    } catch {
      setSiteNotice(`收录 ${site.host} 网络失败`);
    } finally {
      setAddingSite(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl p-6">
      <h1 className="text-xl font-bold">飞轮反查（以线索挖线索）</h1>
      <p className="mt-1 text-sm text-slate-500">
        输入任意中标单位或招标单位 →
        全网实时反查该单位其他中标/招标公告 →
        顺藤摸瓜挖出新的【招标单位】、【关联中标方】和【新招标网站】，点击任意单位继续下一跳裂变。
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeSearch(seed, mode);
        }}
        className="mt-4 flex flex-wrap gap-2"
      >
        <input
          value={seed}
          onChange={(e) => setSeed(e.target.value)}
          placeholder="输入中标单位或招标单位，如：江苏居家乐健康产业有限公司 / 中国电信股份有限公司上海"
          className="min-w-[260px] flex-1 rounded border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          required
        />
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value as "live" | "local")}
          className="rounded border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="live">全网实时反查 + 本地库（推荐）</option>
          <option value="local">仅查本地公告库（秒出）</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-slate-900 px-5 py-2 text-sm text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {loading ? "全网反查中..." : "开转飞轮"}
        </button>
      </form>

      {/* 飞轮裂变轨迹 */}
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

      {/* 库内高频种子推荐（可直接一键开转） */}
      {(suggestions.winners.length > 0 || suggestions.purchasers.length > 0) && (
        <section className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">
              从库内真实线索一键开转（当前公告库共{" "}
              {suggestions.totalAnnouncements} 条）
            </h2>
            <span className="text-xs text-slate-400">
              点击任意单位直接启动全网飞轮反查
            </span>
          </div>

          {suggestions.winners.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-medium text-emerald-700">
                高频中标单位（反查其全国其他中标 → 挖出新招标单位 + 新招标网站）：
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {suggestions.winners.map((w) => (
                  <button
                    key={w.name}
                    type="button"
                    disabled={loading}
                    onClick={() => void executeSearch(w.name, mode)}
                    className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    {w.name} ({w.count})
                  </button>
                ))}
              </div>
            </div>
          )}

          {suggestions.purchasers.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-medium text-blue-700">
                高频招标/采购单位（反查历史项目 → 挖出历年中标集成商与扩项机会）：
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {suggestions.purchasers.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    disabled={loading}
                    onClick={() => void executeSearch(p.name, mode)}
                    className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                  >
                    {p.name} ({p.count})
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {error && (
        <p className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {loading && (
        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600">
          正在并发检索全网（Bing 招投标 + 上海/浙江/安徽政采云 + 重庆政府采购网 +
          本地库）并由 AI 抽取招标单位与招标网站，请稍候约 5~12 秒...
        </div>
      )}

      {result && !loading && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3">
            <div className="text-sm text-slate-700">
              当前反查种子：
              <span className="font-bold text-slate-900">
                {result.seedUnitName}
              </span>
            </div>
            <button
              type="button"
              disabled={trackedWinners[result.seedUnitName]}
              onClick={() => void trackWinnerUnit(result.seedUnitName)}
              className="rounded bg-amber-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-600 disabled:opacity-60"
            >
              {trackedWinners[result.seedUnitName]
                ? "✓ 已收录至中标单位库（定期扫描中）"
                : "⭐ 将该单位收录至「中标单位库」并定期扫描"}
            </button>
          </div>

          {/* 1. 战果统计 */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-xs text-slate-500">关联中标/招标公告</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {result.totalAnnouncements}
              </div>
              {result.mode === "live" && (
                <div className="text-xs text-emerald-600">
                  本次全网新入库 +{result.liveSavedCount}
                </div>
              )}
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-xs text-slate-500">挖出招标/采购单位</div>
              <div className="mt-1 text-2xl font-bold text-blue-700">
                {result.discoveredPurchasers.length}
              </div>
              <div className="text-xs text-slate-400">潜在终端客户</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-xs text-slate-500">挖出中标/集成商</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700">
                {result.discoveredWinners.length}
              </div>
              <div className="text-xs text-slate-400">潜在渠道/同行</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-xs text-slate-500">发现招标网站</div>
              <div className="mt-1 text-2xl font-bold text-amber-700">
                {result.discoveredSites.length}
              </div>
              <div className="text-xs text-amber-600">
                其中新发现{" "}
                {
                  result.discoveredSites.filter(
                    (s) => !s.alreadyConfigured && !addedSites[s.host],
                  ).length
                }{" "}
                个
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="text-xs text-slate-500">新增入库商机</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                +{result.opportunitiesCreated}
              </div>
              <div className="text-xs text-slate-400">已自动去重入看板</div>
            </div>
          </div>

          {siteNotice && (
            <p className="rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {siteNotice}
            </p>
          )}

          {/* 2. 发现的招标网站 */}
          {result.discoveredSites.length > 0 && (
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-base font-bold text-slate-900">
                通过反查发现的招标网站（{result.discoveredSites.length} 个）
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                从「{result.seedUnitName}」关联公告中提取的发布站点域名，未收录的新网站可一键加入站点配置持续监控。
              </p>
              <div className="mt-3 divide-y divide-slate-100">
                {result.discoveredSites.map((s) => {
                  const isAdded = s.alreadyConfigured || addedSites[s.host];
                  return (
                    <div
                      key={s.host}
                      className="flex flex-wrap items-center gap-2 py-2.5 text-sm"
                    >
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
                      {isAdded ? (
                        <span className="rounded bg-green-100 px-2 py-0.5 text-xs text-green-700">
                          已收录站点
                        </span>
                      ) : (
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                          新发现招标网站
                        </span>
                      )}
                      <a
                        href={s.sampleUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="max-w-md truncate text-xs text-slate-500 hover:underline"
                      >
                        例：{s.sampleTitle}
                      </a>
                      {!isAdded && (
                        <button
                          type="button"
                          disabled={addingSite === s.host}
                          onClick={() => void addDiscoveredSite(s)}
                          className="ml-auto rounded bg-amber-600 px-2.5 py-1 text-xs text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          {addingSite === s.host
                            ? "收录中..."
                            : "+ 收录到站点配置"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 3. 双栏：挖出的招标单位 & 关联中标单位（点击任意单位继续下一跳！） */}
          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-base font-bold text-blue-900">
                挖出的招标/采购单位（{result.discoveredPurchasers.length}）
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                种子单位服务过的业主/采购方，点「继续反查」挖它发过的其他项目和竞品中标方。
              </p>
              {result.discoveredPurchasers.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  本次未提取到其他采购单位（可看下方原文明细）。
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {result.discoveredPurchasers.map((u) => (
                    <div
                      key={u.name}
                      className="rounded border border-slate-100 bg-slate-50 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-slate-900">
                          {u.name}
                        </span>
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-xs text-blue-700">
                          {u.count} 条
                        </span>
                        {u.regions[0] && (
                          <span className="text-xs text-slate-400">
                            {u.regions[0]}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => void executeSearch(u.name, mode)}
                          className="ml-auto rounded bg-blue-700 px-2.5 py-1 text-xs text-white hover:bg-blue-800"
                        >
                          继续反查 →
                        </button>
                      </div>
                      <a
                        href={u.sampleUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 block truncate text-xs text-slate-500 hover:text-blue-600 hover:underline"
                      >
                        {u.sampleTitle}
                        {u.sampleAmount ? `（${u.sampleAmount}）` : ""}
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-base font-bold text-emerald-900">
                挖出的中标/集成商单位（{result.discoveredWinners.length}）
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                关联中标集成商，点「继续反查」顺藤摸瓜查它在全国还中了哪些单位的标。
              </p>
              {result.discoveredWinners.length === 0 ? (
                <p className="mt-3 text-xs text-slate-400">
                  本次未提取到其他中标单位。
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {result.discoveredWinners.map((u) => (
                    <div
                      key={u.name}
                      className="rounded border border-slate-100 bg-slate-50 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-slate-900">
                          {u.name}
                        </span>
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs text-emerald-700">
                          {u.count} 条
                        </span>
                        {u.regions[0] && (
                          <span className="text-xs text-slate-400">
                            {u.regions[0]}
                          </span>
                        )}
                        <div className="ml-auto flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={trackedWinners[u.name]}
                            onClick={() => void trackWinnerUnit(u.name)}
                            className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                          >
                            {trackedWinners[u.name] ? "✓ 已跟踪" : "⭐ 跟踪打标"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void executeSearch(u.name, mode)}
                            className="rounded bg-emerald-700 px-2.5 py-1 text-xs text-white hover:bg-emerald-800"
                          >
                            继续反查 →
                          </button>
                        </div>
                      </div>
                      <a
                        href={u.sampleUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 block truncate text-xs text-slate-500 hover:text-blue-600 hover:underline"
                      >
                        {u.sampleTitle}
                        {u.sampleAmount ? `（${u.sampleAmount}）` : ""}
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 4. 完整关联公告列表 */}
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-base font-bold text-slate-900">
              关联中标/招标公告明细（{result.announcements.length} 条）
            </h2>
            {result.announcements.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                全网及本地库均未找到「{result.seedUnitName}」的招投标记录，可尝试去掉前缀地名或缩短关键词再试。
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {result.announcements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded border border-slate-200 p-3 hover:bg-slate-50"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded bg-slate-900 px-2 py-0.5 text-white">
                        {a.opportunityType}
                      </span>
                      {a.isLiveNew && (
                        <span className="rounded bg-emerald-100 px-2 py-0.5 font-medium text-emerald-700">
                          本次全网新挖
                        </span>
                      )}
                      {a.siteHost && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-600">
                          {a.siteHost}
                        </span>
                      )}
                      {a.region && (
                        <span className="text-slate-500">{a.region}</span>
                      )}
                      {a.amount && (
                        <span className="font-medium text-amber-700">
                          {a.amount}
                        </span>
                      )}
                      {a.publishDate && (
                        <span className="ml-auto text-slate-400">
                          {a.publishDate}
                        </span>
                      )}
                    </div>
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 block font-medium text-blue-700 hover:underline"
                    >
                      {a.title}
                    </a>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>
                        招标方：
                        {a.purchaser ? (
                          <button
                            type="button"
                            onClick={() =>
                              void executeSearch(a.purchaser!, mode)
                            }
                            className="text-blue-700 underline decoration-dotted hover:text-blue-900"
                          >
                            {a.purchaser}
                          </button>
                        ) : (
                          "—"
                        )}
                      </span>
                      <span>
                        中标方：
                        {a.winner ? (
                          <button
                            type="button"
                            onClick={() => void executeSearch(a.winner!, mode)}
                            className="text-emerald-700 underline decoration-dotted hover:text-emerald-900"
                          >
                            {a.winner}
                          </button>
                        ) : (
                          "—"
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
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
          加载飞轮反查中...
        </main>
      }
    >
      <FlywheelContent />
    </Suspense>
  );
}
