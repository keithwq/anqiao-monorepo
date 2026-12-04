import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/shangji/auth";
import { getSeedSuggestions, runFlywheel } from "@/lib/shangji/flywheel";

const BodySchema = z.object({
  seedUnitName: z.string().trim().min(2, "请输入至少 2 个字的单位名称"),
  mode: z.enum(["live", "local"]).optional().default("live"),
  persist: z.boolean().optional().default(true),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const suggestions = await getSeedSuggestions();
  return NextResponse.json(suggestions);
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "未登录" }, { status: 401 });

  const body: unknown = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "请输入至少 2 个字的单位名称" },
      { status: 400 },
    );
  }

  const { seedUnitName, mode, persist } = parsed.data;
  const result = await runFlywheel(seedUnitName, { mode, persist });

  return NextResponse.json(result);
}
