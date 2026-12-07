import "dotenv/config";
import OpenAI from "openai";
import { db } from "./db";
import { normalizeUnitName } from "./normalize";
import { fetchWebSearch } from "./crawler/websearch";
import { fetchHtml } from "./crawler/fetcher";

export interface WinnerContact {
  type: "mobile" | "phone" | "email" | "website" | "address" | "person";
  value: string;
  label?: string;
  source: string;
  updatedAt: string;
}

let aiClient: OpenAI | null = null;
function getAI(): OpenAI | null {
  if (!process.env.AI_API_KEY) return null;
  if (!aiClient) {
    aiClient = new OpenAI({
      baseURL: process.env.AI_BASE_URL,
      apiKey: process.env.AI_API_KEY,
      timeout: 25000,
      maxRetries: 1,
    });
  }
  return aiClient;
}

function nowDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * 合并去重联系方式列表（保留已有手动录入与新采集结果）
 */
export function mergeContacts(
  existing: WinnerContact[],
  incoming: WinnerContact[],
): WinnerContact[] {
  const map = new Map<string, WinnerContact>();
  for (const c of existing) {
    if (!c?.value) continue;
    const key = `${c.type}::${c.value.trim().toLowerCase()}`;
    map.set(key, c);
  }
  for (const c of incoming) {
    if (!c?.value) continue;
    const cleanVal = c.value.trim();
    if (cleanVal.length < 2) continue;
    const key = `${c.type}::${cleanVal.toLowerCase()}`;
    if (!map.has(key)) {
      map.set(key, { ...c, value: cleanVal });
    }
  }
  return Array.from(map.values()).slice(0, 30);
}

export function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * 利用 AI 从公告原文与全网搜索摘要中精准提取属于【目标中标公司】的联系方式，
 * 避免把招标代理机构或采购人的电话误当成中标公司电话。
 */
async function extractContactsByAI(
  companyName: string,
  corpus: string,
  sourceLabel: string,
): Promise<WinnerContact[]> {
  const client = getAI();
  if (!client || corpus.trim().length < 20) return [];

  try {
    const res = await client.chat.completions.create({
      model: process.env.AI_MODEL!,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `你是企业线索信息抽取助手。只提取明确属于目标公司「${companyName}」本体的公开联系方式，严禁把招标代理机构、采购单位/甲方、或无关网站的电话混入。
返回严格 JSON：
{"contacts":[{"type":"mobile|phone|email|website|address|person","value":"值","label":"如：法定代表人/销售热线/企业官网/注册地址"}]}
没有确定的联系方式就返回 {"contacts":[]}，禁止编造。`,
        },
        { role: "user", content: corpus.slice(0, 6000) },
      ],
    });
    const raw = res.choices[0]?.message?.content;
    if (!raw) return [];
    const parsed = JSON.parse(raw) as {
      contacts?: Array<{ type?: string; value?: string; label?: string }>;
    };
    const allowed = new Set([
      "mobile",
      "phone",
      "email",
      "website",
      "address",
      "person",
    ]);
    const today = nowDateStr();
    return (parsed.contacts ?? [])
      .filter(
        (c) =>
          c.type &&
          allowed.has(c.type) &&
          typeof c.value === "string" &&
          c.value.trim().length >= 2 &&
          !/\*|未知|暂无|无/.test(c.value),
      )
      .map((c) => ({
        type: c.type as WinnerContact["type"],
        value: c.value!.trim(),
        label: c.label?.trim() || undefined,
        source: sourceLabel,
        updatedAt: today,
      }));
  } catch {
    return [];
  }
}

/**
 * 兜底正则：仅当片段紧邻目标公司名出现时提取公开手机号/座机/邮箱
 */
function extractNearbyRegexContacts(
  companyName: string,
  text: string,
  sourceLabel: string,
): WinnerContact[] {
  const short = companyName.replace(
    /(有限责任公司|股份有限公司|集团有限公司|有限公司|公司)$/,
    "",
  );
  const key = short.length >= 3 ? short : companyName;
  const today = nowDateStr();
  const out: WinnerContact[] = [];

  let from = 0;
  let hits = 0;
  while (hits < 4) {
    const idx = text.indexOf(key, from);
    if (idx < 0) break;
    hits++;
    from = idx + key.length;

    const windowText = text.slice(Math.max(0, idx - 80), idx + 380);
    const mobiles = windowText.match(/(?<!\d)1[3-9]\d{9}(?!\d)/g) ?? [];
    for (const m of mobiles) {
      out.push({ type: "mobile", value: m, label: "手机号", source: sourceLabel, updatedAt: today });
    }
    const phones =
      windowText.match(/(?<!\d)(?:0\d{2,3}[-－]\d{7,8}|400[-－]?\d{3}[-－]?\d{4})(?!\d)/g) ??
      [];
    for (const p of phones) {
      out.push({ type: "phone", value: p, label: "座机/热线", source: sourceLabel, updatedAt: today });
    }
    const emails =
      windowText.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) ?? [];
    for (const e of emails) {
      out.push({ type: "email", value: e, label: "邮箱", source: sourceLabel, updatedAt: today });
    }
  }
  return out;
}

