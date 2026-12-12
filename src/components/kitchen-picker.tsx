"use client";

import Link from "next/link";
import { Check, ChevronRight, Plus, RefreshCw, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { discoverUrl, ingredientShortcuts, searchRecipes, type RecipePreview } from "@/lib/recipe-search";
import { RecipeCard } from "./recipe-card";

const suggestions = [
  "番茄炒蛋",
  "可乐鸡翅",
  "蒜蓉西兰花",
  "葱油拌面",
  "白灼虾",
  "香煎鸡翅",
  "手撕包菜",
  "冬瓜排骨汤",
];
const times = [0, 15, 30, 60];
const pickKey = "cfm:v1:pantry";

export function KitchenPicker({ recipes }: { recipes: RecipePreview[] }) {
  const [selected, select] = useState<string[]>([]);
  const [maxTime, setTime] = useState(0);
  const [start, setStart] = useState(0);
  const q = selected.join("、");
  const options = useMemo(
    () => ingredientShortcuts.filter((item) => searchRecipes(recipes, { q: item }).length),
    [recipes],
  );
  const assistantUrl = "/assistant?" + new URLSearchParams({ pantry: q, minutes: String(maxTime) });
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const saved = JSON.parse(window.sessionStorage.getItem(pickKey) || "null");
        if (!saved || !times.includes(saved.time) || !Array.isArray(saved.foods)) return;
        select(options.filter((item) => saved.foods.includes(item)));
        setTime(saved.time);
      } catch {
        /* Temporary selections are optional. */
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [options]);
  const filtered = useMemo(() => {
    const matches = searchRecipes(recipes, { q, maxTime });
    if (q) return matches;
    const rank = (r: RecipePreview) => {
      const index = suggestions.indexOf(r.title);
      return index === -1 ? suggestions.length + Number(Boolean(r.babyAge)) : index;
    };
    return matches.sort((a, b) => rank(a) - rank(b));
  }, [maxTime, q, recipes]);
  const results = filtered.slice(start, start + 4);
  if (filtered.length > 4 && results.length < 4) results.push(...filtered.slice(0, 4 - results.length));
  const more = filtered.length > 4;
  const choices =
    !filtered.length && selected.length > 1
      ? selected.filter((item) => searchRecipes(recipes, { q: item, maxTime }).length)
      : [];
  function choose(next: string[], time = maxTime) {
    select(next);
    setTime(time);
    setStart(0);
    try {
      window.sessionStorage.setItem(pickKey, JSON.stringify({ foods: next, time }));
    } catch {
      /* The picker still works without storage. */
    }
  }

  return (
    <section className="mt-8 md:mt-11" aria-labelledby="kitchen-heading">
      <div className="flex items-center justify-between gap-2">
        <h2 id="kitchen-heading" className="section-title">
          冰箱里有什么？
        </h2>
        {selected.length || maxTime ? (
          <button className="text-link" onClick={() => choose([], 0)}>
            <RotateCcw />
            重选
          </button>
        ) : (
          <Link className="text-link" href="/discover">
            全部 {recipes.length} 道 <ChevronRight />
          </Link>
        )}
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2 sm:flex sm:flex-wrap md:gap-3">
        {options.map((item) => {
          const active = selected.includes(item);
          const Icon = active ? Check : Plus;
          return (
            <button
              type="button"
              key={item}
              aria-pressed={active}
              onClick={() => choose(active ? selected.filter((i) => i !== item) : [...selected, item])}
              className="inline-flex h-11 items-center justify-center gap-1 rounded-[14px] border bg-white text-sm font-bold whitespace-nowrap transition-colors hover:border-primary/40 aria-pressed:border-primary aria-pressed:bg-secondary aria-pressed:text-primary sm:px-4 md:h-12 lg:flex-1 lg:gap-2 lg:text-base"
            >
              <Icon className="size-3.5 text-primary md:size-4" />
              {item}
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 md:mt-6">
        <div className="flex flex-wrap gap-1.5" aria-label="按时间选择">
          {times.map((time) => (
            <button
              key={time}
              type="button"
              onClick={() => choose(selected, time)}
              aria-pressed={time === maxTime}
              className="min-h-10 rounded-full px-2 text-[13px] font-bold text-muted-foreground hover:text-primary aria-pressed:bg-foreground aria-pressed:text-white sm:px-3.5 sm:text-sm"
            >
              {time ? time + " 分钟内" : "不限时"}
            </button>
          ))}
        </div>
        <div className="flex min-h-11 items-center gap-4 max-sm:w-full max-sm:justify-between">
          <p className="text-sm font-semibold text-muted-foreground" role="status">
            {q || maxTime ? "符合条件的有 " + filtered.length + " 道" : "这顿可以试试"}
            {more && <span className="sr-only">，当前显示{results.map((r) => r.title).join("、")}</span>}
          </p>
          {more && (
            <button
              type="button"
              className="text-link text-primary"
              onClick={() => setStart(start + 4 >= filtered.length ? 0 : start + 4)}
            >
              <RefreshCw /> 换一批
            </button>
          )}
        </div>
      </div>
      {filtered.length ? (
        <div className="recipe-grid mt-3 md:mt-5 lg:grid-cols-4">
          {results.map((recipe) => (
            <RecipeCard key={recipe.slug} recipe={recipe} from="/#kitchen-heading" />
          ))}
        </div>
      ) : (
        <div className="mt-3 rounded-3xl border border-dashed bg-white px-5 py-9 text-center">
          <h3 className="text-lg font-bold">暂时没找到同时满足这些条件的菜</h3>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {choices.map((item) => (
              <button key={item} className="secondary-action" onClick={() => choose([item])}>
                只看{item}
              </button>
            ))}
            {maxTime > 0 && (
              <button className="secondary-action" onClick={() => choose(selected, 0)}>
                不限时间
              </button>
            )}
            <button className="primary-action" onClick={() => choose([], 0)}>
              重新选择
            </button>
          </div>
        </div>
      )}
      {(more || q || maxTime > 0) && (
        <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-1">
          {more && (
            <Link className="text-link" href={discoverUrl({ q, maxTime })}>
              查看全部匹配 <ChevronRight />
            </Link>
          )}
          {(q || maxTime > 0) && (
            <Link href={assistantUrl} className="text-link text-primary">
              <Sparkles />
              带着这些条件问小厨
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
