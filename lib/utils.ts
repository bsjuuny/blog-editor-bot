import { hasValidCronSecret, secretEquals } from "./auth";

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function similarityScore(a: string, b: string): number {
  const setA = new Set(a.toLowerCase().split(/\s+/));
  const setB = new Set(b.toLowerCase().split(/\s+/));
  const intersection = [...setA].filter((w) => setB.has(w)).length;
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}

export function isDuplicateTitle(title: string, existingTitles: string[], threshold = 0.6): boolean {
  return existingTitles.some((t) => similarityScore(title, t) >= threshold);
}

export function splitTelegramMessage(text: string, limit = 4000): string[] {
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > limit) {
    const cut = remaining.lastIndexOf("\n", limit);
    const pos = cut > 0 ? cut : limit;
    chunks.push(remaining.slice(0, pos));
    remaining = remaining.slice(pos).trimStart();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

export function formatKST(date: Date): string {
  return date.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}

// 비밀값 비교는 lib/auth 의 상수 시간 비교를 함께 쓴다.
export async function verifyCronSecret(req: Request): Promise<boolean> {
  return hasValidCronSecret(req);
}

// 텔레그램이 웹훅 요청마다 함께 보내는 시크릿 헤더를 검증한다. setWebhook 호출 시
// secret_token 파라미터로 같은 값을 등록해둬야 이 헤더가 실제로 실린다 — 등록 안 하면
// TELEGRAM_WEBHOOK_SECRET이 있어도 매 요청이 거부되니, 배포 후 반드시 재등록할 것.
// 값 자체가 없으면(미설정) 항상 거부한다 — 기본값으로 열어두면 인증이 없는 것과 같다.
export async function verifyTelegramWebhookSecret(req: Request): Promise<boolean> {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expected) return false;
  return secretEquals(req.headers.get("x-telegram-bot-api-secret-token"), expected);
}
