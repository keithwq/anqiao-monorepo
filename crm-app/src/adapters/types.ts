import type { AttachmentMeta } from "@/lib/attachments";

export interface RawTenderItem {
  title: string;
  url: string;
  noticeType?: "BIDDING" | "AWARD" | "CONTRACT" | "INTENT" | "OTHER";
  publishDate?: string;
  region?: string;
  purchaser?: string;
  winner?: string;
  amount?: string;
  content?: string;
  attachments?: AttachmentMeta[];
  detailRef?: string; // 详情接口 URL 或标识，用于按需拉取正文
}

export interface SourceRunContext {
  sourceCode: string;
  sourceName: string;
  region: string;
  config: Record<string, unknown>;
  queryTerms: string[];
}

export interface ReverseSearchContext {
  companyName: string;
  extraTerms?: string[];
  maxResults?: number;
}

/**
 * 统一数据源插件契约：
 * 任何新省市官方接口或未来的付费商业标讯/工商 API，只需实现此接口并注册到 registry。
 */
export interface SourceAdapter {
  readonly type: string;
  /** 大盘标讯采集（可选，如纯反查源可不实现） */
  fetchBroad?(ctx: SourceRunContext): Promise<RawTenderItem[]>;
  /** 详情正文与附件补全（可选） */
  fetchDetail?(
    item: RawTenderItem,
    ctx: SourceRunContext,
  ): Promise<{ content: string; attachments: AttachmentMeta[] }>;
  /** 定向客户反查（可选，供引擎 A 后台定向深挖调用） */
  reverseLookup?(ctx: ReverseSearchContext): Promise<RawTenderItem[]>;
}
