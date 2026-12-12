import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChefHat, ChevronRight, Dices, Search, Sparkles, Timer } from "lucide-react";
import { KitchenPicker } from "@/components/kitchen-picker";
import { ContinueCooking } from "@/components/continue-cooking";
import { publicRecipes } from "@/lib/recipes";
import { cuisineCategories, discoverUrl, recipePreview } from "@/lib/recipe-search";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    title: "胡闹厨房 Cook for Me｜今天吃什么？",
    description: "从家里现有的食材开始，搭菜单，跟着步骤下厨。",
    images: [{ url: "/images/editorial/regional-table-spread.png", width: 1672, height: 941 }],
    type: "website",
  },
};

export default function Home() {
  const recipes = publicRecipes.map(recipePreview);
  const flavors = cuisineCategories.filter((tag) => recipes.some((r) => r.tags.includes(tag)));
  return (
    <div className="page-shell pb-12 md:pb-16">
      <section className="home-hero" aria-labelledby="home-heading">
        <div className="hero-photo">
          <Image
            src="/images/hero/steak-grilled.jpg"
            alt=""
            fill
            preload
            sizes="(max-width: 767px) 100vw, (max-width: 1250px) 52vw, 620px"
            className="object-cover object-[50%_48%]"
          />
        </div>
        <div className="hero-content">
          <p className="hidden items-center gap-2 text-sm font-bold text-[#a7451d] md:flex">
            <ChefHat className="size-5" />
            好好吃饭，慢慢学做菜
          </p>
          <h1 id="home-heading" className="hero-heading">
            今天<span>吃什么</span>？
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#735748] lg:text-lg">
            说说冰箱里有什么，看看能做哪几道。
          </p>
          <form action="/discover" role="search" className="hero-search">
            <Search className="ml-2 size-5 shrink-0 text-muted-foreground md:ml-3" />
            <input
              name="q"
              aria-label="搜索菜名或食材"
              placeholder="番茄、鸡蛋，或一道菜名"
              enterKeyHint="search"
              maxLength={120}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#88776b]"
            />
            <button
              type="submit"
              className="shrink-0 self-stretch rounded-[14px] bg-primary px-4 text-sm font-bold text-white transition hover:bg-[#a93714] lg:px-6 lg:text-base"
            >
              找菜谱
            </button>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 text-sm font-bold">
            <Link
              href="/assistant"
              className="inline-flex min-h-11 items-center gap-1.5 text-primary hover:underline"
            >
              <Sparkles className="size-4" />
              问小厨
            </Link>
            <Link
              href={discoverUrl({ maxTime: 20, sort: "time" })}
              className="inline-flex min-h-11 items-center gap-1.5 hover:text-primary"
            >
              <Timer className="size-4" />
              20 分钟快手菜
            </Link>
          </div>
        </div>
        <Link href="/blindbox" className="blindbox-cta group">
          <span className="grid size-10 place-items-center rounded-full bg-[#fee6ce] text-primary md:size-12">
            <Dices className="size-6 transition-transform group-hover:-rotate-12" />
          </span>
          <span>
            <span className="block text-[15px] font-black md:text-base">开个食物盲盒</span>
            <span className="mt-0.5 hidden text-xs text-muted-foreground md:block">按人数和忌口，配一桌菜</span>
          </span>
          <ArrowRight className="ml-1 size-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </section>
      <ContinueCooking recipes={recipes} />
      <KitchenPicker recipes={recipes} />
      {flavors.length > 0 && (
        <section className="relative mt-10 overflow-hidden rounded-[26px] bg-[#fff0db] md:mt-14">
          <Image
            src="/images/editorial/regional-table-spread.png"
            alt=""
            fill
            sizes="(max-width: 1240px) 100vw, 1176px"
            className="object-cover object-[75%_52%]"
          />
          <div className="relative bg-linear-to-r from-[#fff3e3] via-[#fff3e3]/85 to-[#fff3e3]/30 px-5 py-7 sm:px-8 md:via-[#fff3e3]/65 md:to-transparent md:px-11 md:py-10">
            <h2 className="section-title">换个地方，尝尝家常味</h2>
            <div className="mt-5 flex max-w-[28rem] flex-wrap gap-2">
              {flavors.map((tag) => (
                <Link
                  key={tag}
                  className="filter-chip border-white/60 bg-white/95 hover:text-primary"
                  href={discoverUrl({ tags: [tag] })}
                >
                  {tag}
                  <ChevronRight className="size-3.5" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
      <footer className="mt-8 flex flex-wrap items-center justify-between gap-x-6 border-t pt-5 text-sm font-semibold text-muted-foreground">
        <span>胡闹厨房 · Cook for Me</span>
        <div className="flex items-center gap-5">
          <Link href="/ranking" className="text-link">
            菜谱榜单
          </Link>
          <Link href="/favorites" className="text-link">
            我的收藏
          </Link>
          <Link href="/discover" className="text-link">
            全部菜谱 <ChevronRight />
          </Link>
        </div>
      </footer>
    </div>
  );
}
