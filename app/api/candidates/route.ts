import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { today } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date") ?? today();

  const candidates = await prisma.candidate.findMany({
    where: { date },
    include: { drafts: { select: { id: true, status: true } } },
    orderBy: [{ platform: "asc" }, { label: "asc" }],
  });

  return NextResponse.json({ date, candidates });
}
