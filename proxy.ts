import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_COOKIE, hasValidAdminCookie, hasValidCronSecret } from "@/lib/auth";

// Next 16에서 middleware.ts 는 proxy.ts 로 이름이 바뀌었다(node_modules/next/dist/docs 참고).
//
// 모든 페이지와 /api/* 에 인증을 요구한다. 통과 조건:
//  - CRON_SECRET: `Authorization: Bearer ...`(Vercel Cron) 또는 `x-cron-secret`(PM2 scheduler)
//  - ADMIN_TOKEN 으로 /login 에서 받은 서명 쿠키(브라우저 UI)
//  - `next dev` 에서만: 두 비밀값이 모두 미설정이고 Host가 loopback이면 통과(로컬 개발 편의)
//
// 운영(next start)에서 "localhost면 통과"를 두지 않은 이유: Host / X-Forwarded-For 는
// 클라이언트가 임의로 보낼 수 있고(Next는 기존 X-Forwarded-For를 덮어쓰지 않는다),
// ngrok 같은 터널을 쓰면 외부 요청도 소켓상 127.0.0.1에서 온다. 그래서 운영에서는
// 비밀값 없이는 어떤 요청도 통과시키지 않는다(fail closed).
//
// 예외: /api/telegram/webhook 은 텔레그램 시크릿 헤더로 자체 인증한다. /login, /api/auth/login 은
// 로그인 자체를 위해 열어둔다.

const PUBLIC_PATHS = new Set(["/login", "/api/auth/login", "/api/telegram/webhook"]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  if (await hasValidCronSecret(req)) return NextResponse.next();
  if (await hasValidAdminCookie(req.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next();

  if (
    process.env.NODE_ENV === "development" &&
    !process.env.CRON_SECRET &&
    !process.env.ADMIN_TOKEN &&
    LOOPBACK_HOSTS.has(req.nextUrl.hostname)
  ) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("next", pathname + req.nextUrl.search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // 정적 자산은 제외(안 그러면 로그인 페이지의 JS/CSS까지 막힌다).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
