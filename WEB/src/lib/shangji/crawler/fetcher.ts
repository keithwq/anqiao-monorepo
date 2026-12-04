import axios from "axios";
import type { AxiosInstance } from "axios";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const cookieStore = new Map<string, string>();

function getClient(host: string): AxiosInstance {
  return axios.create({
    timeout: 25000,
    maxRedirects: 0,
    validateStatus: () => true,
    headers: {
      "User-Agent": UA,
      "Accept-Language": "zh-CN,zh;q=0.9",
      ...(cookieStore.get(host) ? { Cookie: cookieStore.get(host) } : {}),
    },
  });
}

function storeCookies(
  host: string,
  setCookies: string[] | undefined,
): void {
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
    const res = await client.get(current, {
      headers: {
        Referer: `https://${host}/`,
        ...(cookieStore.get(host) ? { Cookie: cookieStore.get(host) } : {}),
      },
      params,
    });
    storeCookies(host, res.headers["set-cookie"]);

    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      current = res.headers.location.startsWith("http")
        ? res.headers.location
        : new URL(res.headers.location, current).href;
      continue;
    }
    if (res.status === 200) return res.data;
    throw new Error(`抓取失败 ${res.status}: ${current}`);
  }
  throw new Error(`重定向次数过多: ${url}`);
}

export async function fetchHtml(url: string): Promise<string> {
  return String(await getWithSession(url));
}
