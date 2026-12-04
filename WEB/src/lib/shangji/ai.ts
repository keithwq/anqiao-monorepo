import "dotenv/config";
import OpenAI from "openai";

let ai: OpenAI | null = null;

function getClient(): OpenAI | null {
  if (!process.env.AI_API_KEY) return null;
  if (!ai) {
    ai = new OpenAI({
      baseURL: process.env.AI_BASE_URL,
      apiKey: process.env.AI_API_KEY,
    });
  }
  return ai;
}

export interface ExtractedAnnouncement {
  purchaser?: string | null;
  winner?: string | null;
  amount?: string | null;
  publishDate?: string | null;
  region?: string | null;
  summary?: string | null;
}

function coerceStr(v: unknown, maxLen = 185): string | null {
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

export async function extractAnnouncement(
  text: string,
): Promise<ExtractedAnnouncement> {
  const client = getClient();
  if (!client) return {};

  try {
    const result = await client.chat.completions.create({
      model: process.env.AI_MODEL!,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            '从招标/中标/合同公告原文抽取字段，只返回JSON，所有值必须是字符串或null（多家中标用顿号拼接成字符串，金额带单位如"36万元"或"360000元"）：{"purchaser":采购单位,"winner":中标或成交供应商,"amount":金额字符串,"publishDate":"YYYY-MM-DD","region":省市,"summary":50字内摘要}。无法确定填null，禁止编造。',
        },
        { role: "user", content: text.slice(0, 6000) },
      ],
    });
    const raw = result.choices[0]?.message?.content;
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      purchaser: coerceStr(parsed.purchaser, 185),
      winner: coerceStr(parsed.winner, 185),
      amount: coerceStr(parsed.amount, 120),
      publishDate: coerceStr(parsed.publishDate, 30),
      region: coerceStr(parsed.region, 80),
      summary: coerceStr(parsed.summary, 180),
    };
  } catch {
    return {};
  }
}

export async function pingAI(): Promise<boolean> {
  const client = getClient();
  if (!client) return false;
  try {
    await client.chat.completions.create({
      model: process.env.AI_MODEL!,
      max_tokens: 10,
      messages: [{ role: "user", content: "ping" }],
    });
    return true;
  } catch {
    return false;
  }
}
