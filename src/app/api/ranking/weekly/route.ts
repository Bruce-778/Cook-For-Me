import { NextRequest, NextResponse } from "next/server";
import { publicRecipes } from "@/lib/recipes";
import { getCounts, weeklyRanks } from "@/lib/likes";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const limit = Number(request.nextUrl.searchParams.get("limit") ?? 10);
  if (!Number.isInteger(limit) || limit < 1) {
    return NextResponse.json({ code: "INVALID_LIMIT", message: "排行数量必须是正整数。" }, { status: 400 });
  }
  const { bySlug, available } = await getCounts();
  const items = weeklyRanks(publicRecipes, bySlug).slice(0, Math.min(50, limit));
  return NextResponse.json({ items, available, window: "7d", generatedAt: new Date().toISOString() });
}
