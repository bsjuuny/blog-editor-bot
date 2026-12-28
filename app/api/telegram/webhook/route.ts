import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendMessage } from "@/lib/telegram";
import { today, verifyTelegramWebhookSecret } from "@/lib/utils";

interface TgUpdate {
  update_id?: number;
  message?: {
    chat: { id: number; username?: string; first_name?: string };
    text?: string;
  };
}

// CRON_SECRET 이 외부 주소를 거치지 않게 내부 호출은 이 PC 로 고정한다.
const internalBase = `http://127.0.0.1:${process.env.PORT || 3000}`;

function internalHeaders(): Record<string, string> {
  return { "Content-Type": "application/json", "x-cron-secret": process.env.CRON_SECRET ?? "" };
}

// 응답이 늦으면 텔레그램이 같은 업데이트를 다시 보낸다. 최근 것만 기억한다(재시작하면 비워진다).
const seenUpdates = new Set<number>();
function alreadyHandled(updateId: number | undefined): boolean {
  if (updateId === undefined) return false;
  if (seenUpdates.has(updateId)) return true;
  seenUpdates.add(updateId);
  if (seenUpdates.size > 1000) seenUpdates.delete(seenUpdates.values().next().value!);
  return false;
}

const PAID_OFF = "AI 생성 명령은 설정으로 꺼져 있습니다(TELEGRAM_LLM_COMMANDS=true 로 켭니다. 켜면 LLM 비용이 듭니다).";

async function handleCommand(chatId: string, text: string): Promise<string> {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  if (lower === "/start") {
    return "안녕하세요! 블로그 편집 봇입니다.\n\n명령어:\n/today — 오늘 후보 목록\n/collect — 데이터 수집\n/generate — 후보 생성\n/write N1 — N1 상세글 작성\n/help — 도움말";
  }

  if (lower === "/help") {
    return "/today — 오늘 후보 목록\n/collect — 데이터 수집 실행\n/generate — AI 후보 생성\n/write N1 — N1 상세글 작성\n/write N1 T3 — 복수 작성\n/send_today — 오늘 후보 전송\n/help — 도움말";
  }

  if (lower === "/today" || lower === "/send_today") {
    const candidates = await prisma.candidate.findMany({
      where: { date: today() },
      orderBy: [{ platform: "asc" }, { label: "asc" }],
    });
    if (candidates.length === 0) return "오늘 후보가 없습니다. /generate 를 먼저 실행하세요.";

    const lines = [
      `📋 오늘 후보 — ${today()}`,
      "",
      "📝 네이버",
      ...candidates.filter((c) => c.platform === "NAVER").map((c) => `[${c.label}] ${c.title}`),
      "",
      "📝 티스토리",
      ...candidates.filter((c) => c.platform === "TISTORY").map((c) => `[${c.label}] ${c.title}`),
      "",
      "상세글: /write N1 또는 /write N1 T3",
    ];
    return lines.join("\n");
  }

  // LLM 을 부르는 명령은 명시적으로 켠 경우에만 실행한다.
  if ((lower === "/generate" || lower.startsWith("/write ")) && process.env.TELEGRAM_LLM_COMMANDS !== "true") {
    return PAID_OFF;
  }

  if (lower === "/collect") {
    try {
      const res = await fetch(`${internalBase}/api/collect`, { method: "POST", headers: internalHeaders() });
      const json = await res.json() as { collected?: number; skipped?: number; error?: string };
      if (json.error) return `수집 실패: ${json.error}`;
      return `✅ 수집 완료: ${json.collected}건 신규, ${json.skipped}건 스킵`;
    } catch (err) {
      console.error("[webhook] /collect", err instanceof Error ? err.message : err);
      return "수집 요청 실패";
    }
  }

  if (lower === "/generate") {
    try {
      const res = await fetch(`${internalBase}/api/generate-candidates`, { method: "POST", headers: internalHeaders() });
      const json = await res.json() as { count?: number; error?: string };
      if (json.error) return `후보 생성 실패: ${json.error}`;
      return `✅ 후보 ${json.count}개 생성 완료`;
    } catch (err) {
      console.error("[webhook] /generate", err instanceof Error ? err.message : err);
      return "후보 생성 요청 실패";
    }
  }

  // /write N1, /write N1 T3
  if (lower.startsWith("/write ")) {
    const labels = trimmed.slice(7).trim().toUpperCase().split(/\s+/);
    const results: string[] = [];

    for (const label of labels) {
      const candidate = await prisma.candidate.findFirst({
        where: { label, date: today() },
      });
      if (!candidate) {
        results.push(`❌ ${label}: 후보 없음`);
        continue;
      }

      try {
        const res = await fetch(`${internalBase}/api/write-draft`, {
          method: "POST",
          headers: internalHeaders(),
          body: JSON.stringify({ candidateId: candidate.id }),
        });
        const json = await res.json() as { draft?: { id: string }; error?: string };
        if (json.error) { results.push(`❌ ${label}: ${json.error}`); continue; }

        // 생성된 초안 전송
        const draft = await prisma.draft.findUnique({
          where: { id: json.draft!.id },
          include: { candidate: { select: { label: true, platform: true } } },
        });
        if (draft) {
          const msg = [
            `━━━━━━━━━━━━━━━━━━━━`,
            `📝 ${draft.candidate.platform} ${draft.candidate.label} 상세본`,
            `━━━━━━━━━━━━━━━━━━━━`,
            ``,
            `[제목]`,
            draft.title,
            ``,
            `[본문]`,
            draft.body,
            ``,
            `[해시태그]`,
            draft.hashtags.join(" "),
            ``,
            `[주의 문구]`,
            draft.disclaimer ?? "",
          ].join("\n");
          await sendMessage(chatId, msg);
          results.push(`✅ ${label} 전송 완료`);
        }
      } catch (err) {
        console.error(`[webhook] /write ${label}`, err instanceof Error ? err.message : err);
        results.push(`❌ ${label}: 생성 오류`);
      }
    }
    return results.join("\n");
  }

  return `알 수 없는 명령어입니다. /help 를 입력하세요.`;
}

