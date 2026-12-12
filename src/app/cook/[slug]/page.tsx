import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { validServings } from "@/lib/step-ingredients";
import { CookingMode } from "@/components/cooking-mode";
import { getRecipe, publicRecipes } from "@/lib/recipes";

export function generateStaticParams() {
  return publicRecipes.map((recipe) => ({ slug: recipe.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const recipe = getRecipe(slug);
  return recipe ? { robots: { index: false, follow: true }, title: `正在做：${recipe.title}`, description: `跟随 Cook for Me 一步一步完成${recipe.title}。` } : {};
}

export default async function CookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ servings?: string; from?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const recipe = getRecipe(slug);
  if (!recipe) notFound();
  const servings = validServings(query.servings, recipe.servings);
  return <CookingMode key={recipe.slug + ":" + servings} recipe={recipe} servings={servings} from={query.from} />;
}
