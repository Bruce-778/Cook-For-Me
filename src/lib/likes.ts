import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { Recipe } from "./recipes";

export type LikeCounts = { totalLikes: number; weeklyLikes: number; lastLikedAt: string | null };

// A short, process-local cache of public aggregate counts only. Never cache a
// user, token, the caller's likes or request-specific authorisation.
type Snapshot = { bySlug: Map<string, LikeCounts>; available: boolean };
let latest: { snapshot: Snapshot; expires: number } | undefined;
let pending: Promise<Snapshot> | undefined;
let revision = 0;

export function invalidateCounts() {
  revision++;
  latest = undefined;
  pending = undefined;
}

async function fetchCounts(): Promise<Snapshot> {
  const bySlug = new Map<string, LikeCounts>();
  const empty = { bySlug, available: false };
  try {
    const admin = getSupabaseAdmin();
    if (!admin) return empty;
    const signal = AbortSignal.timeout(2500);
    const [counts, rows] = await Promise.all([
      admin.rpc("recipe_like_counts").abortSignal(signal),
      admin.from("recipes").select("id,slug").eq("status","published").abortSignal(signal),
    ]);
    if (counts.error || rows.error) return empty;
    const byId = new Map(counts.data.map(row => [row.recipe_id, {
      totalLikes: Number(row.total_likes), weeklyLikes: Number(row.weekly_likes), lastLikedAt: row.last_liked_at,
    }]));
    for (const r of rows.data) bySlug.set(r.slug, byId.get(r.id) ?? { totalLikes: 0, weeklyLikes: 0, lastLikedAt: null });
    return { bySlug, available: bySlug.size > 0 };
  } catch { return empty; }
}

export async function getCounts() {
  if (latest && latest.expires > Date.now()) return latest.snapshot;
  if (!pending) {
    const current = revision;
    pending = fetchCounts().then(snapshot => {
      if (current === revision) {
        latest = { snapshot, expires: Date.now() + (snapshot.available ? 15_000 : 5_000) };
        pending = undefined;
      }
      return snapshot;
    });
  }
  return pending;
}

export async function getLikeCountMap() { return (await getCounts()).bySlug; }

export function weeklyRanks(recipes: Recipe[], counts: Map<string, LikeCounts>) {
  return recipes.flatMap(recipe => {
    const row = counts.get(recipe.slug);
    return row?.weeklyLikes ? [{ ...recipe, likes: row.totalLikes, weeklyLikes: row.weeklyLikes }] : [];
  }).sort((a, b) => b.weeklyLikes - a.weeklyLikes || b.likes - a.likes || a.title.localeCompare(b.title, "zh-CN"));
}
