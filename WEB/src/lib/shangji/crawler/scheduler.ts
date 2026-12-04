import cron from "node-cron";
import { db } from "../db";
import { pingAI } from "../ai";
import { KEYWORDS } from "./keywords";
import { runSource } from "./runner";
import type { FieldSelectors } from "./parser";

function toSourceConfig(s: {
  id: string;
  name: string;
  region: string;
  listUrl: string;
  enabled: boolean;
  type: string;
  itemSelector: string | null;
  fields: unknown;
}) {
  const f = (s.fields ?? {}) as Record<string, unknown>;
  const keywords = Array.isArray(f.keywords)
    ? (f.keywords as string[])
    : KEYWORDS;
  return {
    id: s.id,
    name: s.name,
    region: s.region,
    listUrl: s.listUrl,
    enabled: s.enabled,
    type: s.type,
    itemSelector: s.itemSelector ?? undefined,
    fields: {
      title: (f.title as string) || "a",
      url: (f.url as string) || "a",
      date: (f.date as string) || "",
      purchaser: (f.purchaser as string) || "",
      winner: (f.winner as string) || "",
    } as FieldSelectors,
    keywords,
  };
}

export async function runAllSources(): Promise<{
  total: number;
  saved: number;
  failed: number;
}> {
  const enabled = await db.crawlerSource.findMany({ where: { enabled: true } });
  let total = 0;
  let saved = 0;
  let failed = 0;

  for (const s of enabled) {
    const r = await runSource(toSourceConfig(s));
    total++;
    if (r.fail) failed++;
    else saved += r.saved;
  }
  return { total, saved, failed };
}

export function startCron() {
  cron.schedule(
    "0 2 * * *",
    async () => {
      console.log(`[${new Date().toISOString()}] 定时抓取开始`);
      const ok = await pingAI();
      if (!ok) {
        console.error("AI 中转站不可达，跳过本轮抓取");
        return;
      }
      const r = await runAllSources();
      console.log(
        `抓取完成：${r.total} 源，入库 ${r.saved} 条，失败 ${r.failed} 源`,
      );
    },
    { timezone: "Asia/Shanghai" },
  );

  console.log(
    "定时任务已启动：每日 02:00 (Asia/Shanghai) 抓取全部启用站点",
  );
}
