import type {
  RawTenderItem,
  ReverseSearchContext,
  SourceAdapter,
  SourceRunContext,
} from "./types";

/**
 * 商业标讯 / 工商数据 API 插件插槽：
 * 未来采购企查查/天眼查/剑鱼/标找找等商业接口后，只需在此实现请求与字段映射，
 * 主流程与数据库完全零改动。
 */
export const commercialApiSlotAdapter: SourceAdapter = {
  type: "COMMERCIAL",

  async fetchBroad(ctx: SourceRunContext): Promise<RawTenderItem[]> {
    const provider = String(ctx.config.provider || "unconfigured");
    if (provider === "unconfigured") {
      return [];
    }
    console.log(`[adapter:commercial] 商业源(${provider})暂未绑定实现`);
    return [];
  },

  async reverseLookup(_ctx: ReverseSearchContext): Promise<RawTenderItem[]> {
    return [];
  },
};
