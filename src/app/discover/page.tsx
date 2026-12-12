import type { Metadata } from "next";
import { connection } from "next/server";
import { DiscoverClient } from "@/components/discover-client";
import { publicRecipes } from "@/lib/recipes";
import { recipePreview } from "@/lib/recipe-search";
import { getLikeCountMap } from "@/lib/likes";

export const metadata: Metadata = {
  title: "发现菜谱",
  description: "从手边的食材出发，按时间、难度、口味和场景选家常菜。",
};

export default async function DiscoverPage() {
  await connection();
  const counts = await getLikeCountMap();
  const recipes = publicRecipes.map(recipe => {
    const count = counts.get(recipe.slug);
    return recipePreview(count ? { ...recipe, likes: count.totalLikes, weeklyLikes: count.weeklyLikes } : recipe);
  });
  return <DiscoverClient recipes={recipes} />;
}
