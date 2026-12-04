/**
 * 关键词命中：返回文本中命中的关键词列表（去重，按输入顺序）
 */
export function matchKeywords(text: string, keywords: string[]): string[] {
  if (!text || !keywords.length) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const kw of keywords) {
    if (seen.has(kw)) continue;
    if (text.includes(kw)) {
      result.push(kw);
      seen.add(kw);
    }
  }
  return result;
}

/**
 * 地域命中：返回文本中命中的第一个（更细粒度优先）
 */
export function hitRegion(text: string, regions: string[]): string | null {
  if (!text || !regions.length) return null;
  for (let i = regions.length - 1; i >= 0; i--) {
    if (text.includes(regions[i])) return regions[i];
  }
  return null;
}
