import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // 生成独立运行所需的最小 server bundle（standalone 部署用）。
  output: "standalone",
  // Prisma 与 bcryptjs / pdf-parse 保持为服务端外部依赖，避免打包器破坏原生查找或测试文件读取
  serverExternalPackages: ["@prisma/client", "bcryptjs", "dotenv", "pdf-parse", "adm-zip"],
  outputFileTracingIncludes: {
    "/crm/shangji/**": ["./node_modules/.prisma/client/**/*"],
  },
};

export default withNextIntl(nextConfig);
