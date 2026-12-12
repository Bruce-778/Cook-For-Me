"use client";

import { Bookmark } from "lucide-react";
import { useSyncExternalStore } from "react";
import { FAVORITES_KEY, readStringList, subscribeLocal, writeStringList } from "@/lib/local-store";
import { cn } from "@/lib/utils";
import { announce } from "./feedback";

const subscribe = (onChange: () => void) => subscribeLocal(FAVORITES_KEY, onChange);

export function FavoriteButton({ slug, name = "菜谱", className }: { slug: string; name?: string; className?: string }) {
  const active = useSyncExternalStore(subscribe, () => readStringList(FAVORITES_KEY).includes(slug), () => false);
  function toggle() {
    const list = readStringList(FAVORITES_KEY);
    const next = active ? list.filter(item => item !== slug) : [slug, ...list];
    const saved = writeStringList(FAVORITES_KEY, next);
    announce(saved ? (active ? "已取消收藏" : "已存入我的收藏") : "本机存储不可用，刷新后将丢失本次更改");
  }
  return <button type="button" onClick={toggle} aria-pressed={active}
    aria-label={(active ? "取消收藏" : "收藏") + name} title={active ? "取消收藏" : "收藏到本机"}
    className={cn("grid size-11 place-items-center rounded-full border bg-white text-muted-foreground transition hover:text-primary active:scale-95", className)}>
    <Bookmark className={cn("size-5", active && "fill-primary text-primary")} />
  </button>;
}
