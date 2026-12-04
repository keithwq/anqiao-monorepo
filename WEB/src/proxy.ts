import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { COOKIE_NAME, SHANGJI_BASE_PATH } from "./lib/shangji/auth-constants";

const intlMiddleware = createMiddleware(routing);

export default function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 商机子系统（/crm/shangji）：跳过 next-intl 多语言重定向，独立做页面登录态保护
  if (
    pathname === SHANGJI_BASE_PATH ||
    pathname.startsWith(`${SHANGJI_BASE_PATH}/`)
  ) {
    // 登录页与商机 API（由各 route 内部通过 getSessionUser 返回 JSON 401）直接放行
    if (
      pathname.startsWith(`${SHANGJI_BASE_PATH}/login`) ||
      pathname.startsWith(`${SHANGJI_BASE_PATH}/api/`)
    ) {
      return NextResponse.next();
    }
    const token = req.cookies.get(COOKIE_NAME)?.value;
    if (!token) {
      return NextResponse.redirect(
        new URL(`${SHANGJI_BASE_PATH}/login`, req.url),
      );
    }
    return NextResponse.next();
  }

  return intlMiddleware(req);
}

export const config = {
  // Skip all paths that are not pages: API routes, Next.js internals,
  // and files with an extension (static assets).
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
