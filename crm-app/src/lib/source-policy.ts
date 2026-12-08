export interface SourceHostInfo {
  kind: "gov" | "commercial" | "other";
  host: string;
  label: string;
}

const COMMERCIAL_AGGREGATOR_MAP: Array<{ domain: string; label: string }> = [
  { domain: "qianlima.com", label: "千里马招标网" },
  { domain: "bidcenter.com.cn", label: "采招网" },
  { domain: "okcis.cn", label: "中国招标网" },
  { domain: "chinabidding.cn", label: "中国采购与招标网" },
  { domain: "chinabidding.com.cn", label: "中国采购与招标网" },
  { domain: "chinabidding.org.cn", label: "中国招标投标网" },
  { domain: "jianyu360.com", label: "剑鱼标讯" },
  { domain: "zhiliaobiaoxun.com", label: "知了标讯" },
  { domain: "ebnew.com", label: "必联网" },
  { domain: "bibenet.com", label: "比比网" },
  { domain: "bidding.com.cn", label: "招标网" },
  { domain: "zhaobiao.cn", label: "招标网" },
  { domain: "biao99.com", label: "标久久" },
  { domain: "dlzb.com", label: "电力招标网" },
  { domain: "365trade.com.cn", label: "365招投标" },
  { domain: "zbj.com", label: "猪八戒网" },
  { domain: "qcc.com", label: "企查查" },
  { domain: "tianyancha.com", label: "天眼查" },
  { domain: "aiqicha.baidu.com", label: "爱企查" },
];

export function extractHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return "";
  }
}

export function classifySourceUrl(rawUrl: string): SourceHostInfo {
  const host = extractHost(rawUrl);
  if (!host) return { kind: "other", host: "", label: "未知来源" };

  if (
    host.endsWith(".gov.cn") ||
    host.includes("zfcg.") ||
    host.includes("ccgp") ||
    host.includes("ggzy") ||
    host.includes("zcygov")
  ) {
    return { kind: "gov", host, label: "政务官方源" };
  }

  for (const item of COMMERCIAL_AGGREGATOR_MAP) {
    if (host === item.domain || host.endsWith(`.${item.domain}`)) {
      return { kind: "commercial", host, label: item.label };
    }
  }

  return { kind: "other", host, label: host };
}

export function isCommercialAggregatorUrl(rawUrl: string): boolean {
  return classifySourceUrl(rawUrl).kind === "commercial";
}

export function isGovOfficialUrl(rawUrl: string): boolean {
  return classifySourceUrl(rawUrl).kind === "gov";
}
