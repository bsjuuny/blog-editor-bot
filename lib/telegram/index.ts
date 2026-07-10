import { splitTelegramMessage } from "../utils";

const BASE = "https://api.telegram.org/bot";

function token(): string {
  return process.env.TELEGRAM_BOT_TOKEN ?? "";
}

async function apiCall(method: string, body: Record<string, unknown>): Promise<Response> {
  return fetch(`${BASE}${token()}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function sendMessage(
  chatId: string,
  text: string,
  parseMode: "HTML" | "Markdown" | "MarkdownV2" | "" = ""
): Promise<void> {
  if (!token()) {
    console.log("[TELEGRAM MOCK]", text.slice(0, 80));
    return;
  }
  const chunks = splitTelegramMessage(text);
  for (const chunk of chunks) {
    const body: Record<string, unknown> = { chat_id: chatId, text: chunk };
    if (parseMode) body.parse_mode = parseMode;
    await apiCall("sendMessage", body);
  }
}

export async function sendToDefault(text: string): Promise<void> {
  const chatId = process.env.TELEGRAM_CHAT_ID ?? "";
  if (!chatId) return;
  await sendMessage(chatId, text);
}

export function formatCandidateMessage(candidates: {
  date: string;
  coreIssues: string[];
  candidates: {
    label: string;
    platform: string;
    category: string;
    purpose: string;
    title: string;
    summaryLines: string[];
    clickReason: string;
    keywords: string[];
    recommended: boolean;
  }[];
  recommendedCombos: { type: string; naver: string; tistory: string }[];
}): string {
  const lines: string[] = [];

  lines.push(`📋 오늘의 편집회의 — ${candidates.date}`);
  lines.push("━━━━━━━━━━━━━━━━━━━━");

  lines.push("\n🔥 핵심 이슈");
  candidates.coreIssues.forEach((issue, i) => {
    lines.push(`${i + 1}. ${issue}`);
  });

  const naverCands = candidates.candidates.filter((c) => c.platform === "NAVER");
  const tistoryCands = candidates.candidates.filter((c) => c.platform === "TISTORY");

  lines.push("\n━━━━━━━━━━━━━━━━━━━━");
  lines.push("📝 네이버 후보");
  naverCands.forEach((c) => {
    const star = c.recommended ? "⭐" : "  ";
    lines.push(`\n${star}[${c.label}] ${c.title}`);
    lines.push(`목적: ${c.purpose}`);
    c.summaryLines.forEach((l) => lines.push(`  · ${l}`));
    lines.push(`클릭: ${c.clickReason}`);
    lines.push(`키워드: ${c.keywords.join(", ")}`);
  });

  lines.push("\n━━━━━━━━━━━━━━━━━━━━");
  lines.push("📝 티스토리 후보");
  tistoryCands.forEach((c) => {
    const star = c.recommended ? "⭐" : "  ";
    lines.push(`\n${star}[${c.label}] ${c.title}`);
    lines.push(`목적: ${c.purpose}`);
    c.summaryLines.forEach((l) => lines.push(`  · ${l}`));
    lines.push(`클릭: ${c.clickReason}`);
    lines.push(`키워드: ${c.keywords.join(", ")}`);
  });

  lines.push("\n━━━━━━━━━━━━━━━━━━━━");
  lines.push("💡 오늘 추천 조합");
  candidates.recommendedCombos.forEach((combo) => {
    lines.push(`[${combo.type}] ${combo.naver} + ${combo.tistory}`);
  });

  lines.push("\n📌 선택 방법: \"/write N1\" 또는 \"/write N1 T3\" 으로 상세 글 요청");

  return lines.join("\n");
}

export function formatDraftMessage(
  label: string,
  title: string,
  body: string,
  hashtags: string[],
  disclaimer: string,
  platform: string
): string {
  return [
    `━━━━━━━━━━━━━━━━━━━━`,
    `📝 ${platform} ${label} 상세본`,
    `━━━━━━━━━━━━━━━━━━━━`,
    ``,
    `[제목]`,
    title,
    ``,
    `[본문]`,
    body,
    ``,
    `[해시태그]`,
    hashtags.join(" "),
    ``,
    `[주의 문구]`,
    disclaimer,
  ].join("\n");
}
