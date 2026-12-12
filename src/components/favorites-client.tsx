"use client";

import Link from "next/link";
import { ArrowRight, ChefHat, Bookmark, History, SlidersHorizontal, Trash2 } from "lucide-react";
import { useMemo, useSyncExternalStore } from "react";
import { RecipeCard } from "@/components/recipe-card";
import {
  FAVORITES_KEY,
  readStringList,
  writeStringList,
  subscribeLocal,
  readLocal,
  writeLocal,
  RECENTS_KEY,
} from "@/lib/local-store";
import { type RecipePreview, totalMinutes } from "@/lib/recipe-search";
import { DietSettings } from "@/components/diet-settings";

type SortOption = "saved" | "time" | "difficulty";

function subscribeToFavorites(notify: () => void) {
  return subscribeLocal(FAVORITES_KEY, notify);
}

function getFavoritesSnapshot() {
  return JSON.stringify(readStringList(FAVORITES_KEY));
}

function FavoritesContent({ recipes }: { recipes: RecipePreview[] }) {
  const snapshot = useSyncExternalStore(subscribeToFavorites, getFavoritesSnapshot, () => "[]");
  const favoriteSlugs = useMemo(() => JSON.parse(snapshot) as string[], [snapshot]);
  const sort = useFavoritesSort();

  const favoriteRecipes = useMemo(() => {
    const recipeBySlug = new Map(recipes.map((recipe) => [recipe.slug, recipe]));
    const selected = favoriteSlugs.flatMap((slug) => {
      const recipe = recipeBySlug.get(slug);
      return recipe ? [recipe] : [];
    });
    if (sort.value === "time") return selected.sort((a, b) => totalMinutes(a) - totalMinutes(b));
    if (sort.value === "difficulty")
      return selected.sort((a, b) => a.difficulty - b.difficulty || totalMinutes(a) - totalMinutes(b));
    return selected;
  }, [favoriteSlugs, recipes, sort.value]);

  const unavailableCount = favoriteSlugs.length - favoriteRecipes.length;
  const availableSlugs = new Set(recipes.map((recipe) => recipe.slug));
  const unavailableSlugs = favoriteSlugs.filter((slug) => !availableSlugs.has(slug));
  const removeFavorite = (slug: string) =>
    writeStringList(
      FAVORITES_KEY,
      readStringList(FAVORITES_KEY).filter((item) => item !== slug),
    );

  if (favoriteSlugs.length === 0) {
    return (
      <section className="mt-6 rounded-3xl border border-dashed border-primary/25 bg-white px-6 py-8 text-center">
        <div className="relative mx-auto grid size-22 place-items-center rounded-full bg-secondary">
          <ChefHat className="size-14 text-primary" aria-hidden="true" />
          <Bookmark
            className="absolute -right-1 top-2 size-9 rotate-12 fill-primary text-primary"
            aria-hidden="true"
          />
        </div>
        <h2 className="mt-6 text-2xl font-black tracking-tight md:text-3xl">还没有收藏的菜</h2>
        <p className="mx-auto mt-3 max-w-md leading-7 text-muted-foreground">点一下菜谱上的书签，下次在这里找。</p>
        <Link
          href="/discover"
          className="mt-7 inline-flex h-13 items-center gap-2 rounded-full bg-primary px-6 font-bold text-white transition hover:bg-[#da4d28]"
        >
          去看看菜谱 <ArrowRight className="size-4" />
        </Link>
      </section>
    );
  }

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-y border-border/70 py-4 md:mt-10">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Bookmark className="size-4 fill-primary text-primary" />
          已收藏 {favoriteRecipes.length} 道菜
        </p>
        <label className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <SlidersHorizontal className="size-4" />
          <span className="sr-only sm:not-sr-only">排序</span>
          <select
            value={sort.value}
            onChange={(event) => sort.setValue(event.target.value as SortOption)}
            aria-label="收藏排序方式"
            className="h-11 rounded-full border bg-card px-4 font-bold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <option value="saved">最近收藏</option>
            <option value="time">制作时间最短</option>
            <option value="difficulty">最易上手</option>
          </select>
        </label>
      </div>

      {unavailableCount > 0 && (
        <div
          className="mt-5 rounded-[20px] border border-dashed bg-card p-4 text-sm text-muted-foreground"
          role="status"
        >
          <p>有 {unavailableCount} 道收藏暂不可用，不影响其他菜谱。</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {unavailableSlugs.map((slug) => (
              <li
                key={slug}
                className="flex min-w-0 items-center justify-between gap-3 rounded-[14px] bg-muted/70 px-3 py-2"
              >
                <span className="truncate font-mono text-xs">{slug}</span>
                <button
                  type="button"
                  onClick={() => removeFavorite(slug)}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-destructive transition hover:bg-destructive/10"
                  aria-label={`移除不可用收藏 ${slug}`}
                >
                  <Trash2 className="size-3.5" />
                  移除
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {favoriteRecipes.length > 0 ? (
        <div className="mt-6 recipe-grid">
          {favoriteRecipes.map((recipe) => (
            <RecipeCard key={recipe.slug} recipe={recipe} from="/favorites" />
          ))}
        </div>
      ) : (
        <section className="mt-6 rounded-[24px] border border-dashed bg-card p-8 text-center">
          <ChefHat className="mx-auto size-10 text-primary" />
          <h2 className="mt-3 text-xl font-black">收藏的菜暂时不可用</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">去菜谱页收藏一些新的味道吧。</p>
          <Link
            href="/discover"
            className="mt-5 inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-bold text-white"
          >
            发现菜谱
          </Link>
        </section>
      )}
    </>
  );
}

function useFavoritesSort() {
  const key = "cfm:v1:favorites-sort";
  const subscribe = (notify: () => void) => subscribeLocal(key, notify);
  const getSnapshot = (): SortOption => {
    const value = readLocal(key);
    return value === "time" || value === "difficulty" ? value : "saved";
  };
  const value = useSyncExternalStore(subscribe, getSnapshot, () => "saved" as SortOption);
  const setValue = (next: SortOption) => {
    writeLocal(key, next);
  };
  return { value, setValue };
}

function RecentRecipes({ recipes }: { recipes: RecipePreview[] }) {
  const recents = useSyncExternalStore(
    (fn) => subscribeLocal(RECENTS_KEY, fn),
    () => JSON.stringify(readStringList(RECENTS_KEY)),
    () => "[]",
  );
  const items = (JSON.parse(recents) as string[]).flatMap((slug) => recipes.filter((r) => r.slug === slug));
  if (!items.length) return null;
  return (
    <section className="mt-9 border-t pt-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xl font-black">
          <History className="size-5 text-primary" />
          最近看过
        </h2>
        <button className="text-link" onClick={() => writeLocal(RECENTS_KEY, null)}>
          清空记录
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {items.map((item) => (
          <Link key={item.slug} href={"/recipes/" + item.slug + "?from=/favorites"} className="filter-chip">
            {item.title}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function FavoritesClient({ recipes }: { recipes: RecipePreview[] }) {
  return (
    <>
      <FavoritesContent recipes={recipes} />
      <RecentRecipes recipes={recipes} />
      <DietSettings />
    </>
  );
}
