import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  __anqiaoCrmPrisma?: PrismaClient;
};

export const db =
  globalForPrisma.__anqiaoCrmPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__anqiaoCrmPrisma = db;
}
