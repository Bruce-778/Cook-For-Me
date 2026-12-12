import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { connection } from "next/server";
import { RecipeDetailClient } from "@/components/recipe-detail-client";
import { RecipeCard } from "@/components/recipe-card";
import { getRecipe, publicRecipes, totalMinutes } from "@/lib/recipes";
import { getLikeCountMap } from "@/lib/likes";


type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return publicRecipes.map((recipe) => ({ slug: recipe.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const recipe = getRecipe(slug);
  if (!recipe) return { title: "菜谱没有找到" };
  return {
    title: `${recipe.title}做法`,
    description: `${recipe.summary} ${recipe.servings}人份，准备${recipe.prepMinutes}分钟，烹饪${recipe.cookMinutes}分钟。`,
    alternates: { canonical: `/recipes/${recipe.slug}` },
    openGraph: { title: `${recipe.title}做法｜Cook for Me`, description: recipe.summary, type: "article" },
    robots: recipe.editorialStatus==="reviewed"?undefined:{index:false,follow:true},
  };
}

export default async function RecipePage({ params }: PageProps) {
  await connection();
  const { slug } = await params;
  const baseRecipe = getRecipe(slug);
  if (!baseRecipe) notFound();
  const count = (await getLikeCountMap()).get(slug);
  const recipe = count ? { ...baseRecipe, likes: count.totalLikes, weeklyLikes: count.weeklyLikes } : baseRecipe;

  const similar = publicRecipes
    .filter(item => item.slug !== recipe.slug && (recipe.babyAge
      ? item.babyAge && item.babyAge.min <= recipe.babyAge.min && item.babyAge.max >= recipe.babyAge.min
      : !item.babyAge))
    .sort((a, b) => {
      const scoreA = Number(a.category === recipe.category) * 3 + a.tags.filter((tag) => recipe.tags.includes(tag)).length;
      const scoreB = Number(b.category === recipe.category) * 3 + b.tags.filter((tag) => recipe.tags.includes(tag)).length;
      return scoreB - scoreA || b.weeklyLikes - a.weeklyLikes;
    })
    .slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: recipe.title,
    description: recipe.summary,
    recipeYield: `${recipe.servings}人份`,
    prepTime: `PT${recipe.prepMinutes}M`,
    cookTime: `PT${recipe.cookMinutes}M`,
    totalTime: `PT${totalMinutes(recipe)}M`,
    recipeIngredient: recipe.ingredients.map((item) => `${item.amount}${item.unit} ${item.name}`),
    recipeInstructions: recipe.steps.map((step) => ({ "@type": "HowToStep", name: step.title, text: step.text })),
  };

  return (
    <div className="page-shell pb-16 md:pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <RecipeDetailClient recipe={recipe} />
      {similar.length > 0 && <section className="mt-10 border-t pt-7 md:mt-14">
        <div className="flex items-center justify-between gap-2">
          <h2 className="section-title">再看看这几道</h2>
          <Link href="/discover" className="text-link">查看全部 <ChevronRight /></Link>
        </div>
        <div className="recipe-grid mt-4 lg:grid-cols-3">{similar.map(item => <RecipeCard key={item.slug} recipe={item} />)}</div>
      </section>}
    </div>
  );
}
