import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendMessage } from "@/lib/telegram";
import { today } from "@/lib/utils";

interface TgUpdate {
  message?: {
    chat: { id: number; username?: string; first_name?: string };
    text?: string;
  };
}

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

  if (lower === "/collect") {
    const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
    try {
      const res = await fetch(`${base}/api/collect`, { method: "POST" });
      const json = await res.json() as { collected?: number; skipped?: number; error?: string };
      if (json.error) return `수집 실패: ${json.error}`;
      return `✅ 수집 완료: ${json.collected}건 신규, ${json.skipped}건 스킵`;
    } catch (err) {
      console.error("[webhook] /collect", err instanceof Error ? err.message : err);
      return "수집 요청 실패";
    }
  }

  if (lower === "/generate") {
    const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
    try {
      const res = await fetch(`${base}/api/generate-candidates`, { method: "POST" });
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

      const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
      try {
        const res = await fetch(`${base}/api/write-draft`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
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
  try {
    const update = await req.json() as TgUpdate;
    const msg = update.message;
    if (!msg?.text) return NextResponse.json({ ok: true });

    const chatId = String(msg.chat.id);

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
