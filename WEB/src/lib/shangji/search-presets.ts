export interface KeywordPresetGroup {
  label: string;
  keywords: string[];
}

export const KEYWORD_PRESET_GROUPS: KeywordPresetGroup[] = [
  {
    label: "长护险 / 照护服务",
    keywords: [
      "长期护理险",
      "长护险",
      "长期护理保险",
      "失能评估",
      "居家上门护理",
      "照护服务",
    ],
  },
  {
    label: "核心硬件 / 无感监测",
    keywords: [
      "毫米波雷达",
      "跌倒监测",
      "跌倒报警",
      "睡眠监测",
      "生命体征",
      "健康监测",
      "无感监测",
      "红外",
      "一体机",
    ],
  },
  {
    label: "养老场景 / 适老化",
    keywords: [
      "适老化改造",
      "智慧养老",
      "居家养老",
      "养老院",
      "护理院",
      "敬老院",
      "日间照料",
      "医养结合",
      "健康小屋",
    ],
  },
  {
    label: "平台 / 信息化",
    keywords: ["养老平台", "智慧康养", "紧急呼叫", "物联网", "智慧消防"],
  },
];

export const ALL_PRESET_KEYWORDS: string[] = KEYWORD_PRESET_GROUPS.flatMap(
  (g) => g.keywords,
);

/**
 * 将逗号、顿号、分号或空白分隔的关键词字符串解析为去重后的关键词数组（最多 12 个）
 */
export function parseKeywordList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,，、;；\s]+/)) {
    const kw = part.trim();
    if (!kw || seen.has(kw)) continue;
    seen.add(kw);
    out.push(kw);
    if (out.length >= 12) break;
  }
  return out;
}
