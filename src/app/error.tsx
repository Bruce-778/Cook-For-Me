"use client";

import Link from "next/link";
import { ChefHat, RefreshCw } from "lucide-react";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <section role="alert" className="page-shell flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
    <ChefHat aria-hidden className="size-12 text-primary" />
    <h1 className="section-title">这页没能加载出来</h1>
    <p className="text-sm text-muted-foreground">检查网络后再试一次，或回首页挑一道菜。</p>
    <div className="mt-2 flex gap-3">
      <button type="button" className="primary-action" onClick={retry}><RefreshCw />重新加载</button>
      <Link className="secondary-action" href="/">回首页</Link>
    </div>
  </section>;
}
