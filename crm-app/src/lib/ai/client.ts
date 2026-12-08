import OpenAI from "openai";

let cachedClient: OpenAI | null = null;

export function getAIClient(): OpenAI | null {
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new OpenAI({
      baseURL: process.env.AI_BASE_URL || undefined,
      apiKey,
      timeout: 25000,
      maxRetries: 1,
    });
  }
  return cachedClient;
}

export function getAIModel(): string {
  return process.env.AI_MODEL || "glm-5.3";
}

export function coerceStr(v: unknown, maxLen = 220): string | null {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) {
    const joined = v
      .map((x) => (x === null || x === undefined ? "" : String(x).trim()))
      .filter((s) => s && s !== "null" && s !== "undefined")
      .join("、");
    return joined ? joined.slice(0, maxLen) : null;
  }
  if (typeof v === "number") {
    return Number.isFinite(v) ? String(v).slice(0, maxLen) : null;
  }
  if (typeof v === "object") return null;
  const s = String(v).trim();
  if (!s || s === "null" || s === "undefined" || s === "无") return null;
  return s.slice(0, maxLen);
}

export function coerceStrArray(
  v: unknown,
  maxItems = 6,
  maxLen = 140,
): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => coerceStr(x, maxLen))
    .filter((s): s is string => Boolean(s))
    .slice(0, maxItems);
}

export function parseJsonSafe(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  try {
    const obj = JSON.parse(trimmed);
    return obj && typeof obj === "object" ? (obj as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
