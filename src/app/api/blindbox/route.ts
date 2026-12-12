import { NextResponse } from "next/server";
import { z } from "zod";
import { DIETARY_OPTIONS, generateMenu } from "@/lib/blindbox";
import { readJson } from "@/lib/read-json";
import { recipePreview } from "@/lib/recipe-search";

const slugs = z.array(z.string().regex(/^[a-z0-9-]{1,90}$/)).max(5);
const schema = z.object({
  servings: z.number().int().min(1).max(8),
  maxMinutes: z.union([z.literal(0), z.literal(30), z.literal(60)]),
  exclusions: z.array(z.enum(DIETARY_OPTIONS)).max(DIETARY_OPTIONS.length).default([]),
  babyAge: z.number().int().min(6).max(24).optional(),
  avoidSlugs: slugs.optional(), currentSlugs: slugs.optional(),
  replaceIndex: z.number().int().min(0).max(4).optional(),
  restore: z.boolean().optional(), compact: z.boolean().optional(),
});

function failure(code: string, message: string, status = 400) {
  return NextResponse.json({ code, message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const body = await readJson(request, 16_000);
  if (!body.ok) return body.status === 413
    ? failure("PAYLOAD_TOO_LARGE", "请求内容过大，请重新选择条件。", 413)
    : failure("INVALID_INPUT", "无法读取条件，请重新选择。");
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return failure("INVALID_INPUT", "请检查人数、时间和忌口。");
  try {
    const result = generateMenu(parsed.data);
    return NextResponse.json(parsed.data.compact ? { ...result, recipes: result.recipes.map(recipePreview) } : result,
      { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return failure("NO_VALID_MENU", error instanceof Error ? error.message : "无法生成菜单。");
  }
}
