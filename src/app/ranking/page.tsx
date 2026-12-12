import type { Metadata } from "next";
import { connection } from "next/server";
import { Flame } from "lucide-react";
import { RankingList } from "@/components/ranking-list";
import { RecipeCard } from "@/components/recipe-card";
import { publicRecipes, totalMinutes } from "@/lib/recipes";
import { getCounts, weeklyRanks } from "@/lib/likes";

export const metadata: Metadata = {
  title: "热门排行",
  description: "看看胡闹厨房最近 7 天大家喜欢的菜。",
};

export default async function RankingPage() {
  await connection();
  const { bySlug, available } = await getCounts();
  const ranked = weeklyRanks(publicRecipes, bySlug);
  const quick = publicRecipes.filter(r => !r.babyAge && totalMinutes(r) <= 20).slice(0, 4);
  return <div className="page-shell section-pad">
    <h1 className="page-title flex items-center gap-2"><Flame className="size-9 text-primary" />热门排行</h1>
    <p className="mt-2 text-sm leading-6 text-muted-foreground md:text-base">按最近 7 天的点赞人数排序。</p>
    {ranked.length ? <RankingList recipes={ranked} /> : <>
      <p className="mt-6 rounded-2xl bg-secondary px-5 py-4 font-bold text-secondary-foreground">
        {available ? "最近 7 天还没有点赞。" : "暂时没有可用的排行数据，请稍后再来。"}
      </p>
      {quick.length > 0 && <section className="mt-9">
        <h2 className="section-title">先看看 20 分钟快手菜</h2>
        <div className="recipe-grid mt-5">{quick.map(r => <RecipeCard recipe={r} from="/ranking" key={r.slug} />)}</div>
      </section>}
    </>}
  </div>;
}
