import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { today } from "@/lib/utils";

export async function GET() {
  const todayStr = today();

  const [sources, candidates, drafts, recentLogs] = await Promise.all([
    prisma.sourceItem.aggregate({
      _count: { id: true },
      where: { collectedAt: { gte: new Date(todayStr + "T00:00:00.000Z") } },
    }),
    prisma.candidate.findMany({
      where: { date: todayStr },
      orderBy: [{ platform: "asc" }, { label: "asc" }],
    }),
    prisma.draft.count({ where: { createdAt: { gte: new Date(todayStr + "T00:00:00.000Z") } } }),
    prisma.runLog.findMany({
      orderBy: { startedAt: "desc" },
      take: 10,
    }),
  ]);

  const economyCount = await prisma.sourceItem.count({
    where: {
      category: "ECONOMY",
      collectedAt: { gte: new Date(todayStr + "T00:00:00.000Z") },
    },
  });
  const shoppingCount = await prisma.sourceItem.count({
    where: {
      category: "SHOPPING",
      collectedAt: { gte: new Date(todayStr + "T00:00:00.000Z") },
    },
  });

  return NextResponse.json({
    date: todayStr,
    sourceCount: sources._count.id,
    economyCount,
    shoppingCount,
    candidateCount: candidates.length,
    draftCount: drafts,
    candidates,
    recentLogs,
  });
}
