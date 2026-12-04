/** 去空白、去括号内容（地名/层级等）、去末尾"分公司"后缀 */
export function normalizeUnitName(raw: string): string {
  if (!raw) return "";
  let s = raw.replace(/[\s\u3000]+/g, "");
  s = s.replace(/[（(【\[][^）)】\]]*[）)】\]]/g, "");
  s = s.replace(/分公司$/, "");
  return s;
}
