import type { MetadataRoute } from "next";
import { publicRecipes } from "@/lib/recipes";

import { siteOrigin } from "@/lib/site-origin";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  const pages: MetadataRoute.Sitemap = [
    { url: new URL("/", origin).toString(), changeFrequency: "weekly", priority: 1 },
    { url: new URL("/discover", origin).toString(), changeFrequency: "daily", priority: 0.9 },
    { url: new URL("/blindbox", origin).toString(), changeFrequency: "weekly", priority: 0.8 },
    { url: new URL("/assistant", origin).toString(), changeFrequency: "weekly", priority: 0.8 },
    { url: new URL("/ranking", origin).toString(), changeFrequency: "daily", priority: 0.7 },
  ];

  const reviewedRecipes = publicRecipes.filter((recipe) => recipe.editorialStatus === "reviewed");
  for (const recipe of reviewedRecipes) {
    pages.push({
      url: new URL(`/recipes/${recipe.slug}`, origin).toString(),
      changeFrequency: "monthly",
      priority: 0.8,
    });
  }

  return pages;
}
