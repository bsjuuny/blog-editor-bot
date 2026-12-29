import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendMessage, formatCandidateMessage, formatDraftMessage } from "@/lib/telegram";
import { today } from "@/lib/utils";

export async function POST(req: NextRequest) {
  const body = await req.json() as { type: "candidates" | "draft"; draftId?: string };
  const { type, draftId } = body;

  // chat_id는 요청 바디로 받지 않고 항상 서버 설정값만 쓴다 — 예전에는 호출자가 임의
  // chat_id를 넘길 수 있어서, 이 엔드포인트를 아는 누구든 내부 후보/초안 내용을
  // 자기 텔레그램으로 빼갈 수 있는 오픈 릴레이였다. 어차피 실제 호출부(app/page.tsx,
  // app/drafts/page.tsx)도 chat_id를 넘긴 적이 없어 동작에는 영향이 없다.
  const targetChatId = process.env.TELEGRAM_CHAT_ID ?? "";
  if (!targetChatId) {
    return NextResponse.json({ error: "TELEGRAM_CHAT_ID 미설정" }, { status: 400 });
  }

  if (type === "candidates") {
    const todayStr = today();
    const candidates = await prisma.candidate.findMany({
      where: { date: todayStr },
      orderBy: [{ platform: "asc" }, { label: "asc" }],
    });

    if (candidates.length === 0) {
      return NextResponse.json({ error: "오늘 후보가 없습니다." }, { status: 404 });
    }

    const msg = formatCandidateMessage({
      date: todayStr,
      coreIssues: [],
      candidates: candidates.map((c) => ({
        label: c.label,
        platform: c.platform,
        category: c.category,
        purpose: c.purpose,
        title: c.title,
        summaryLines: c.summaryLines,
        clickReason: c.clickReason ?? "",
        keywords: c.keywords,
        recommended: c.recommended,
      })),
      recommendedCombos: [],
    });

    await sendMessage(targetChatId, msg);
    return NextResponse.json({ ok: true });
  }

  if (type === "draft" && draftId) {
    const draft = await prisma.draft.findUnique({
      where: { id: draftId },
      include: { candidate: { select: { label: true, platform: true } } },
    });

    if (!draft) return NextResponse.json({ error: "초안을 찾을 수 없습니다." }, { status: 404 });

    const msg = formatDraftMessage(
      draft.candidate.label,
      draft.title,
      draft.body,
      draft.hashtags,
      draft.disclaimer ?? "",
      draft.candidate.platform
    );

    await sendMessage(targetChatId, msg);
    await prisma.draft.update({ where: { id: draftId }, data: { status: "SENT" } });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "잘못된 요청" }, { status: 400 });
}
