import { NextRequest, NextResponse } from "next/server";
import { publicRecipes } from "@/lib/recipes";
import { parseFilters, recipePreview, searchRecipes, sortLabels } from "@/lib/recipe-search";
import { getLikeCountMap } from "@/lib/likes";

export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const filters = parseFilters(p);
  const page = Number(p.get("page") ?? 1);
  const rawLimit = Number(p.get("limit") ?? 24);
  const invalidNumber = (["maxTime", "difficulty", "spice", "babyAge"] as const)
    .some(key => p.has(key) && (!p.get(key)?.trim() || filters[key] !== Number(p.get(key))));
  if (invalidNumber || !Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(rawLimit) || rawLimit < 1
    || (p.get("q") ?? "").length > 120 || (filters.dietType && !["荤", "素", "半荤素"].includes(filters.dietType))
    || (p.has("sort") && !Object.hasOwn(sortLabels, p.get("sort")!))) {
    return NextResponse.json({ code: "INVALID_QUERY", message: "请检查筛选条件、排序和页码。" }, { status: 400 });
  }
  const limit = Math.min(80, rawLimit);
  const counts = await getLikeCountMap();
  const bySlug = new Map(publicRecipes.map(recipe => {
    const v = counts.get(recipe.slug);
    return [recipe.slug, v ? { ...recipe, likes: v.totalLikes, weeklyLikes: v.weeklyLikes } : recipe];
  }));
  const filtered = searchRecipes(Array.from(bySlug.values(), recipePreview), filters);
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit).map(r => bySlug.get(r.slug));
  return NextResponse.json({ items, total: filtered.length, page, limit });
}
