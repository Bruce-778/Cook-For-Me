import { recipePreview, searchRecipes } from "./recipe-search";
import type { Recipe } from "./recipes";

export const charts = {
  time: { label: "快手榜", note: "从备菜到出锅，等待时间也算在内。" },
  easy: { label: "易做榜", note: "星星越多越好做。同星先看步骤少的，再看用时短的。" },
  few: { label: "省料榜", note: "按用料种类从少到多排，水、食盐和食用油不计。" },
  popular: { label: "人气榜", note: "只统计最近 7 天的真实点赞，同票时看累计点赞。" },
} as const;
export type Chart = keyof typeof charts;

export function recipeChart(published: Recipe[], weekly: Recipe[], requested: unknown) {
  const hasLikes = weekly.length > 0;
  const tabs: Chart[] = hasLikes ? ["popular", "time", "easy", "few"] : ["time", "easy", "few"];
  const active = tabs.find((key) => key === requested) ?? tabs[0];
  const list =
    active === "popular"
      ? weekly.slice(0, 10).map(recipePreview)
      : searchRecipes(published.filter((r) => !r.babyAge).map(recipePreview), { sort: active }).slice(0, 10);
  return { active, list, tabs };
}