/**
 * 为指定中标单位自动搜集公开联系方式：
 * 1) 本地已入库关联公告正文 + 已解析 PDF/Word/Excel 附件（合同/结果公告常直接载明供应商电话、联系人、地址）
 * 2) 全网 360 公开检索（企业官网、企业公开黄页/工商摘要联系方式）
 */
export async function collectWinnerContacts(
  companyName: string,
): Promise<WinnerContact[]> {
  const clean = companyName.trim();
  const norm = normalizeUnitName(clean);
  const results: WinnerContact[] = [];

  // 1. 从本地库该单位关联的公告正文 + 附件全文中提取
  const related = await db.announcement.findMany({
    where: {
      OR: [
        { winner: { contains: norm } },
        { content: { contains: norm } },
        { attachmentText: { contains: norm } },
      ],
    },
    select: { title: true, content: true, attachmentText: true, url: true },
    orderBy: { publishDate: "desc" },
    take: 8,
  });

  if (related.length > 0) {
    const annCorpus = related
      .map((a) => {
        const bodyPart = (a.content ?? "").slice(0, 2800);
        let attPart = "";
        if (a.attachmentText) {
          const idx = a.attachmentText.indexOf(norm.slice(0, 6));
          attPart =
            idx >= 0
              ? a.attachmentText.slice(Math.max(0, idx - 200), idx + 1200)
              : a.attachmentText.slice(0, 800);
        }
        return `【公告】${a.title}\n${bodyPart}${attPart ? `\n【附件片段】${attPart}` : ""}`;
      })
      .join("\n\n");
    const fromAnnAI = await extractContactsByAI(clean, annCorpus, "中标公告/附件");
    const fromAnnRx = extractNearbyRegexContacts(clean, annCorpus, "中标公告/附件");
    results.push(...fromAnnAI, ...fromAnnRx);
  }

  // 若本地中标公告正文/附件已提取到明确电话，优先直接返回，减少无谓的外部搜索引擎消耗
  const hasLocalPhone = results.some(
    (c) => c.type === "mobile" || c.type === "phone",
  );
  if (hasLocalPhone) {
    return mergeContacts([], results);
  }

  // 2. 全网公开检索企业电话/官网/地址（此处不限制仅政务网，允许企业官网与公开名录）
  try {
    const webItems = await fetchWebSearch(
      `${clean} 联系电话 地址,${clean} 官网 联系我们`,
      { excludeCommercial: false, preferGov: false },
    );

    if (webItems.length > 0) {
      const snippetCorpus = webItems
        .slice(0, 10)
        .map(
          (item) =>
            `[来源:${item.url}]\n标题:${item.title}\n摘要:${item.snippet ?? ""}`,
        )
        .join("\n\n");

      const fromWebAI = await extractContactsByAI(
        clean,
        snippetCorpus,
        "全网公开检索",
      );
      const fromWebRx = extractNearbyRegexContacts(
        clean,
        snippetCorpus,
        "全网公开检索",
      );
      results.push(...fromWebAI, ...fromWebRx);

      // 若发现疑似企业官网（非聚合站/政务站），尝试抓一页补充联系方式
      const aggHosts = [
        "qcc.com",
        "tianyancha.com",
        "aiqicha.baidu.com",
        "qixin.com",
        "bidcenter.com.cn",
        "bidizhaobiao.com",
        "zhiliaobiaoxun.com",
        "gov.cn",
      ];
      const officialCandidate = webItems.find((item) => {
        try {
          const h = new URL(item.url).hostname.toLowerCase();
          return (
            !aggHosts.some((a) => h === a || h.endsWith(`.${a}`)) &&
            (item.title.includes(clean.slice(0, 4)) ||
              item.title.includes("官网") ||
              item.title.includes("联系"))
          );
        } catch {
          return false;
        }
      });

      if (officialCandidate) {
        try {
          const origin = new URL(officialCandidate.url).origin;
          results.push({
            type: "website",
            value: origin,
            label: "疑似官网",
            source: "全网公开检索",
            updatedAt: nowDateStr(),
          });
          const html = await fetchHtml(officialCandidate.url);
          const text = html
            .replace(/<script[\s\S]*?<\/script>/gi, " ")
            .replace(/<style[\s\S]*?<\/style>/gi, " ")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          if (text.length > 50) {
            const fromSiteAI = await extractContactsByAI(
              clean,
              text.slice(0, 5000),
              `官网(${new URL(officialCandidate.url).hostname})`,
            );
            results.push(...fromSiteAI);
          }
        } catch {
          // 官网抓不到不影响已有结果
        }
      }
    }
  } catch (e) {
    console.warn(`[contacts] 全网搜集 ${clean} 失败:`, (e as Error).message);
  }

  return mergeContacts([], results);
}
