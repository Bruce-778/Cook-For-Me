import Link from "next/link";
import { FavoriteButton } from "@/components/favorite-button";
import { type RecipePreview, shoppingIngredients, totalMinutes } from "@/lib/recipe-search";
import { charts, type Chart } from "@/lib/recipe-charts";
import { DifficultyStars } from "@/components/difficulty-stars";

const topColors = ["bg-[#ffe2a6] text-[#7f3e0c]", "bg-[#e7e9ee] text-[#485264]", "bg-[#f7ded0] text-[#954321]"];

function Metric({ recipe, chart }: { recipe: RecipePreview; chart: Chart }) {
  const minutes = totalMinutes(recipe);
  return (
    <span className="flex shrink-0 flex-col items-end gap-1 tabular-nums">
      {chart === "easy" ? (
        <DifficultyStars difficulty={recipe.difficulty} className="[&_svg]:size-3 sm:[&_svg]:size-4" />
      ) : (
        <span className="text-sm font-bold text-primary">
          <strong className="text-lg font-black sm:text-xl">
            {chart === "time" ? minutes : chart === "few" ? shoppingIngredients(recipe).length : recipe.weeklyLikes}
          </strong>
          {chart === "time" ? " 分钟" : chart === "few" ? " 样" : " 人喜欢"}
        </span>
      )}
      <span className="text-xs text-muted-foreground sm:text-sm">
        {chart === "time" ? recipe.stepCount + " 步" : minutes + " 分钟"}
      </span>
    </span>
  );
}

export function RankingList({ recipes, chart }: { recipes: RecipePreview[]; chart: Chart }) {
  const query = new URLSearchParams({ from: "/ranking?by=" + chart });
  return (
    <ol
      aria-label={charts[chart].label}
      className="divide-y divide-border/70 rounded-[24px] border bg-white card-shadow"
    >
      {recipes.map((recipe, index) => {
        const foods = chart === "few" ? shoppingIngredients(recipe) : recipe.foods;
        return (
          <li
            key={recipe.slug}
            className="flex items-center gap-1 pr-1 first:rounded-t-[24px] last:rounded-b-[24px] hover:bg-secondary/25 sm:gap-4 sm:pr-4"
          >
            <Link
              href={"/recipes/" + recipe.slug + "?" + query}
              prefetch={false}
              className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl py-4 pl-3 sm:gap-5 sm:py-5 sm:pl-6"
            >
              <span
                aria-hidden
                className={
                  "grid size-7 shrink-0 place-items-center rounded-xl text-sm font-black tabular-nums sm:size-9 sm:text-base " +
                  (topColors[index] ?? "text-muted-foreground")
                }
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="sr-only">第 {index + 1} 名，</span>
                <span className="block text-base leading-snug font-black group-hover:text-primary sm:text-lg">
                  {recipe.title}
                </span>
                <span
                  className="mt-1 block truncate text-[13px] text-muted-foreground sm:text-sm"
                  title={foods.join("、")}
                >
                  {foods.slice(0, 4).join(" · ")}
                </span>
              </span>
              <Metric recipe={recipe} chart={chart} />
            </Link>
            <FavoriteButton
              slug={recipe.slug}
              name={recipe.title}
              className="shrink-0 border-none bg-transparent hover:bg-secondary"
            />
          </li>
        );
      })}
    </ol>
  );
}
