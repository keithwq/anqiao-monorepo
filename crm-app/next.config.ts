import type { NextConfig } from "next";

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  output: "standalone",
  basePath: basePath || undefined,
  serverExternalPackages: [
    "@prisma/client",
    "bcryptjs",
    "dotenv",
    "pdf-parse",
    "adm-zip",
  ],
};

export default nextConfig;
