import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") as "ECONOMY" | "SHOPPING" | null;
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = 20;

  const where = category ? { category } : {};

  const [items, total] = await Promise.all([
    prisma.sourceItem.findMany({
      where,
      orderBy: { collectedAt: "desc" },
      take: limit,
      skip: (page - 1) * limit,
    }),
    prisma.sourceItem.count({ where }),
  ]);

  return NextResponse.json({ items, total, page, limit });
}
