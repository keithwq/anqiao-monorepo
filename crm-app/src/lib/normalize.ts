import crypto from "node:crypto";

/**
 * 规范化公司/机构名称用于去重与反查匹配：
 * 去空白、去括号内地域/补充说明、去常见“分公司/办事处”后缀。
 */
export function normalizeOrgName(raw: unknown): string {
  if (!raw) return "";
  const str = Array.isArray(raw)
    ? raw.map((x) => String(x ?? "")).join("、")
    : typeof raw === "string"
      ? raw
      : String(raw);
  let s = str.replace(/[\s\u3000]+/g, "");
  s = s.replace(/[（(【\[][^）)】\]]*[）)】\]]/g, "");
  s = s.replace(/(分公司|办事处|项目部)$/, "");
  return s.trim().slice(0, 180);
}

/**
 * 从可能包含多家中标方/联合体的字符串拆出独立公司名列表
 */
export function splitOrgNames(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const cleaned = raw
    .replace(/（联合体[^）]*）|\(联合体[^)]*\)/g, "")
    .replace(/^(中标人|中标供应商|成交供应商|采购人|采购单位)[：:]\s*/g, "");
  const parts = cleaned
    .split(/[、，,;；\n\/]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4 && s.length <= 80)
    .filter((s) => !/^(无|暂无|详见|见附件|不适用|null|undefined)$/i.test(s));
  return Array.from(new Set(parts));
}

/**
 * URL 去重哈希（避免 MySQL 唯一索引长度超 768 字节）
 */
export function hashUrl(url: string): string {
  return crypto.createHash("sha256").update(url.trim()).digest("hex");
}

/**
 * 将中文金额文本解析为「万元」数值，便于排序与早报筛选
 */
export function parseAmountWan(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const text = raw.replace(/[,，\s]/g, "");
  const yiMatch = text.match(/(\d+(?:\.\d+)?)\s*亿/);
  if (yiMatch) return Number((parseFloat(yiMatch[1]) * 10000).toFixed(2));
  const wanMatch = text.match(/(\d+(?:\.\d+)?)\s*万/);
  if (wanMatch) return Number(parseFloat(wanMatch[1]).toFixed(2));
  const yuanMatch = text.match(/(\d+(?:\.\d+)?)\s*元/);
  if (yuanMatch) {
    const val = parseFloat(yuanMatch[1]);
    if (Number.isFinite(val) && val > 0) {
      return Number((val / 10000).toFixed(2));
    }
  }
  const pureNum = text.match(/^(\d+(?:\.\d+)?)$/);
  if (pureNum) {
    const val = parseFloat(pureNum[1]);
    if (val >= 1000) return Number((val / 10000).toFixed(2));
  }
  return null;
}

/**
 * 根据标题推断公告类型
 */
export function inferNoticeType(
  title: string,
  hint?: string,
): "BIDDING" | "AWARD" | "CONTRACT" | "INTENT" | "OTHER" {
  const s = `${title} ${hint ?? ""}`;
  if (/采购意向|意向公开/.test(s)) return "INTENT";
  if (/合同公告|采购合同|合同公示/.test(s)) return "CONTRACT";
  if (/中标|成交|结果公告|结果公示|候选人/.test(s)) return "AWARD";
  if (/招标|采购公告|磋商|询价|单一来源|竞价|比选/.test(s)) return "BIDDING";
  return "OTHER";
}
