import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { allProviders } from "@/lib/providers";
import { isDuplicateTitle, verifyCronSecret } from "@/lib/utils";
import { scoreBlogFit, scoreImportance } from "@/lib/ai/scoreBlogFit";
import { RunStatus } from "@prisma/client";

export async function POST(req: NextRequest) {
  const isCron = req.headers.get("x-cron-secret") || req.headers.get("authorization");
  if (isCron && !(await verifyCronSecret(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startedAt = new Date();
  const log = await prisma.runLog.create({
    data: { jobName: "collect", status: "RUNNING", startedAt },
  });

  try {
    const existingItems = await prisma.sourceItem.findMany({
      select: { url: true, title: true },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    const existingUrls = new Set(existingItems.map((i) => i.url));
    const existingTitles = existingItems.map((i) => i.title);

    let collected = 0;
    let skipped = 0;

    for (const provider of allProviders) {
      try {
        const items = await provider.fetch();
        for (const item of items) {
          if (existingUrls.has(item.url)) { skipped++; continue; }
          if (isDuplicateTitle(item.title, existingTitles)) { skipped++; continue; }

          const created = await prisma.sourceItem.create({
            data: {
              category: item.category,
              sourceType: item.sourceType,
              title: item.title,
              url: item.url,
              publisher: item.publisher,
              publishedAt: item.publishedAt,
              summary: item.summary,
              keywords: item.keywords ?? [],
              relatedTickers: item.relatedTickers ?? [],
              relatedProducts: item.relatedProducts ?? [],
              rawMeta: (item.rawMeta ?? {}) as Record<string, string | number | boolean | null>,
              importanceScore: 0,
              blogFitScore: 0,
            },
          });
          const blogFitScore = scoreBlogFit(created);
          const importanceScore = scoreImportance(created);
          await prisma.sourceItem.update({
            where: { id: created.id },
            data: { blogFitScore, importanceScore },
          });
          existingUrls.add(item.url);
          existingTitles.push(item.title);
          collected++;
        }
      } catch (err) {
        console.error(`[collect] provider ${provider.name} 실패:`, err);
      }
    }

    await prisma.runLog.update({
      where: { id: log.id },
      data: {
        status: RunStatus.SUCCESS,
        message: `수집 ${collected}건, 스킵 ${skipped}건`,
        endedAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true, collected, skipped });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.runLog.update({
      where: { id: log.id },
      data: { status: RunStatus.FAILURE, message, endedAt: new Date() },
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
