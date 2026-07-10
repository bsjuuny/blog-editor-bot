import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateDraft } from "@/lib/ai/generateDraft";
import { today } from "@/lib/utils";

export async function POST(req: NextRequest) {
  const body = await req.json() as { label?: string; candidateId?: string };
  const { label, candidateId } = body;

  if (!label && !candidateId) {
    return NextResponse.json({ error: "label 또는 candidateId 필요" }, { status: 400 });
  }

  const candidate = await prisma.candidate.findFirst({
    where: candidateId
      ? { id: candidateId }
      : { label: label!.toUpperCase(), date: today() },
  });

  if (!candidate) {
    return NextResponse.json({ error: `후보 '${label ?? candidateId}'를 찾을 수 없습니다.` }, { status: 404 });
  }

  // 관련 원천 데이터 조회
  const sources = await prisma.sourceItem.findMany({
    where: {
      category: candidate.category,
      collectedAt: { gte: new Date(today() + "T00:00:00.000Z") },
    },
    orderBy: { blogFitScore: "desc" },
    take: 5,
  });

  const draft = await generateDraft(candidate, sources);

  const saved = await prisma.draft.create({
    data: {
      candidateId: candidate.id,
      title: draft.title || candidate.title,
      body: draft.body,
      hashtags: draft.hashtags,
      disclaimer: draft.disclaimer,
      platform: candidate.platform,
      status: "DRAFT",
    },
  });

  return NextResponse.json({ ok: true, draft: saved });
}
