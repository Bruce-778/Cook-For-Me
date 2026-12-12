import { NextResponse } from "next/server";
import { getAuthenticatedUser, getSupabaseAdmin } from "@/lib/supabase/admin";
import { publicRecipes } from "@/lib/recipes";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request.headers.get("authorization"));
  if (!user) return NextResponse.json({ code: "AUTH_REQUIRED" }, { status: 401, headers });
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ code: "UNAVAILABLE" }, { status: 503, headers });
  const { data: likes, error } = await admin.from("recipe_likes").select("recipe_id").eq("user_id", user.id);
  if (error) return NextResponse.json({ code: "UNAVAILABLE" }, { status: 503, headers });
  if (!likes.length) return NextResponse.json({ slugs: [] }, { headers });
  const published = await admin.from("recipes").select("slug").eq("status", "published")
    .in("id", likes.map(item => item.recipe_id));
  if (published.error) return NextResponse.json({ code: "UNAVAILABLE" }, { status: 503, headers });
  const allowed = new Set(publicRecipes.map(r => r.slug));
  return NextResponse.json({ slugs: published.data.map(r => r.slug).filter(slug => allowed.has(slug)) }, { headers });
}
