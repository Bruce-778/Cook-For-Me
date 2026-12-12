import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChefHat, Heart, ShoppingBasket, Timer } from "lucide-react";
import { RankingList } from "@/components/ranking-list";
import { publicRecipes } from "@/lib/recipes";
import { getLikeCountMap, weeklyRanks } from "@/lib/likes";
import { charts, recipeChart } from "@/lib/recipe-charts";

export const metadata: Metadata = {
  title: "菜谱榜单",
  description: "时间紧、刚学做饭，或只想少买几样？按用时、易做程度和用料挑选家常菜。",
  alternates: { canonical: "/ranking" },
};

const icons = { time: Timer, easy: ChefHat, few: ShoppingBasket, popular: Heart };

export default async function RankingPage({ searchParams }: { searchParams: Promise<{ by?: string | string[] }> }) {
  const [{ by }, counts] = await Promise.all([searchParams, getLikeCountMap()]);
  const { active, tabs, list } = recipeChart(publicRecipes, weeklyRanks(publicRecipes, counts), by);
  return (
    <div className="page-shell section-pad">
      <div className="mx-auto max-w-3xl">
        <header className="flex items-center justify-between gap-2">
          <h1 className="page-title">菜谱榜单</h1>
          <Link href="/discover" className="text-link">
            全部菜谱 <ArrowRight />
          </Link>
        </header>
        <nav aria-label="切换菜谱榜单" className="mt-5 flex gap-1 rounded-[20px] border bg-[#f6ebdd] p-1 md:mt-7">
          {tabs.map((key) => {
            const Icon = icons[key];
            return (
              <Link
                key={key}
                href={"/ranking?by=" + key}
                aria-current={active === key ? "page" : undefined}
                className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-2xl text-sm font-bold transition-colors hover:bg-white/65 aria-[current]:bg-white aria-[current]:text-primary aria-[current]:shadow-sm sm:gap-2 sm:text-base"
              >
                <Icon className="size-4 max-[375px]:hidden sm:size-5" aria-hidden />
                {charts[key].label}
              </Link>
            );
          })}
        </nav>
        <p className="my-4 text-sm leading-6 text-muted-foreground">{charts[active].note}</p>
        {list.length ? <RankingList recipes={list} chart={active} /> : <p>还没有可上榜的菜谱。</p>}
        <div className="mt-6 text-center">
          <Link href={"/discover?sort=" + active} className="secondary-action">
            继续筛选菜谱 <ArrowRight />
          </Link>
        </div>
      </div>
    </div>
  );
}
