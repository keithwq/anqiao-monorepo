import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "安樵 CRM · AI 商机简报工作台",
  description: "中科安樵内部 CRM：客户反查挖掘 + 标讯发现潜在客户 + 销售简报优先决策台",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
