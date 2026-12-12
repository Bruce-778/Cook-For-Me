import Link from "next/link";
import { ChefHat, Search } from "lucide-react";

export default function RecipeNotFound() {
  return <section className="page-shell flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
    <ChefHat aria-hidden className="size-12 text-primary" />
    <h1 className="section-title">这道菜暂时不在菜单里</h1>
    <p className="text-sm text-muted-foreground">试试用它的主料找一道相似的菜。</p>
    <Link href="/discover" className="primary-action mt-2"><Search />找其他菜谱</Link>
  </section>;
}
