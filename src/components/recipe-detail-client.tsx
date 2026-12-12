"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ChefHat,
  ChevronDown,
  ClipboardList,
  Clock3,
  Copy,
  ExternalLink,
  Flame,
  ListOrdered,
  PlayCircle,
  Share2,
  ShieldCheck,
  Utensils,
} from "lucide-react";
import type { Recipe } from "@/lib/recipes";
import { recipeOrigin } from "@/lib/recipe-links";
import { totalMinutes } from "@/lib/recipe-search";
import { scaledIngredient, validServings } from "@/lib/step-ingredients";
import { readStringList, RECENTS_KEY, subscribeLocal, writeStringList } from "@/lib/local-store";
import { DifficultyStars } from "./difficulty-stars";
import { FavoriteButton } from "./favorite-button";
import { LikeButton } from "./like-button";
import { announce } from "./feedback";
import { ServingsControl } from "./servings-control";
import { StepNotes } from "./step-notes";

function toolsFor(recipe: Recipe) {
  if (recipe.slug === "rice-cooker-chicken-rice") return "电饭煲、量杯";
  if (recipe.slug === "guo-bao-rou") return "深锅、油温计、漏勺、炒锅";
  if (recipe.slug === "cola-chicken-wings" || recipe.cookingMethod === "红烧") return "带盖炒锅、锅铲";
  if (recipe.slug === "homemade-dumplings" || recipe.slug === "pork-wontons") return "拌馅盆、汤锅、漏勺";
  if (recipe.cookingMethod === "煎制") return "平底锅、锅铲";
  if (recipe.cookingMethod === "快炒") return "炒锅、锅铲、调料碗";
  const steps = recipe.steps.map((s) => s.text).join("");
  const tools = [
    /蒸锅|蒸盘|上汽|蒸屉|蒸架|足汽/.test(steps) && "蒸锅",
    /平底锅|不粘锅/.test(steps) && "平底锅",
    /炒锅|翻炒|爆香|回锅炒|滑炒/.test(steps) && "炒锅",
    /另锅|汤锅|炖煮|熬粥|冷水下锅|大锅|煮沸|煮开/.test(steps) && "汤锅",
    /过筛|细筛/.test(steps) && "细筛",
    /擀/.test(steps) && "擀面杖",
  ].filter(Boolean);
  if (!tools.length) return recipe.cookingMethod === "凉拌" ? "拌菜碗、干净刀板" : "锅、锅铲、量勺";
  return tools.join("、");
}

function IngredientChecklist({ recipe, servings }: { recipe: Recipe; servings: number }) {
  const key = "cfm:v1:ingredient-checks:" + recipe.slug + ":" + servings;
  const value = useSyncExternalStore(
    (fn) => subscribeLocal(key, fn),
    () => JSON.stringify(readStringList(key)),
    () => "[]",
  );
  const checked = new Set<string>(JSON.parse(value));
  const ingredients = recipe.ingredients.map((item) => ({ ...item, ...scaledIngredient(recipe, item, servings) }));
  const count = ingredients.filter((i) => checked.has(i.name)).length;
  const [copyText, setCopyText] = useState("");
  function update(next: string[]) {
    if (!writeStringList(key, next)) announce("本机存储不可用，勾选仅在当前页面保留");
    setCopyText("");
  }
  async function copy() {
    const list = ingredients.filter((i) => !checked.has(i.name)).map((i) => i.name + " " + i.listLabel);
    const text = [recipe.title + " · " + servings + " 人份 · 还需准备", ...list].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      announce("已复制 " + list.length + " 项待备食材");
    } catch {
      setCopyText(text);
    }
  }
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xl font-black">
          <ClipboardList className="size-5 text-primary" />
          食材清单
        </h2>
        <span className="text-sm font-semibold text-accent-foreground" role="status">
          {count === ingredients.length ? "备齐了" : "已备 " + count + " / " + ingredients.length}
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-[#63844d] transition-all"
          style={{ width: (count / ingredients.length) * 100 + "%" }}
        />
      </div>
      {(["主料", "辅料", "调料"] as const).map((group) => {
        const rows = ingredients.filter((i) => i.group === group);
        if (!rows.length) return null;
        return (
          <fieldset key={group} className="mt-5 min-w-0">
            <legend className="mb-1 text-xs font-bold tracking-widest text-muted-foreground">{group}</legend>
            {rows.map((i) => {
              const active = checked.has(i.name);
              return (
                <label
                  key={i.name}
                  className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-border/60 py-2 last:border-0"
                >
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-[#53774d]"
                    checked={active}
                    onChange={() => update(active ? [...checked].filter((n) => n !== i.name) : [...checked, i.name])}
                  />
                  <span className="flex-1">
                    <strong className={active ? "text-muted-foreground line-through" : ""}>{i.name}</strong>
                    {i.note && <span className="block text-xs leading-5 text-muted-foreground">{i.note}</span>}
                  </span>
                  <span className="text-sm font-bold tabular-nums">{i.label}</span>
                </label>
              );
            })}
          </fieldset>
        );
      })}
      <div className="mt-3 flex items-center gap-3 border-t pt-4">
        {count < ingredients.length && (
          <button type="button" className="secondary-action flex-1 px-3" onClick={copy}>
            <Copy />
            复制待备清单
          </button>
        )}
        {count > 0 && (
          <button type="button" className="text-link" onClick={() => update([])}>
            清空勾选
          </button>
        )}
      </div>
      {copyText && (
        <label className="mt-3 block text-sm">
          长按复制清单
          <textarea
            readOnly
            className="mt-2 w-full rounded-xl border p-3"
            onFocus={(e) => e.target.select()}
            value={copyText}
          />
        </label>
      )}
    </>
  );
}

