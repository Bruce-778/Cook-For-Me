import type { Metadata } from "next";
import { AiFoodAssistant } from "@/components/ai-food-assistant";
import { ingredientShortcuts } from "@/lib/recipe-search";
import { publicRecipes, totalMinutes } from "@/lib/recipes";

export const metadata: Metadata = {
  title: "问小厨",
  description: "告诉小厨冰箱里有什么、几个人吃、能做多久，从胡闹厨房的菜谱里找一餐。",
};

export default async function AssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ pantry?: string; minutes?: string }>;
}) {
  const { pantry, minutes } = await searchParams;
  const foods = typeof pantry === "string" ? ingredientShortcuts.filter((i) => pantry.split("、").includes(i)) : [];
  const time = [15, 30, 60].includes(Number(minutes)) ? Number(minutes) + " 分钟内" : "";
  const question = [foods.length && "有" + foods.join("、"), time].filter(Boolean).join("，");
  const draft = question ? question + "，做什么好？" : "";
  const recipeIndex = publicRecipes.map((r) => ({
    slug: r.slug,
    title: r.title,
    totalMinutes: totalMinutes(r),
    servings: r.servings,
  }));
  return (
    <div className="page-shell section-pad">
      <AiFoodAssistant key={draft} draft={draft} recipeIndex={recipeIndex} />
    </div>
  );
}
