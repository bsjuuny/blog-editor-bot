import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generateCandidates } from "@/lib/ai/generateCandidates";
import { today, verifyCronSecret } from "@/lib/utils";
import { RecommendationType, RunStatus } from "@prisma/client";

const VALID_REC_TYPES = new Set<string>(Object.values(RecommendationType));
function toRecType(v: unknown) {
  return typeof v === "string" && VALID_REC_TYPES.has(v) ? (v as RecommendationType) : undefined;
}

export async function POST(req: NextRequest) {
  const isCron = req.headers.get("x-cron-secret") || req.headers.get("authorization");
  if (isCron && !(await verifyCronSecret(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = new Date();
  const log = await prisma.runLog.create({
    data: { jobName: "generate-candidates", status: "RUNNING", startedAt },
  });

  try {
    const todayStr = today();

    // 오늘 수집된 데이터 조회 (blogFitScore 높은 순)
    const sources = await prisma.sourceItem.findMany({
      where: {
        collectedAt: { gte: new Date(todayStr + "T00:00:00.000Z") },
      },
      orderBy: { blogFitScore: "desc" },
      take: 20,
    });

    if (sources.length === 0) {
      await prisma.runLog.update({
        where: { id: log.id },
        data: { status: RunStatus.FAILURE, message: "수집 데이터 없음", endedAt: new Date() },
      });
      return NextResponse.json({ error: "수집 데이터가 없습니다. 먼저 /api/collect를 실행하세요." }, { status: 400 });
    }

    const result = await generateCandidates(sources);

    // 기존 오늘 후보 삭제 후 재생성
    await prisma.candidate.deleteMany({ where: { date: todayStr } });

    const created = await prisma.candidate.createMany({
      data: result.candidates.map((c) => ({
        date: todayStr,
        platform: c.platform,
        label: c.label,
        category: c.category,
        purpose: c.purpose,
        title: c.title,
        angle: c.angle,
        summaryLines: c.summaryLines,
        clickReason: c.clickReason,
        keywords: c.keywords,
        recommended: c.recommended,
        recommendationType: toRecType(c.recommendationType),
      })),
    });

    await prisma.runLog.update({
      where: { id: log.id },
      data: {
        status: RunStatus.SUCCESS,
        message: `후보 ${created.count}개 생성`,
        endedAt: new Date(),
      },
    });

    return NextResponse.json({
      ok: true,
      count: created.count,
      coreIssues: result.coreIssues,
      recommendedCombos: result.recommendedCombos,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.runLog.update({
      where: { id: log.id },
      data: { status: RunStatus.FAILURE, message, endedAt: new Date() },
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
