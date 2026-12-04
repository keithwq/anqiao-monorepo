import type { Metadata } from "next";
import ClientNav from "@/components/shangji/ClientNav";

export const metadata: Metadata = {
  title: {
    default: "安樵商机系统",
    template: "%s | 安樵商机系统",
  },
  description: "中科安樵 CRM 商机子系统",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ShangjiLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 leading-normal">
      <ClientNav />
      {children}
    </div>
  );
}