function Notes({ recipe }: { recipe: Recipe }) {
  return (
    <section className="mt-8 space-y-4 border-t pt-6">
      <h2 className="flex items-center gap-2 text-xl font-black">
        <ShieldCheck className="size-5 text-accent-foreground" />
        下厨提醒
      </h2>
      <p className="text-sm leading-7">{recipe.safetyNote}</p>
      {recipe.failurePoints.map((text) => (
        <p key={text} className="text-sm leading-6 text-muted-foreground">
          {text}
        </p>
      ))}
      <details>
        <summary className="flex min-h-11 items-center gap-2 text-sm font-bold">
          更多提示与参考资料 <ChevronDown className="size-4" />
        </summary>
        <ul className="space-y-2 text-sm leading-6 text-muted-foreground">
          {recipe.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
          <li>
            {recipe.editorialStatus === "reviewed"
              ? "逐项复核记录：" + recipe.reviewedAt
              : "已检查食材与步骤结构，尚未完成实做复核。"}
          </li>
          {recipe.bilibiliVideoUrl && (
            <li>
              {recipe.videoTitle} · {recipe.videoCreator} ·{" "}
              {recipe.videoVerifiedAt
                ? "播放核验：" + recipe.videoVerifiedAt
                : "标题核对：" + recipe.videoMetadataCheckedAt + "，未完成播放核验"}
            </li>
          )}
          {recipe.sources.map((source) => (
            <li key={source.url + source.name}>
              <a
                className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary hover:underline"
                rel="noreferrer"
                target="_blank"
                href={source.url}
              >
                {source.name}
                <ExternalLink className="size-3.5" />
              </a>
              {source.verifiedAt && <span className="ml-2 text-xs">资料日期 {source.verifiedAt}</span>}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function RecipeDetailClient({ recipe }: { recipe: Recipe }) {
  const params = useSearchParams();
  const servings = validServings(params.get("servings"), recipe.servings);
  const back = recipeOrigin(params.get("from"));
  const cookUrl = "/cook/" + recipe.slug + "?servings=" + servings + "&from=" + encodeURIComponent(back.href);
  const [shared, setShared] = useState("");
  const selector = (
    <ServingsControl
      servings={servings}
      onChange={(next) => {
        const url = new URL(window.location.href);
        url.searchParams.set("servings", String(next));
        window.history.replaceState(null, "", url);
        setShared("");
      }}
    />
  );

  useEffect(() => {
    const recent = readStringList(RECENTS_KEY).filter((slug) => slug !== recipe.slug);
    writeStringList(RECENTS_KEY, [recipe.slug, ...recent].slice(0, 8));
  }, [recipe.slug]);

  async function share() {
    const url = window.location.origin + "/recipes/" + recipe.slug + "?servings=" + servings;
    if (navigator.share) {
      try {
        await navigator.share({ title: recipe.title, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      announce("已复制 " + servings + " 人份菜谱链接");
    } catch {
      setShared(url);
    }
  }

  return (
    <>
      <div className="flex items-center justify-between gap-2 pt-3 md:pt-6">
        <Link href={back.href} className="text-link">
          <ArrowLeft />
          {back.label}
        </Link>
        <div className="flex gap-1.5">
          <LikeButton slug={recipe.slug} initialCount={recipe.likes} />
          <FavoriteButton slug={recipe.slug} name={recipe.title} />
          <button
            className="grid size-11 place-items-center rounded-full border bg-white text-muted-foreground hover:text-primary"
            type="button"
            onClick={share}
            aria-label="分享菜谱"
          >
            <Share2 className="size-5" />
          </button>
        </div>
      </div>
      {shared && (
        <input
          aria-label="复制菜谱地址"
          className="mt-2 w-full rounded-xl border bg-white p-2"
          readOnly
          onFocus={(e) => e.target.select()}
          value={shared}
        />
      )}
      <div className="mt-4 border-b pb-5 md:mt-6 md:pb-7">
        <p className="text-sm font-bold text-primary">
          {[...new Set([recipe.category, recipe.cookingMethod])].join(" · ")} ·{" "}
          {recipe.featureTags.slice(0, 2).join(" · ")}
        </p>
        <h1 className="page-title mt-2 md:text-5xl">{recipe.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold">
          <span className="flex items-center gap-1.5">
            <Clock3 className="size-4 text-primary" />
            {totalMinutes(recipe)} 分钟
          </span>
          <span className="text-muted-foreground">
            准备 {recipe.prepMinutes} · 下厨 {recipe.cookMinutes} 分钟
          </span>
          <DifficultyStars difficulty={recipe.difficulty} showLabel />
        </div>
        {recipe.babyAge && (
          <p className="mt-3 font-bold text-accent-foreground">
            {recipe.babyAge.min}–{recipe.babyAge.max} 月龄 · {recipe.babyAge.texture}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-x-5">
          <a href="#ingredients" className="text-link">
            <ClipboardList />
            备料
          </a>
          <a href="#steps" className="text-link">
            <ListOrdered />
            做法 {recipe.steps.length} 步
          </a>
          {recipe.bilibiliVideoUrl && (
            <a href={recipe.bilibiliVideoUrl} target="_blank" rel="noreferrer" className="text-link text-primary">
              <PlayCircle />看 B 站视频
            </a>
          )}
          <a href={recipe.bilibiliSearchUrl} target="_blank" rel="noreferrer" className="text-link text-primary">
            <ExternalLink />
            {recipe.bilibiliVideoUrl ? "搜更多做法" : "B 站搜做法"}
          </a>
        </div>
        {recipe.bilibiliVideoUrl && (
          <p className="text-xs leading-5 text-muted-foreground">
            视频来自 {recipe.videoCreator}，用量可能不同，跟做以本站步骤为准。
          </p>
        )}
        {recipe.editorialStatus !== "reviewed" && (
          <p className="mt-1 text-xs leading-5 text-muted-foreground">待实做复核 · 计时供参考，请以熟度为准。</p>
        )}
      </div>
      <div className="mt-5 grid items-start gap-8 md:mt-8 md:grid-cols-[minmax(282px,35%)_1fr] md:gap-7 lg:gap-12">
        <aside id="ingredients" className="card-shadow rounded-3xl border bg-white p-4 lg:p-6">
          <div className="mb-6 hidden md:block">
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold">用餐人数{selector}</div>
            <Link className="primary-action mt-4 h-13 w-full text-base" href={cookUrl}>
              <ChefHat />
              开始做菜
            </Link>
          </div>
          {servings !== recipe.servings && (
            <p className="mb-4 rounded-2xl bg-secondary px-4 py-3 text-sm leading-6 text-secondary-foreground">
              已按 {servings} 人换算食材与步骤。
              {servings > recipe.servings ? "多份可分锅做，以熟度为准。" : "计时不按人数缩短，请检查熟度。"}
            </p>
          )}
          {recipe.allergens.length > 0 && (
            <p className="mb-4 text-sm leading-6 text-[#91432b]">
              可能含：{recipe.allergens.join("、")}。请核对调料包装。
            </p>
          )}
          <IngredientChecklist key={servings} recipe={recipe} servings={servings} />
        </aside>

        <div className="min-w-0">
          <section id="steps">
            <h2 className="section-title">怎么做</h2>
            <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
              <Utensils className="size-4" />
              {toolsFor(recipe)}
            </p>
            <ol className="mt-2 divide-y">
              {recipe.steps.map((step, index) => (
                <li key={index} className="relative py-6 sm:pl-12">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-sm font-black text-primary sm:absolute sm:top-6 sm:left-0">
                      {index + 1}
                    </span>
                    <h3 className="text-lg font-black md:text-xl">{step.title}</h3>
                    <div className="flex min-h-8 items-center gap-2 text-sm font-semibold text-muted-foreground sm:ml-auto">
                      {step.heat !== "不适用" && (
                        <span className="flex items-center gap-1 text-primary">
                          <Flame className="size-4" />
                          {step.heat}
                        </span>
                      )}
                      <Clock3 className="size-4" />
                      {step.time}
                    </div>
                  </div>
                  <StepNotes recipe={recipe} step={step} servings={servings} />
                </li>
              ))}
            </ol>
            <Link href={cookUrl} className="primary-action hidden md:inline-flex">
              <ChefHat />
              进入烹饪模式
            </Link>
          </section>
          <Notes recipe={recipe} />
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t bg-background/95 px-4 pt-2 pb-[calc(.5rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        {selector}
        <Link href={cookUrl} className="primary-action h-12 flex-1 px-1">
          <ChefHat />
          开始做菜
        </Link>
      </div>
    </>
  );
}