export async function POST(req: NextRequest) {
  // 이 URL은 공개 엔드포인트라 텔레그램의 시크릿 헤더 없이는 아무 요청도 처리하지
  // 않는다 — 없으면 누구나 가짜 업데이트를 보내 /collect, /generate 등을 대신
  // 실행시키거나 임의 chat_id를 봇에 등록시킬 수 있었다. setWebhook에 secret_token을
  // 등록해야 이 헤더가 실린다(README 참고).
  if (!(await verifyTelegramWebhookSecret(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const update = await req.json() as TgUpdate;
    const msg = update.message;
    if (!msg?.text) return NextResponse.json({ ok: true });

    const chatId = String(msg.chat.id);

    // 봇 소유자 채팅만 처리한다 — TELEGRAM_CHAT_ID가 설정돼 있는데 다른 chat_id에서
    // 온 메시지라면(텔레그램에 누구나 이 봇을 찾아 말을 걸 수 있으므로 실제로 벌어질 수
    // 있다) 등록도, 명령 실행도, 응답도 하지 않고 조용히 무시한다.
    const ownerChatId = process.env.TELEGRAM_CHAT_ID;
    // 소유자 chat_id 가 설정되지 않았으면 누구의 명령도 받지 않는다(유료 호출 방지).
    if (!ownerChatId || chatId !== ownerChatId) {
      console.warn("[webhook] 미등록 chat 무시");
      return NextResponse.json({ ok: true });
    }

    if (alreadyHandled(update.update_id)) return NextResponse.json({ ok: true });

    // 채팅 등록
    await prisma.telegramChat.upsert({
      where: { chatId },
      create: { chatId, username: msg.chat.username, firstName: msg.chat.first_name },
      update: { username: msg.chat.username, firstName: msg.chat.first_name },
    });

    const reply = await handleCommand(chatId, msg.text);
    await sendMessage(chatId, reply);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[webhook]", err);
    return NextResponse.json({ ok: true }); // Telegram에는 항상 200 반환
  }
}
