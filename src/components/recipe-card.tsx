import Link from "next/link";
import { Clock3 } from "lucide-react";
import { type RecipePreview, totalMinutes } from "@/lib/recipe-search";
import type { Recipe } from "@/lib/recipes";
import { FavoriteButton } from "./favorite-button";
import { LikeButton } from "./like-button";
import { DifficultyStars } from "./difficulty-stars";

type CardProps = { recipe: RecipePreview | Recipe; servings?: number; from?: string };

export function RecipeCard({ recipe, servings, from }: CardProps) {
  const query = new URLSearchParams();
  if (servings) query.set("servings", String(servings));
  if (from) query.set("from", from);
  const href = "/recipes/" + recipe.slug + (query.size ? "?" + query : "");
  const foods =
    "foods" in recipe
      ? recipe.foods
      : recipe.ingredients.filter((i) => i.group !== "调料" && !i.name.endsWith("水")).map((i) => i.name);
  return (
    <article className="group relative flex min-w-0 flex-col rounded-[22px] border border-border/85 bg-white px-5 pt-4 pb-2.5 card-shadow transition-colors hover:border-primary/45 has-[:focus-visible]:border-primary">
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <span className="inline-flex items-center gap-1.5 text-[#af431e]">
          <Clock3 className="size-4" />
          {totalMinutes(recipe)} 分钟
        </span>
        <span className="text-muted-foreground">
          {recipe.babyAge
            ? recipe.babyAge.min + "–" + recipe.babyAge.max + " 月龄"
            : [...new Set([recipe.category, recipe.cookingMethod])].join(" · ")}
        </span>
      </div>
      <h3 className="mt-3 text-[1.35rem] font-black tracking-tight">
        <Link
          href={href}
          prefetch={false}
          className="after:absolute after:inset-0 after:rounded-[22px] hover:text-primary"
        >
          {recipe.title}
        </Link>
      </h3>
      <p className="mt-1.5 truncate text-sm text-muted-foreground" title={foods.join("、")}>
        {foods.slice(0, 3).join(" · ")}
      </p>
      <div className="mt-3 mb-4 flex flex-wrap gap-1.5">
        {recipe.featureTags.slice(0, 2).map((tag) => (
          <span key={tag} className="rounded-lg bg-[#fff3e8] px-2.5 py-1 text-xs font-bold text-[#97401d]">
            {tag}
          </span>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between gap-1 border-t border-border/70 pt-2">
        <DifficultyStars
          difficulty={recipe.difficulty}
          className="flex-col items-start gap-0.5 [&_svg]:size-3.5"
          showLabel
        />
        <div className="relative -mr-2 flex items-center">
          <LikeButton slug={recipe.slug} initialCount={recipe.likes} compact />
          <FavoriteButton
            slug={recipe.slug}
            name={recipe.title}
            className="border-none bg-transparent hover:bg-secondary/60"
          />
        </div>
      </div>
    </article>
  );
}
