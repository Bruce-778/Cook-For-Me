"use client";

import Link from "next/link";
import { Check, ChevronDown, Copy, Dices, LoaderCircle, RefreshCw, ShoppingBasket } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDietSettings } from "@/lib/use-diet-settings";
import { DIETARY_OPTIONS } from "@/lib/diet-options";
import { readLocal, writeLocal } from "@/lib/local-store";
import { formatAmount } from "@/lib/step-ingredients";
import type { BlindBoxInput, MenuResult } from "@/lib/blindbox";
import type { RecipePreview } from "@/lib/recipe-search";
import type { Ingredient } from "@/lib/recipes";
import { RecipeCard } from "./recipe-card";
import { ServingsControl } from "./servings-control";
import { announce } from "./feedback";

type Menu = Omit<MenuResult, "recipes"> & { recipes: RecipePreview[] };
type SavedMenu = { settings: string; slugs: string[]; checked: string[] };
const storageKey = "cfm:v2:menu";
const itemKey = (i: Ingredient) => [i.name, i.amount.toFixed(3), i.unit].join(":");
function amount(i: Ingredient) {
  // Buy whole eggs, but the individual cooking recipe specifies the weight to use.
  return (["个", "只", "张", "颗", "块"].includes(i.unit) ? Math.ceil(i.amount) : formatAmount(i.amount)) + i.unit;
}
function readMenu(settings: string) {
  try {
    const saved = JSON.parse(readLocal(storageKey) || "null") as SavedMenu | null;
    if (saved?.settings === settings && Array.isArray(saved.slugs) && Array.isArray(saved.checked)) return saved;
  } catch {
    /* No resumable menu. */
  }
  return null;
}

async function requestMenu(input: BlindBoxInput, signal: AbortSignal) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const timer = window.setTimeout(cancel, 10000);
  signal.addEventListener("abort", cancel, { once: true });
  try {
    const request = await fetch("/api/blindbox", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, compact: true }),
      signal: controller.signal,
    });
    const data = (await request.json()) as Menu & { message?: string };
    if (!request.ok) return { error: data.message || "没能搭配成功，请稍后再试。" };
    return { data };
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

