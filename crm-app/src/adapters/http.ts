import axios, { type AxiosInstance } from "axios";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const cookieStore = new Map<string, string>();
const hostQueues = new Map<string, Promise<void>>();
const hostLastReqAt = new Map<string, number>();

/**
 * 单域名礼貌限速器：同一域名串行排队 + 最小延迟与随机抖动，防止触发政务站限流/反爬。
 */
export async function throttleHost(
  hostOrUrl: string,
  minDelayMs = 450,
  jitterMs = 300,
): Promise<void> {
  let host = hostOrUrl;
  if (hostOrUrl.startsWith("http")) {
    try {
      host = new URL(hostOrUrl).hostname.toLowerCase();
    } catch {
      host = hostOrUrl.toLowerCase();
    }
  } else {
    host = hostOrUrl.toLowerCase();
  }

  const prev = hostQueues.get(host) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  hostQueues.set(host, next);

  await prev;
  try {
    const last = hostLastReqAt.get(host) ?? 0;
    const wait =
      last > 0
        ? minDelayMs + Math.floor(Math.random() * jitterMs) - (Date.now() - last)
        : 0;
    if (wait > 0) {
      await new Promise((r) => setTimeout(r, wait));
    }
    hostLastReqAt.set(host, Date.now());
  } finally {
    release();
  }
}

function getClient(host: string): AxiosInstance {
  return axios.create({
    timeout: 22000,
    maxRedirects: 0,
    validateStatus: () => true,
    headers: {
      "User-Agent": UA,
      "Accept-Language": "zh-CN,zh;q=0.9",
      ...(cookieStore.get(host) ? { Cookie: cookieStore.get(host) } : {}),
    },
  });
}

function storeCookies(host: string, setCookies: string[] | undefined): void {
  if (!setCookies || setCookies.length === 0) return;
  const existing = new Map<string, string>();
  const prev = cookieStore.get(host);
  if (prev) {
    for (const pair of prev.split(";")) {
      const idx = pair.indexOf("=");
      if (idx > 0) {
        existing.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
      }
    }
  }
  for (const raw of setCookies) {
    const first = raw.split(";")[0];
    const idx = first.indexOf("=");
    if (idx > 0) {
      existing.set(first.slice(0, idx).trim(), first.slice(idx + 1).trim());
    }
  }
  cookieStore.set(
    host,
    Array.from(existing.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; "),
  );
}

export async function getWithSession(
  url: string,
  params?: Record<string, unknown>,
): Promise<unknown> {
  const host = new URL(url).host;
  const client = getClient(host);

  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    await throttleHost(current, 450, 300);
    const res = await client.get(current, {
      headers: {
        Referer: `https://${host}/`,
        ...(cookieStore.get(host) ? { Cookie: cookieStore.get(host) } : {}),
      },
      params: hop === 0 ? params : undefined,
    });
    storeCookies(host, res.headers["set-cookie"]);

    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      current = res.headers.location.startsWith("http")
        ? res.headers.location
        : new URL(res.headers.location, current).href;
      continue;
    }
    if (res.status >= 400) {
      throw new Error(`HTTP ${res.status} on ${current}`);
    }
    return res.data;
  }
  throw new Error(`Too many redirects for ${url}`);
}

export async function fetchHtmlClean(url: string): Promise<{ html: string; text: string }> {
  const data = await getWithSession(url);
  const html = typeof data === "string" ? data : String(data ?? "");
  const text = html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { html, text };
}

export const DEFAULT_UA = UA;
