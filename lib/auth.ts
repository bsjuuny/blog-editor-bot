// 앱 전역 접근 제어 헬퍼 — proxy.ts와 /api/auth/login 이 공유한다.
// Web Crypto(globalThis.crypto.subtle)만 써서 런타임(Node/Edge)에 상관없이 동작하게 한다.
//
// 허용 경로는 두 가지:
//  1) 크론/스크립트: `Authorization: Bearer ${CRON_SECRET}` (Vercel Cron이 자동으로 붙임)
//     또는 `x-cron-secret: ${CRON_SECRET}` (scheduler의 run-blog-cron.mjs 방식)
//  2) 브라우저 UI: /login 에서 ADMIN_TOKEN 을 입력하면 발급되는 httpOnly 서명 쿠키

export const ADMIN_COOKIE = "beb_admin";
export const ADMIN_COOKIE_TTL_SECONDS = 7 * 24 * 60 * 60; // 7일

const encoder = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

async function hmacHex(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message)));
}

// 길이가 같은 문자열의 상수 시간 비교
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// 입력 길이가 달라도 비교 시간이 새지 않도록 양쪽을 해시한 뒤 비교한다.
export async function secretEquals(input: string | null | undefined, expected: string): Promise<boolean> {
  if (!expected || !input) return false;
  const [a, b] = await Promise.all([sha256Hex(input), sha256Hex(expected)]);
  return constantTimeEqual(a, b);
}

export async function hasValidCronSecret(req: Request): Promise<boolean> {
  const expected = process.env.CRON_SECRET ?? "";
  if (!expected) return false;
  const auth = req.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice("Bearer ".length) : null;
  const header = req.headers.get("x-cron-secret");
  const [bearerOk, headerOk] = await Promise.all([
    secretEquals(bearer, expected),
    secretEquals(header, expected),
  ]);
  return bearerOk || headerOk;
}

// 쿠키 값: "<만료 epoch초>.<HMAC(ADMIN_TOKEN, 만료)>" — 서버에 세션을 저장하지 않으므로
// 재시작해도 유지되고, ADMIN_TOKEN을 바꾸면 기존 쿠키는 전부 무효가 된다.
export async function createAdminCookieValue(): Promise<string> {
  const adminToken = process.env.ADMIN_TOKEN ?? "";
  const exp = Math.floor(Date.now() / 1000) + ADMIN_COOKIE_TTL_SECONDS;
  return `${exp}.${await hmacHex(adminToken, `beb-admin:${exp}`)}`;
}

export async function hasValidAdminCookie(value: string | undefined): Promise<boolean> {
  const adminToken = process.env.ADMIN_TOKEN ?? "";
  if (!adminToken || !value) return false;
  const [expStr, mac] = value.split(".");
  const exp = Number(expStr);
  if (!Number.isInteger(exp) || !mac) return false;
  if (Math.floor(Date.now() / 1000) > exp) return false;
  return constantTimeEqual(mac, await hmacHex(adminToken, `beb-admin:${exp}`));
}
