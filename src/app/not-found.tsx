import Link from "next/link";
import { ChefHat, Search } from "lucide-react";

export default function NotFound() {
  return <section className="page-shell flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
    <ChefHat aria-hidden className="size-12 text-primary" />
    <h1 className="section-title">没找到这个页面</h1>
    <p className="text-sm text-muted-foreground">链接可能已经变了，试试搜一下菜名。</p>
    <div className="mt-2 flex flex-wrap justify-center gap-3">
      <Link href="/discover" className="primary-action"><Search />找菜谱</Link>
      <Link href="/" className="secondary-action">回首页</Link>
    </div>
  </section>;
}
