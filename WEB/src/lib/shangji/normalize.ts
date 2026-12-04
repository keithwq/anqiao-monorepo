/** 去空白、去括号内容（地名/层级等）、去末尾"分公司"后缀；兼容非字符串输入防止报错 */
export function normalizeUnitName(raw: unknown): string {
  if (!raw) return "";
  const str = Array.isArray(raw)
    ? raw.map((x) => String(x ?? "")).join("、")
    : typeof raw === "string"
      ? raw
      : String(raw);
  let s = str.replace(/[\s\u3000]+/g, "");
  s = s.replace(/[（(【\[][^）)】\]]*[）)】\]]/g, "");
  s = s.replace(/分公司$/, "");
  return s.slice(0, 185);
}
