const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

export function apiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_PATH}${normalized}`;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string }).error || `请求失败 (${res.status})`,
    );
  }
  return data as T;
}

export function formatDateShort(raw: string | Date | null | undefined): string {
  if (!raw) return "近期";
  const s = typeof raw === "string" ? raw : raw.toISOString();
  return s.slice(0, 10);
}

export function roleLabel(role: string): string {
  switch (role) {
    case "BUYER":
      return "终端采购方 · 甲方";
    case "INTEGRATOR":
      return "中标集成商 · 乙方";
    case "BOTH":
      return "甲乙兼有";
    case "COMPETITOR":
      return "同业竞品 · 友商";
    default:
      return role;
  }
}

export function stageLabel(stage: string): string {
  switch (stage) {
    case "EXISTING":
      return "现有客户";
    case "POTENTIAL":
      return "潜在客户";
    case "DISCOVERED":
      return "标讯新发现";
    case "COMPETITOR":
      return "竞品监控";
    case "IGNORED":
      return "暂不跟进";
    default:
      return stage;
  }
}

export function noticeTypeLabel(t: string): string {
  switch (t) {
    case "AWARD":
      return "中标结果";
    case "BIDDING":
      return "招标采购";
    case "INTENT":
      return "采购意向";
    case "CONTRACT":
      return "采购合同";
    default:
      return "标讯公告";
  }
}
