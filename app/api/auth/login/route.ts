import { NextRequest, NextResponse } from "next/server";
import { ADMIN_COOKIE, ADMIN_COOKIE_TTL_SECONDS, createAdminCookieValue, secretEquals } from "@/lib/auth";

// 무차별 대입 방지 — IP 헤더는 위조 가능하므로 IP와 무관한 전역 시도 상한을 둔다.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 30;
let attempts = { count: 0, resetAt: Date.now() + WINDOW_MS };

function tooManyAttempts(): boolean {
  const now = Date.now();
  if (now > attempts.resetAt) attempts = { count: 0, resetAt: now + WINDOW_MS };
  attempts.count += 1;
  return attempts.count > MAX_ATTEMPTS;
}

// 브라우저 UI 로그인: ADMIN_TOKEN 이 맞으면 httpOnly 서명 쿠키를 내려준다(proxy.ts가 검증).
export async function POST(req: NextRequest) {
  const expected = process.env.ADMIN_TOKEN ?? "";
  if (!expected) {
    return NextResponse.json({ error: "ADMIN_TOKEN 미설정 — 서버 환경변수를 확인하세요" }, { status: 503 });
  }
  if (tooManyAttempts()) {
    return NextResponse.json({ error: "시도가 너무 많습니다. 잠시 후 다시 시도하세요" }, { status: 429 });
  }

  let token: unknown;
  try {
    ({ token } = (await req.json()) as { token?: unknown });
  } catch {
    token = undefined;
  }
  if (typeof token !== "string" || !(await secretEquals(token, expected))) {
    return NextResponse.json({ error: "토큰이 올바르지 않습니다" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, await createAdminCookieValue(), {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_COOKIE_TTL_SECONDS,
    // http://localhost 로 쓰는 로컬 PM2 환경에서도 로그인되도록 https일 때만 Secure
    secure: req.nextUrl.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https",
  });
  return res;
}

// 로그아웃
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
  return res;
}
