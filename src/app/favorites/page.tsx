import type { Metadata } from "next";
import { Bookmark } from "lucide-react";
import { FavoritesClient } from "@/components/favorites-client";
import { recipePreview } from "@/lib/recipe-search";
import { publicRecipes } from "@/lib/recipes";

export const metadata: Metadata = {
  title: "我的收藏",
  robots: { index: false, follow: false },
  description: "保存在这台设备上的 Cook for Me 菜谱收藏。",
};

export default function FavoritesPage() {
  return (
    <div className="page-shell section-pad">
      <header className="max-w-2xl">
        <h1 className="page-title flex items-center gap-3"><Bookmark className="size-8 text-primary" />我的收藏</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground md:text-base">收藏保存在本机，无需登录。</p>
      </header>
      <FavoritesClient recipes={publicRecipes.map(recipePreview)} />
    </div>
  );
}
