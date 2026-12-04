import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  verifyPassword,
  getUserByUsername,
  setSessionCookie,
} from "@/lib/shangji/auth";

const BodySchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const body: unknown = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "用户名或密码格式错误" }, { status: 400 });
  }

  const { username, password } = parsed.data;
  const user = await getUserByUsername(username);
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return NextResponse.json({ error: "用户名或密码错误" }, { status: 401 });
  }

  const sessionUser = { id: user.id, username: user.username, role: user.role };
  await setSessionCookie(sessionUser);

  return NextResponse.json({ user: sessionUser });
}