function MenuWorkspace({ settings, input }: { settings: string; input: BlindBoxInput }) {
  const [saved] = useState(() => readMenu(settings));
  const [result, setResult] = useState<Menu | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [busy, setBusy] = useState<number | null>(saved ? -2 : null);
  const [error, setError] = useState("");
  const [manualCopy, setManualCopy] = useState("");
  const results = useRef<HTMLElement>(null);
  const pending = useRef<AbortController | null>(null);

  // A saved menu contains only ids and checks. Restore from the current public
  // catalogue so older slugs and newly incompatible dishes cannot reappear.
  useEffect(() => {
    if (saved) {
      const controller = new AbortController();
      pending.current = controller;
      requestMenu({ ...JSON.parse(settings), currentSlugs: saved.slugs, restore: true }, controller.signal)
        .then(({ data, error }) => {
          if (controller.signal.aborted) return;
          if (!data) {
            setError(error);
            return;
          }
          setResult(data);
          setChecked(data.shoppingList.map(itemKey).filter((k) => saved.checked.includes(k)));
        })
        .catch(() => {
          if (!controller.signal.aborted) setError("没能恢复上次菜单，请重试。");
        })
        .finally(() => {
          if (!controller.signal.aborted) setBusy(null);
        });
    }
    return () => pending.current?.abort();
  }, [saved, settings]);

  function persist(menu: Menu, selected: string[]) {
    setChecked(selected);
    setManualCopy("");
    const saved: SavedMenu = { settings, checked: selected, slugs: menu.recipes.map((r) => r.slug) };
    if (!writeLocal(storageKey, JSON.stringify(saved))) announce("浏览器未允许保存，刷新后将丢失菜单");
  }
  async function generate(replaceIndex?: number) {
    if (busy !== null) return;
    setBusy(replaceIndex ?? -1);
    setError("");
    const controller = new AbortController();
    pending.current = controller;
    const slugs = result?.recipes.map((r) => r.slug);
    try {
      const { data, error } = await requestMenu(
        {
          ...input,
          replaceIndex,
          currentSlugs: replaceIndex !== undefined ? slugs : undefined,
          avoidSlugs: replaceIndex === undefined ? slugs : undefined,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!data) {
        setError(error);
        return;
      }
      if (slugs && data.recipes.every((r) => slugs.includes(r.slug))) {
        setError("这组条件下暂时没有更多搭配，已保留原菜单。");
        return;
      }
      setResult(data);
      persist(
        data,
        replaceIndex === undefined ? [] : data.shoppingList.map(itemKey).filter((k) => checked.includes(k)),
      );
      if (replaceIndex !== undefined) announce("已换成" + data.recipes[replaceIndex].title + "，购物清单已更新");
      else
        requestAnimationFrame(() => {
          results.current?.focus({ preventScroll: true });
          results.current?.scrollIntoView({ block: "start" });
        });
    } catch {
      if (!controller.signal.aborted) setError("暂时连不上厨房，请稍后重试。");
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  }

  async function copy() {
    if (!result) return;
    const list = result.shoppingList.filter((i) => !checked.includes(itemKey(i)));
    const text = [
      "胡闹厨房 · " + result.servings + " 人份",
      result.recipes.map((r) => r.title).join("、"),
      ...list.map((i) => "□ " + i.name + " " + amount(i)),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      announce("已复制剩余 " + list.length + " 项");
    } catch {
      setManualCopy(text);
    }
  }

  return (
    <>
      <button
        type="button"
        className="primary-action mt-5 h-14 w-full text-base sm:mt-6"
        onClick={() => void generate()}
        disabled={busy !== null}
      >
        {busy !== null ? <LoaderCircle className="animate-spin" /> : <Dices />}
        {busy === -2
          ? "正在恢复菜单"
          : busy !== null
            ? "正在搭配"
            : !result
              ? "打开盲盒"
              : input.babyAge
                ? "换一份辅食"
                : "换一桌"}
      </button>
      {error && (
        <div
          role="alert"
          className="sticky top-2 z-10 mt-3 rounded-2xl border border-primary/20 bg-[#fff1e7] px-4 py-2 text-sm font-semibold leading-6 text-secondary-foreground md:top-20"
        >
          {error}
          <Link href="/discover" className="text-link ml-2 text-primary">
            按食材找菜
          </Link>
        </div>
      )}
      {result && (
        <>
          <section ref={results} tabIndex={-1} className="mt-9 scroll-mt-24 outline-none">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="section-title">
                {result.servings} 人菜单 · 约 {result.estimatedMinutes} 分钟
              </h2>
              <a className="text-link text-primary" href="#shopping">
                <ShoppingBasket />
                购物清单（{result.shoppingList.length}）
              </a>
            </div>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {result.reason} · {result.stapleSuggestion}
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {result.recipes.map((recipe, i) => (
                <div className="flex flex-col gap-1.5 [&>article]:flex-1" key={i}>
                  <RecipeCard recipe={recipe} servings={result.servings} from="/blindbox" />
                  {!input.babyAge && (
                    <button
                      type="button"
                      className="secondary-action w-full rounded-xl"
                      aria-label={"更换" + recipe.title}
                      disabled={busy !== null}
                      onClick={() => void generate(i)}
                    >
                      <RefreshCw className={busy === i ? "animate-spin" : ""} />
                      换一道
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
          <section id="shopping" className="mt-9 scroll-mt-24 rounded-3xl border bg-white p-5 md:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="section-title">购物清单</h2>
                <p role="status" className="mt-1.5 text-sm text-accent-foreground">
                  {checked.length === result.shoppingList.length
                    ? "全部备齐了！"
                    : "还差 " + (result.shoppingList.length - checked.length) + " 项"}
                </p>
              </div>
              {checked.length === result.shoppingList.length ? (
                <button className="secondary-action" onClick={() => persist(result, [])}>
                  清空勾选
                </button>
              ) : (
                <button className="secondary-action" onClick={copy}>
                  <Copy />
                  复制待购
                </button>
              )}
            </div>
            {manualCopy && (
              <label className="mt-4 block text-sm font-bold">
                长按复制
                <textarea
                  readOnly
                  className="mt-2 min-h-28 w-full rounded-xl border p-3"
                  onFocus={(e) => e.target.select()}
                  value={manualCopy}
                />
              </label>
            )}
            <div className="mt-5 grid gap-5 md:grid-cols-3 lg:gap-9">
              {(["主料", "辅料", "调料"] as const).map((group) => {
                const items = result.shoppingList.filter((i) => i.group === group);
                if (!items.length) return null;
                return (
                  <fieldset key={group}>
                    <legend className="pb-2 text-sm font-bold text-muted-foreground">{group}</legend>
                    {items.map((i) => {
                      const key = itemKey(i);
                      const selected = checked.includes(key);
                      return (
                        <label key={key} className="flex min-h-12 cursor-pointer items-center gap-2 border-t">
                          <input
                            type="checkbox"
                            className="size-5 accent-[#53774d]"
                            checked={selected}
                            disabled={busy !== null}
                            onChange={() =>
                              persist(result, selected ? checked.filter((v) => v !== key) : [...checked, key])
                            }
                          />
                          <span className={"flex-1 " + (selected ? "text-muted-foreground line-through" : "")}>
                            {i.name}
                          </span>
                          <strong className="text-sm tabular-nums">{amount(i)}</strong>
                        </label>
                      );
                    })}
                  </fieldset>
                );
              })}
            </div>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              按整份采购，实际用量看各道菜。请核对调料配料表和过敏原。
            </p>
          </section>
        </>
      )}
    </>
  );
}

export function BlindBoxClient() {
  const {
    servings,
    setServings,
    babyAge,
    setBabyAge,
    exclusions,
    setExclusions,
    maxMinutes,
    setMaxMinutes,
    hydrated,
  } = useDietSettings();
  const input = { servings: babyAge ? 1 : servings, maxMinutes, exclusions, babyAge: babyAge || undefined };
  const settings = JSON.stringify({
    ...input,
    exclusions: DIETARY_OPTIONS.filter((item) => exclusions.includes(item)),
  });
  const number = servings <= 2 || maxMinutes === 30 ? 2 : servings <= 4 ? 4 : 5;
  return (
    <div className="page-shell section-pad">
      <div className="mx-auto max-w-[1020px]">
        <h1 className="page-title flex items-center gap-3">
          <Dices className="size-9 text-primary" />
          食物盲盒
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground md:text-base">
          选好条件，配出一桌菜和一张购物清单。
        </p>
        <fieldset className="mt-6 min-w-0 rounded-3xl border bg-white p-4 card-shadow md:p-7" disabled={!hydrated}>
          <legend className="sr-only">这顿饭的条件</legend>
          <div className="grid gap-5 sm:grid-cols-[1fr_1.6fr_1fr]">
            <div className="flex items-center justify-between gap-3 sm:grid sm:justify-start">
              <span className="text-sm font-bold">几个人吃</span>
              <ServingsControl servings={input.servings} onChange={setServings} disabled={!!babyAge} />
            </div>
            <div>
              <p className="mb-3 text-sm font-bold" id="box-budget">
                能做多久
              </p>
              <div className="flex gap-1.5" role="group" aria-labelledby="box-budget">
                {([30, 60, 0] as const).map((n) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={n === maxMinutes}
                    onClick={() => setMaxMinutes(n)}
                    className="filter-chip flex-1 px-2 md:px-4"
                  >
                    {n ? n + " 分钟" : "不限"}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between gap-3 text-sm font-bold sm:grid sm:justify-stretch">
              <span>宝宝餐</span>
              <select
                value={babyAge}
                onChange={(e) => setBabyAge(Number(e.target.value))}
                className="h-11 min-w-32 rounded-xl border bg-white px-3"
              >
                <option value={0}>不做辅食</option>
                {Array.from({ length: 19 }, (_, i) => (
                  <option key={i + 6} value={i + 6}>
                    {i + 6} 月龄
                  </option>
                ))}
              </select>
            </label>
          </div>
          <details className="group mt-5 border-t pt-2">
            <summary className="flex min-h-12 items-center justify-between gap-3 text-sm font-bold">
              <span className="shrink-0">忌口与过敏</span>
              <span className="ml-auto text-right font-medium text-muted-foreground">
                {exclusions.length ? exclusions.join("、") : "未选择"}
              </span>
              <ChevronDown className="size-4 shrink-0 group-open:rotate-180" />
            </summary>
            <div className="mt-2 flex flex-wrap gap-2">
              {DIETARY_OPTIONS.map((option) => {
                const selected = exclusions.includes(option);
                return (
                  <button
                    type="button"
                    className="filter-chip px-3"
                    key={option}
                    aria-pressed={selected}
                    onClick={() => setExclusions((v) => (selected ? v.filter((i) => i !== option) : [...v, option]))}
                  >
                    {selected && <Check className="size-4" />}
                    {option}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs leading-6 text-muted-foreground">
              仅保存在本机。按配方筛选，不能排除包装调料及交叉接触风险。
            </p>
          </details>
          <p
            role="status"
            className="mt-2 rounded-2xl bg-accent p-3 text-sm font-medium leading-6 text-accent-foreground"
          >
            {babyAge
              ? "只生成一份对应月龄的辅食，成人菜单请选「不做辅食」。"
              : "预计搭配 " + number + " 道菜 · 逐道估时，不含另备主食和分锅时间。"}
          </p>
        </fieldset>
        {hydrated ? (
          <MenuWorkspace key={settings} settings={settings} input={input} />
        ) : (
          <button disabled className="primary-action mt-5 h-14 w-full">
            正在读取偏好
          </button>
        )}
      </div>
    </div>
  );
}
