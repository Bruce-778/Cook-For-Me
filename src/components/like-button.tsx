"use client";

import { Heart, LoaderCircle } from "lucide-react";
import { useSyncExternalStore } from "react";
import { ensureAnonymousSession, getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/browser";
import { cn } from "@/lib/utils";
import { announce } from "./feedback";

type Like = { liked: boolean; count?: number; busy?: boolean };
const likes = new Map<string, Like>();
const listeners = new Set<() => void>();
let ready: Promise<void> | undefined;
function notify() { listeners.forEach(fn => fn()); }

// A visitor can browse the whole catalogue without creating an account.
// Existing sessions share one read, including across list/detail navigation.
async function hydrate() {
  const client = await getSupabaseBrowserClient();
  const session = (await client?.auth.getSession())?.data.session;
  if (!session) return;
  const response = await fetch("/api/recipes/my-likes", {
    headers: { authorization: "Bearer " + session.access_token }, signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error();
  const { slugs } = await response.json() as { slugs: string[] };
  for (const slug of slugs) if (!likes.has(slug)) likes.set(slug, { liked: true });
  notify();
}

function load() {
  return ready ??= hydrate().catch(() => { ready = undefined; });
}
function subscribe(fn: () => void) {
  if (!isSupabaseConfigured()) return () => {};
  listeners.add(fn);
  void load();
  return () => { listeners.delete(fn); };
}

export function LikeButton({ slug, initialCount = 0, compact = false, className }: {
  slug: string; initialCount?: number; compact?: boolean; className?: string;
}) {
  const state = useSyncExternalStore(subscribe, () => likes.get(slug), () => undefined);
  if (!isSupabaseConfigured()) return null;
  const { liked = false, count = initialCount, busy = false } = state ?? {};

  async function toggle() {
    await load();
    const previous = likes.get(slug);
    if (previous?.busy) return;
    const next = !previous?.liked;
    likes.set(slug, { liked: next, count: Math.max(0, (previous?.count ?? initialCount) + (next ? 1 : -1)), busy: true });
    notify();
    try {
      const session = await ensureAnonymousSession();
      if (!session) throw new Error();
      const response = await fetch("/api/recipes/" + slug + "/like", {
        method: next ? "POST" : "DELETE", headers: { authorization: "Bearer " + session.access_token },
        signal: AbortSignal.timeout(9000),
      });
      if (!response.ok) throw new Error();
      const data = await response.json() as { liked: boolean; totalLikes: number | null };
      likes.set(slug, { liked: data.liked, count: data.totalLikes ?? likes.get(slug)?.count });
    } catch {
      if (previous) likes.set(slug, previous);
      else likes.delete(slug);
      announce("点赞没能保存，请稍后再试");
    } finally { notify(); }
  }

  return <button type="button" onClick={toggle} disabled={busy} aria-pressed={liked}
    aria-label={liked ? "取消点赞" : "点赞这道菜"} title={liked ? "取消点赞" : "点赞"}
    className={cn("inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border bg-white px-3 font-bold text-muted-foreground transition hover:text-primary disabled:opacity-65", compact && "size-11 border-0 bg-transparent px-0 hover:bg-secondary/60", className)}>
    {busy ? <LoaderCircle className="size-5 animate-spin" /> : <Heart className={cn("size-5", liked && "fill-primary text-primary")} />}
    {!compact && <span className="tabular-nums">{count}</span>}
  </button>;
}
