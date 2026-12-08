import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authenticateUser,
  SESSION_COOKIE_NAME,
  signSession,
} from "@/lib/auth";

const loginSchema = z.object({
  username: z.string().trim().min(1).max(60),
  password: z.string().min(1).max(120),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "请输入账号和密码" }, { status: 400 });
    }

    const user = await authenticateUser(
      parsed.data.username,
      parsed.data.password,
    );
    if (!user) {
      return NextResponse.json({ error: "账号或密码错误" }, { status: 401 });
    }

    const token = signSession({
      uid: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    });

    const res = NextResponse.json({
      user: {
        uid: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
      },
    });
    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.url.startsWith("https://");

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    console.error("[api/auth/login]", err);
    return NextResponse.json({ error: "登录服务异常" }, { status: 500 });
  }
}
