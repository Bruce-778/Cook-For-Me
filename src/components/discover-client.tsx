"use client";

import Link from "next/link";
import { ChevronDown, Search, SearchX, SlidersHorizontal, Sparkles, Trophy, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { easeFilterLabel } from "@/lib/difficulty";
import { RecipeCard } from "./recipe-card";
import {
  audienceCategories,
  categories,
  cuisineCategories,
  defaultFilters,
  discoverUrl,
  parseFilters,
  searchRecipes,
  searchTerms,
  availableSorts,
  type Filters,
  type RecipePreview,
} from "@/lib/recipe-search";

const batch = 16;
const timeOptions = [10, 15, 20, 30, 45, 60, 90];
const spiceLabels = ["不辣", "微辣", "中辣", "很辣"];

export function DiscoverClient({ recipes }: { recipes: RecipePreview[] }) {
  const params = useSearchParams();
  const sorts = useMemo(() => availableSorts(recipes), [recipes]);
  const filters = useMemo(() => {
    const next = parseFilters(params);
    if (!sorts.some(([key]) => key === next.sort)) next.sort = defaultFilters.sort;
    return next;
  }, [params, sorts]);
  const { q, category, tags, maxTime, sort, difficulty, spice, dietType, babyAge } = filters;
  const cuisine = tags.find((tag) => cuisineCategories.includes(tag)) ?? "";
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Keep native IME composition and the cursor intact while the URL changes.
  useEffect(() => {
    if (input.current && input.current.value !== q) input.current.value = q;
  }, [q]);
  const visible = Math.max(batch, Math.min(recipes.length, Number(params.get("show")) || batch));
  const filtered = useMemo(() => searchRecipes(recipes, filters), [recipes, filters]);
  const terms = searchTerms(q);

  function change(updates: Partial<Filters>) {
    const next = { ...filters, ...updates };
    if (!next.tags.includes("宝宝辅食")) next.babyAge = 0;
    window.history.replaceState(null, "", discoverUrl(next));
  }
  function toggleTag(tag: string) {
    change({ tags: tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag] });
  }
  const active = [
    ...tags.map((tag) => ({ label: tag, remove: () => toggleTag(tag) })),
    ...(maxTime ? [{ label: maxTime + " 分钟内", remove: () => change({ maxTime: 0 }) }] : []),
    ...(difficulty && difficulty < 5
      ? [{ label: easeFilterLabel(difficulty), remove: () => change({ difficulty: 0 }) }]
      : []),
    ...(spice >= 0 ? [{ label: spiceLabels[spice], remove: () => change({ spice: -1 }) }] : []),
    ...(dietType ? [{ label: dietType, remove: () => change({ dietType: "" }) }] : []),
    ...(babyAge ? [{ label: babyAge + " 月龄", remove: () => change({ babyAge: 0 }) }] : []),
  ];
  const canClear = !!(active.length || category !== "全部" || q || sort !== defaultFilters.sort);
  const alternates = filtered.length
    ? []
    : terms.slice(0, 6).flatMap((word) => {
        const n = searchRecipes(recipes, { ...filters, q: word }).length;
        return n ? [{ word, n }] : [];
      });
  return (
    <div className="page-shell section-pad">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="page-title">发现菜谱</h1>
        <div className="flex items-center gap-3 sm:gap-5">
          <Link href="/ranking" className="text-link" aria-label="菜谱榜单">
            <Trophy aria-hidden />
            <span>
              <span className="hidden sm:inline">菜谱</span>榜单
            </span>
          </Link>
          <Link href="/assistant" className="text-link text-primary">
            <Sparkles aria-hidden /> 问小厨
          </Link>
        </div>
      </header>
      <div className="mt-6 flex items-center gap-2 sm:gap-3">
        <div className="flex h-13 min-w-0 flex-1 items-center gap-2 rounded-2xl border bg-white pl-4 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/10 md:h-15">
          <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <input
            ref={input}
            aria-label="搜索菜名或食材"
            defaultValue={q}
            maxLength={120}
            enterKeyHint="search"
            onChange={(event) => change({ q: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
            }}
            placeholder="菜名或食材，如番茄、鸡蛋"
            className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#8e7c71]"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                change({ q: "" });
                input.current?.focus();
              }}
              className="grid size-11 place-items-center"
              aria-label="清除搜索"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="filter-panel"
          onClick={() => setOpen(!open)}
          className="inline-flex h-13 items-center gap-1.5 rounded-2xl border bg-white px-3 text-sm font-bold aria-expanded:border-primary aria-expanded:bg-secondary md:h-15 md:px-6"
        >
          <SlidersHorizontal className="size-4" /> 筛选{active.length ? " · " + active.length : ""}
        </button>
      </div>
      <div className="scroll-rail mt-4" aria-label="菜品类型">
        {categories.map((item) => (
          <button
            type="button"
            key={item}
            onClick={() => change({ category: item })}
            aria-pressed={category === item}
            className="filter-chip"
          >
            {item}
          </button>
        ))}
      </div>
      <section
        hidden={!open}
        id="filter-panel"
        aria-label="更多筛选"
        className="mt-4 rounded-3xl border bg-card p-4 md:p-6"
      >
        <div className="flex flex-wrap gap-2">
          {audienceCategories.map((tag) => (
            <button
              type="button"
              key={tag}
              onClick={() => toggleTag(tag)}
              aria-pressed={tags.includes(tag)}
              className="filter-chip"
            >
              {tag}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <label>
            制作时间
            <select value={maxTime} onChange={(e) => change({ maxTime: Number(e.target.value) })}>
              <option value={0}>不限时间</option>
              {[...new Set([...timeOptions, ...(maxTime ? [maxTime] : [])])].map((n) => (
                <option key={n} value={n}>
                  {n} 分钟内
                </option>
              ))}
            </select>
          </label>
          <label>
            易做程度
            <select
              value={difficulty === 5 ? 0 : difficulty}
              onChange={(e) => change({ difficulty: Number(e.target.value) })}
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {easeFilterLabel(n)}
                </option>
              ))}
            </select>
          </label>
          <label>
            辣度
            <select value={spice} onChange={(e) => change({ spice: Number(e.target.value) })}>
              <option value={-1}>不限辣度</option>
              {spiceLabels.map((s, i) => (
                <option key={s} value={i}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            荤素
            <select value={dietType} onChange={(e) => change({ dietType: e.target.value })}>
              <option value="">不限荤素</option>
              <option>荤</option>
              <option>半荤素</option>
              <option>素</option>
            </select>
          </label>
          <label>
            地方风味
            <select
              value={cuisine}
              onChange={(e) =>
                change({
                  tags: [...tags.filter((t) => !cuisineCategories.includes(t)), ...[e.target.value].filter(Boolean)],
                })
              }
            >
              <option value="">不限地方</option>
              {cuisineCategories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          {tags.includes("宝宝辅食") && (
            <label>
              宝宝月龄
              <select value={babyAge} onChange={(e) => change({ babyAge: Number(e.target.value) })}>
                <option value="0">选择月龄</option>
                {Array.from({ length: 19 }, (_, i) => (
                  <option key={i} value={i + 6}>
                    {i + 6} 月
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <button type="button" className="text-link" onClick={() => change({ ...defaultFilters, q, category })}>
            重置筛选
          </button>
          <button type="button" className="primary-action" onClick={() => setOpen(false)}>
            查看 {filtered.length} 道菜
          </button>
        </div>
      </section>
      {!open && active.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {active.map(({ label, remove }, i) => (
            <button
              type="button"
              className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-accent px-3 text-sm font-semibold text-accent-foreground"
              key={label + i}
              onClick={remove}
              aria-label={"取消筛选：" + label}
            >
              {label}
              <X className="size-3.5" />
            </button>
          ))}
        </div>
      )}
      <div className="my-4 flex items-center justify-between gap-2 border-t pt-4">
        <div className="flex items-center gap-3">
          <h2 className="font-bold" aria-live="polite">
            {filtered.length} 道菜
          </h2>
          {canClear && (
            <button type="button" className="text-link" onClick={() => change(defaultFilters)}>
              清空条件
            </button>
          )}
        </div>
        <select
          value={sort}
          onChange={(e) => change({ sort: e.target.value })}
          className="h-11 rounded-xl border bg-white px-3 text-sm font-bold"
          aria-label="排序方式"
        >
          {sorts.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {filtered.length ? (
        <>
          <div className="recipe-grid">
            {filtered.slice(0, visible).map((recipe) => (
              <RecipeCard
                key={recipe.slug}
                recipe={recipe}
                from={params.size ? "/discover?" + params.toString() : "/discover"}
              />
            ))}
          </div>
          {filtered.length > visible && (
            <div className="mt-7 text-center">
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.set("show", String(visible + batch));
                  window.history.replaceState(null, "", "/discover?" + next);
                }}
                className="secondary-action"
              >
                再看 {Math.min(batch, filtered.length - visible)} 道 <ChevronDown />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-3xl border border-dashed bg-card px-5 py-12 text-center">
          <SearchX className="mx-auto size-10 text-primary" />
          <h2 className="mt-4 text-xl font-black">暂时没有符合条件的菜</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {alternates.length ? "试试单独搜一种食材，其他条件不变。" : "换个菜名，或调整时间和分类试试。"}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {alternates.map(({ word, n }) => (
              <button key={word} className="secondary-action" onClick={() => change({ q: word })}>
                {word} · {n} 道
              </button>
            ))}
            {!alternates.length && (
              <button type="button" onClick={() => change(defaultFilters)} className="primary-action">
                浏览全部菜谱
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
