import type { SourceAdapter } from "./types";
import { zcygovAdapter } from "./zcygov";
import { suzhouAdapter } from "./suzhou";
import { chongqingAdapter } from "./chongqing";
import { websearchReverseAdapter } from "./websearch";
import { commercialApiSlotAdapter } from "./commercial";

const REGISTRY = new Map<string, SourceAdapter>([
  [zcygovAdapter.type, zcygovAdapter],
  [suzhouAdapter.type, suzhouAdapter],
  [chongqingAdapter.type, chongqingAdapter],
  [websearchReverseAdapter.type, websearchReverseAdapter],
  [commercialApiSlotAdapter.type, commercialApiSlotAdapter],
]);

export function getSourceAdapter(adapterType: string): SourceAdapter | null {
  return REGISTRY.get(adapterType.toUpperCase()) ?? null;
}

export function listRegisteredAdapters(): string[] {
  return Array.from(REGISTRY.keys());
}
