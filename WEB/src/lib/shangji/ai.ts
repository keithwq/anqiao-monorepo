import "dotenv/config";
import OpenAI from "openai";

let ai: OpenAI | null = null;

function getClient(): OpenAI | null {
  if (!process.env.AI_API_KEY) return null;
  if (!ai) {
    ai = new OpenAI({
      baseURL: process.env.AI_BASE_URL,
      apiKey: process.env.AI_API_KEY,
      timeout: 25000,
      maxRetries: 1,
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

export interface AnnouncementAIBrief {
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

export interface WinnerAIProfile {
  positioning: string;
  coreStrengths: string[];
  typicalClients: string;
  cooperationAngle: string;
  priority: "高" | "中" | "低";
  formattedNotes: string;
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

function coerceStrArray(v: unknown, maxItems = 6, maxLen = 120): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x) => coerceStr(x, maxLen))
    .filter((s): s is string => Boolean(s))
    .slice(0, maxItems);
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

/**
 * AI 大模型深度提炼单条招投标公告 + 附件全文的核心商机简报
 */
export async function analyzeAnnouncementBrief(input: {
  title: string;
  content?: string | null;
  attachmentText?: string | null;
  purchaser?: string | null;
  winner?: string | null;
  amount?: string | null;
  region?: string | null;
}): Promise<AnnouncementAIBrief> {
  const client = getClient();
  if (!client) {
    throw new Error("未配置 AI 大模型接口（AI_API_KEY）");
  }

  const corpus = [
    `标题：${input.title}`,
    input.region ? `地区：${input.region}` : "",
    input.purchaser ? `已知采购单位：${input.purchaser}` : "",
    input.winner ? `已知中标单位：${input.winner}` : "",
    input.amount ? `已知金额：${input.amount}` : "",
    input.content ? `\n【公告正文】\n${input.content.slice(0, 5500)}` : "",
    input.attachmentText
      ? `\n【附件提取文本】\n${input.attachmentText.slice(0, 4500)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const res = await client.chat.completions.create({
    model: process.env.AI_MODEL!,
    temperature: 0.1,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `你是中科安樵（主营智慧养老毫米波跌倒/睡眠监测雷达、无感守护仪、健康监测一体机与智慧养老管理平台）的资深招投标情报分析师。
请从原始公告与附件中去粗取精，提炼销售/渠道团队最关心的关键信息，严格返回 JSON（缺失字段填 null，禁止编造电话或金额）：
{
  "oneLineSummary": "30-60字一句话讲清楚谁买什么、干什么、规模如何",
  "projectType": "如：长护险服务 / 适老化改造 / 智慧养老平台 / 硬件设备采购 / 护理院建设",
  "budgetOrAmount": "预算或中标金额（带单位）或 null",
  "keyDates": "发布/开标/截标/工期等关键时间汇总，或 null",
  "purchaserInfo": { "name": "甲方采购单位名称", "contactPerson": "甲方联系人", "phone": "甲方联系电话（不含代理机构）" },
  "winnerInfo": { "name": "中标/成交供应商名称", "contactPerson": "中标方联系人", "phone": "中标方联系电话", "address": "中标方地址" },
  "coreRequirements": ["提炼3-6条最关键的设备清单、数量、技术指标、服务内容或资质要求"],
  "anqiaoFit": "高 或 中 或 低",
  "actionAdvice": "40-80字具体跟进建议（如：找中标集成商切入雷达供货，或提前对接甲方做方案交流）"
}`,
      },
      { role: "user", content: corpus },
    ],
  });

  const raw = res.choices[0]?.message?.content;
  if (!raw) throw new Error("AI 未返回有效分析内容");
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const pInfo = (parsed.purchaserInfo ?? {}) as Record<string, unknown>;
  const wInfo = (parsed.winnerInfo ?? {}) as Record<string, unknown>;
  const rawFit = String(parsed.anqiaoFit ?? "中");
  const anqiaoFit: "高" | "中" | "低" =
    rawFit.includes("高") ? "高" : rawFit.includes("低") ? "低" : "中";

  return {
    oneLineSummary:
      coerceStr(parsed.oneLineSummary, 200) || input.title.slice(0, 120),
    projectType: coerceStr(parsed.projectType, 60) || "招投标项目",
    budgetOrAmount: coerceStr(parsed.budgetOrAmount, 120) || input.amount || null,
    keyDates: coerceStr(parsed.keyDates, 160),
    purchaserInfo: {
      name: coerceStr(pInfo.name, 160) || input.purchaser || null,
      contactPerson: coerceStr(pInfo.contactPerson, 60),
      phone: coerceStr(pInfo.phone, 60),
    },
    winnerInfo: {
      name: coerceStr(wInfo.name, 160) || input.winner || null,
      contactPerson: coerceStr(wInfo.contactPerson, 60),
      phone: coerceStr(wInfo.phone, 60),
      address: coerceStr(wInfo.address, 180),
    },
    coreRequirements: coerceStrArray(parsed.coreRequirements, 6, 140),
    anqiaoFit,
    actionAdvice:
      coerceStr(parsed.actionAdvice, 240) ||
      "建议结合中标方历史项目判断其集成能力，重点对接无感监测硬件供货。",
  };
}

/**
 * AI 大模型为中标单位提炼业务画像、典型甲方与合作切入点
 */
export async function summarizeWinnerProfile(input: {
  name: string;
  tags: string[];
  regions: string[];
  projects: Array<{
    title: string;
    purchaser: string | null;
    amount: string | null;
    publishDate: string | null;
    region: string | null;
  }>;
}): Promise<WinnerAIProfile> {
  const client = getClient();
  if (!client) {
    throw new Error("未配置 AI 大模型接口（AI_API_KEY）");
  }

  const projectLines = input.projects
    .slice(0, 12)
    .map(
      (p, i) =>
        `${i + 1}. ${p.title} | 甲方:${p.purchaser ?? "未知"} | 金额:${p.amount ?? "未知"} | 地区:${p.region ?? "未知"} | 日期:${p.publishDate ?? "未知"}`,
    )
    .join("\n");

  const res = await client.chat.completions.create({
    model: process.env.AI_MODEL!,
    temperature: 0.1,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `你是中科安樵（主营智慧养老毫米波跌倒/睡眠监测雷达、无感守护仪、健康监测一体机与智慧养老平台）的渠道开发总监。
根据该中标单位的历次中标项目，提炼一份简明、可直接用于商务拓展的企业画像，严格返回 JSON：
{
  "positioning": "25-50字精准定位（如：华东地区专注长护险与适老化智能化改造的系统集成商）",
  "coreStrengths": ["2-4个核心中标方向关键词"],
  "typicalClients": "20-45字典型甲方类型与覆盖区域",
  "cooperationAngle": "40-80字面向该中标单位的合作切入建议（具体说明安樵哪些产品可嵌入其标书或渠道供货）",
  "priority": "高 或 中 或 低"
}`,
      },
      {
        role: "user",
        content: `中标单位：${input.name}\n已有标签：${input.tags.join("、") || "无"}\n覆盖地区：${input.regions.join("、") || "未知"}\n中标项目清单：\n${projectLines || "暂无明细"}`,
      },
    ],
  });

  const raw = res.choices[0]?.message?.content;
  if (!raw) throw new Error("AI 未返回有效画像");
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const positioning =
    coerceStr(parsed.positioning, 140) || "养老/政企领域中标服务商";
  const coreStrengths = coerceStrArray(parsed.coreStrengths, 4, 30);
  const typicalClients =
    coerceStr(parsed.typicalClients, 120) ||
    (input.regions.join("、") || "多地政务与养老机构");
  const cooperationAngle =
    coerceStr(parsed.cooperationAngle, 200) ||
    "可对接其智慧养老与适老化改造项目，提供毫米波雷达与健康监测硬件配套。";
  const rawPrio = String(parsed.priority ?? "中");
  const priority: "高" | "中" | "低" =
    rawPrio.includes("高") ? "高" : rawPrio.includes("低") ? "低" : "中";

  const formattedNotes = `【AI画像 · 优先级:${priority}】${positioning}｜擅长：${coreStrengths.join("/") || "养老项目"}｜典型甲方：${typicalClients}｜切入建议：${cooperationAngle}`;

  return {
    positioning,
    coreStrengths,
    typicalClients,
    cooperationAngle,
    priority,
    formattedNotes,
  };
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
