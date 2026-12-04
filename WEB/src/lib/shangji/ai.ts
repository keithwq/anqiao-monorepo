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
            '从招标/中标公告原文抽取字段，只返回JSON：{"purchaser":采购单位,"winner":中标单位,"amount":金额,"publishDate":YYYY-MM-DD,"region":省市,"summary":50字内摘要}。无法确定填null，禁止编造。',
        },
        { role: "user", content: text.slice(0, 6000) },
      ],
    });
    const raw = result.choices[0]?.message?.content;
    if (!raw) return {};
    return JSON.parse(raw) as ExtractedAnnouncement;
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
