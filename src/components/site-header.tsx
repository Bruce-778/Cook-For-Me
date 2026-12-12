"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, ChefHat, Search, Sparkles } from "lucide-react";
import { HeaderCategoryMenus } from "@/components/header-category-menus";

export function Brand() {
  return (
    <Link href="/" className="group inline-flex shrink-0 items-center gap-2.5" aria-label="胡闹厨房 Cook for Me 首页">
      <span className="grid size-10 -rotate-6 place-items-center rounded-[15px] bg-[#ea5424] text-white shadow-[0_4px_12px_#ea542425] transition-transform group-hover:rotate-0">
        <ChefHat className="size-[26px]" strokeWidth={2.3} />
      </span>
      <span className="flex flex-col gap-0.5 leading-none md:max-lg:hidden">
        <span className="text-[21px] font-black tracking-[.02em]">胡闹厨房</span>
        <span className="text-[10px] font-extrabold tracking-[.08em] text-primary">COOK FOR ME</span>
      </span>
    </Link>
  );
}

const destinations = [
  ["/assistant", "问小厨"],
  ["/blindbox", "食物盲盒"],
  ["/ranking", "热门排行"],
];

export function SiteHeader() {
  const path = usePathname();
  if (path.startsWith("/cook/")) return null;
  const current = (href: string) => (path === href ? "page" : undefined);
  const navClass =
    "min-h-11 items-center gap-1.5 rounded-full px-1.5 lg:px-2.5 transition-colors hover:bg-secondary aria-[current]:bg-secondary aria-[current]:text-primary xl:px-4";
  return (
    <header className="relative z-40 border-b border-border/65 bg-background/95 backdrop-blur-lg md:sticky md:top-0">
      <div className="page-shell flex h-[64px] items-center justify-between gap-2 md:h-[76px]">
        <Brand />
        <nav
          aria-label="主导航"
          className="hidden items-center gap-0 whitespace-nowrap text-sm font-semibold md:flex xl:gap-1 xl:text-[15px]"
        >
          <Link href="/" aria-current={current("/")} className={navClass + " inline-flex"}>
            首页
          </Link>
          <Link href="/discover" aria-current={current("/discover")} className={navClass + " hidden lg:inline-flex"}>
            发现菜谱
          </Link>
          <HeaderCategoryMenus />
          {destinations.map(([href, label]) => (
            <Link key={href} href={href} aria-current={current(href)} className={navClass + " inline-flex"}>
              {href === "/assistant" && <Sparkles className="size-4 text-primary" />}
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-0.5">
          <Link
            href="/discover"
            className="grid size-11 place-items-center rounded-full transition hover:bg-secondary"
            aria-label="搜索菜谱"
          >
            <Search className="size-5" />
          </Link>
          <Link
            href="/favorites"
            aria-current={current("/favorites")}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold transition hover:bg-secondary aria-[current]:text-primary"
            aria-label="我的收藏"
          >
            <Bookmark className="size-5" />
            <span className="hidden xl:inline">收藏</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
