import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = 10;

  const [drafts, total] = await Promise.all([
    prisma.draft.findMany({
      include: { candidate: { select: { label: true, platform: true, category: true } } },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: (page - 1) * limit,
    }),
    prisma.draft.count(),
  ]);

  return NextResponse.json({ drafts, total, page, limit });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json() as { id: string; status: "DRAFT" | "SENT" | "ARCHIVED" };
  const { id, status } = body;

  const updated = await prisma.draft.update({
    where: { id },
    data: { status },
  });

  return NextResponse.json({ ok: true, draft: updated });
}
