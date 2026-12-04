import "dotenv/config";
import { db } from "@/lib/shangji/db";
import { KEYWORDS } from "@/lib/shangji/crawler/keywords";
import { runSource } from "@/lib/shangji/crawler/runner";
import { runAllSources, startCron } from "@/lib/shangji/crawler/scheduler";
import type { FieldSelectors } from "@/lib/shangji/crawler/parser";

async function main() {
  const args = process.argv.slice(2);
  const isCron = args.includes("--cron");
  const isAll = args.includes("--all");
  const dryRun = args.includes("--dry-run");
  const sourceIdIdx = args.indexOf("--source");
  const sourceId = sourceIdIdx >= 0 ? args[sourceIdIdx + 1] : null;

  if (isCron) {
    startCron();
    setInterval(() => {}, 1 << 30);
    return;
  }

  if (isAll) {
    const r = await runAllSources();
    console.log(
      `抓取完成：${r.total} 源，入库 ${r.saved} 条，失败 ${r.failed} 源`,
    );
    return;
  }

  if (sourceId) {
    const s = await db.crawlerSource.findUnique({ where: { id: sourceId } });
    if (!s) {
      console.error(`站点源不存在：${sourceId}`);
      process.exit(1);
    }
    const f = (s.fields ?? {}) as Record<string, unknown>;
    const config = {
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
      keywords: Array.isArray(f.keywords) ? (f.keywords as string[]) : KEYWORDS,
    };
    if (dryRun) {
      console.log(`[dry-run] 将抓取：${s.name} -> ${s.listUrl}`);
      return;
    }
    const r = await runSource(config);
    console.log(r.fail ? `失败：${r.fail}` : `入库 ${r.saved} 条`);
    return;
  }

  console.log(
    "用法：tsx src/crawler/shangji-cli.ts [--all | --cron | --source <id> [--dry-run]]",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
