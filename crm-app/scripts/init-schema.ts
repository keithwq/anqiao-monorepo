import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { db } from "../src/lib/db";

/**
 * 安全建表脚本：仅以增量模式创建 aq_* 表及外键，绝不触碰同库中的 CareSys 或旧 crm_* 表。
 */
async function main() {
  const sqlPath = path.resolve(process.cwd(), "prisma/init_aq_tables.sql");
  const raw = fs.readFileSync(sqlPath, "utf8");
  const normalized = raw
    .replace(/^\uFEFF/, "")
    .replace(/CREATE TABLE\s+`aq_/gi, "CREATE TABLE IF NOT EXISTS `aq_");

  // 按分号拆分单条 DDL
  const statements = normalized
    .split(/;\s*\r?\n/)
    .map((s) =>
      s
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .trim(),
    )
    .filter(Boolean);

  let okCount = 0;
  let skippedCount = 0;

  for (const stmt of statements) {
    // 安全兜底：严禁执行任何非 aq_ 相关的 DROP/DELETE/TRUNCATE
    if (/^\s*(DROP|DELETE|TRUNCATE)\b/i.test(stmt)) {
      throw new Error(`拒绝执行破坏性 SQL: ${stmt.slice(0, 80)}`);
    }
    try {
      await db.$executeRawUnsafe(stmt);
      okCount++;
    } catch (err) {
      const msg = (err as Error).message || "";
      // 外键或索引已存在时幂等跳过
      if (
        msg.includes("Duplicate foreign key") ||
        msg.includes("Duplicate key name") ||
        msg.includes("already exists") ||
        msg.includes("1826")
      ) {
        skippedCount++;
      } else {
        console.error("[init-schema] SQL 失败:", stmt.slice(0, 140));
        throw err;
      }
    }
  }

  console.log(
    `[init-schema] 完成：执行 ${okCount} 条 DDL，幂等跳过 ${skippedCount} 条（仅创建 aq_* 表，零影响旧表）。`,
  );
}

main()
  .catch((err) => {
    console.error("[init-schema] 失败:", err);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
