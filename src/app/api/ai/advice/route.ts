import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { aiAdviceSchema, aiChatRequestSchema, type AiAdvice } from "@/lib/ai/types";
import { buildRecipeContext, COOK_ASSISTANT_SYSTEM_PROMPT } from "@/lib/ai/prompt";
import { assessHealthRisk, emergencyAdvice } from "@/lib/ai/safeguards";
import { mainPortions, selectRecipes } from "@/lib/ai/select";
import { deepSeekConfig } from "@/lib/ai/provider";
import { readJson } from "@/lib/read-json";
import { publicRecipes } from "@/lib/recipes";

export const runtime = "nodejs";

type RateEntry = { count: number; resetAt: number };
const globalForAi = globalThis as typeof globalThis & { cookAiRateLimits?: Map<string, RateEntry> };
const rateLimits = globalForAi.cookAiRateLimits ?? new Map<string, RateEntry>();
globalForAi.cookAiRateLimits = rateLimits;

const MAX_RATE_ENTRIES = 10_000;
const RATE_WINDOW_MS = 60_000;

function jsonResponse(body: unknown, init?: ResponseInit) {
  const response = NextResponse.json(body, init);
  // Dietary questions may contain health information. Never let an intermediary
  // cache either the request result or a rate-limit/error response.
  response.headers.set("Cache-Control", "no-store");
  return response;
}

function requestIdentity(request: NextRequest) {
  const raw =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  return createHash("sha256").update(raw).digest("hex").slice(0, 24);
}

function withinRateLimit(id: string) {
  const now = Date.now();
  // This limiter is intentionally process-local, but it must not retain one
  // entry forever for every spoofed address. Prune expired entries periodically
  // and cap the map as a last-resort memory guard.
  if (rateLimits.size >= MAX_RATE_ENTRIES) {
    for (const [key, value] of rateLimits) {
      if (value.resetAt <= now) rateLimits.delete(key);
    }
    if (rateLimits.size >= MAX_RATE_ENTRIES) {
      const oldestKey = rateLimits.keys().next().value;
      if (oldestKey) rateLimits.delete(oldestKey);
    }
  }
  const entry = rateLimits.get(id);
  if (!entry || entry.resetAt <= now) {
    rateLimits.set(id, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= 8) return false;
  entry.count += 1;
  return true;
}

function textValue(value: unknown, fallback: string, maxLength: number) {
  if (typeof value !== "string" || !value.trim()) return fallback;
  const prose = value.trim().normalize("NFKC");
  // Discard conflicting quantities or instructions, including Chinese numerals.
  if (
    /(?:[\d零一二三四五六七八九十半两几]+)\s*(?:[至到~\-—]\s*[\d一二三四五六七八九十半两]+)?\s*(?:个(?!人)|毫升|毫克|千克|克|斤|两|升|匙|勺|茶匙|汤匙|杯|碗|只|枚|颗|片|把|根|块|分钟|小时|秒|度|°|g\b|kg\b|m[lL]\b)|(?:多放|少放|减半|大火|中火|小火|下锅|加入|加热至|https?:\/\/)/i.test(
      prose,
    )
  )
    return fallback;
  return value.trim().slice(0, maxLength);
}

function normalizeModelAdvice(value: unknown): AiAdvice {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const allowedIntents: AiAdvice["intent"][] = [
    "日常选择",
    "现有食材",
    "减脂管理",
    "身体不适",
    "忌口过敏",
    "快速做饭",
    "家庭场景",
  ];
  const intent = allowedIntents.includes(raw.intent as AiAdvice["intent"])
    ? (raw.intent as AiAdvice["intent"])
    : "日常选择";
  const allowedUrgencies: AiAdvice["urgency"][] = ["normal", "medical-caution", "emergency"];
  const urgency = allowedUrgencies.includes(raw.urgency as AiAdvice["urgency"])
    ? (raw.urgency as AiAdvice["urgency"])
    : "normal";
  const recommendations = Array.isArray(raw.recommendations)
    ? raw.recommendations.slice(0, 5).flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const entry = item as Record<string, unknown>;
        if (typeof entry.slug !== "string" || !entry.slug.trim()) return [];
        return [
          {
            slug: entry.slug.trim(),
            reason: textValue(entry.reason, "用量按下方人数换算，点开查看完整做法。", 120),
            adjustment: "",
          },
        ];
      })
    : [];
  return aiAdviceSchema.parse({
    intent,
    title: textValue(raw.title, "给你几道今天能做的菜", 40),
    summary: textValue(raw.summary, "我按你给出的条件，从站内菜谱里缩小了选择。", 260),
    recommendations,
    tips: [],
    caution: textValue(raw.caution, "", 220),
    followUpQuestion: textValue(raw.followUpQuestion, "", 100),
    urgency,
  });
}

export async function POST(request: NextRequest) {
  const id = requestIdentity(request);
  if (!withinRateLimit(id)) {
    return jsonResponse(
      { error: "问得有点快啦，请一分钟后再试。" },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  const body = await readJson(request, 12_000);
  if (!body.ok) {
    return jsonResponse(
      { error: body.status === 413 ? "消息太长了，请精简后再试。" : "请求格式不正确。" },
      { status: body.status },
    );
  }
  const parsed = aiChatRequestSchema.safeParse(body.value);
  if (!parsed.success)
    return jsonResponse({ error: parsed.error.issues[0]?.message || "请检查输入内容。" }, { status: 400 });

  if (assessHealthRisk(parsed.data.message).emergency) return jsonResponse(emergencyAdvice());
  const { candidates, fallback, risk, partial } = selectRecipes(parsed.data, publicRecipes);
  if (risk.emergency) return jsonResponse(emergencyAdvice());
  // Keep recognised health, medication and allergy conversations local to the
  // service. The model is a menu picker, not a medical decision maker.
  if (!candidates.length || partial || risk.medical || risk.extremeWeight) return jsonResponse(fallback);

  // Troubleshoot upstream failures without recording questions, model text, URLs or keys.
  const unavailable = (reason: string) => {
    if (!request.signal.aborted) console.error("AI fallback: " + reason);
    return jsonResponse({ ...fallback, modelUnavailable: true });
  };
  const { apiKey, endpoint, model } = deepSeekConfig();
  if (!apiKey) return unavailable("missing_key");
  if (!endpoint) return unavailable("invalid_url");

  const messages = [
    { role: "system", content: COOK_ASSISTANT_SYSTEM_PROMPT },
    { role: "system", content: `站内菜谱目录（JSON）：${buildRecipeContext(candidates)}` },
    ...parsed.data.history,
    {
      role: "user",
      content: `${parsed.data.message}\n\n本地风险标记：medical=${risk.medical}; extreme_weight=${risk.extremeWeight}。请输出合法 JSON object。`,
    },
  ];

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        thinking: { type: "disabled" },
        response_format: { type: "json_object" },
        max_tokens: 1200,
        temperature: 0.25,
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(15_000)]),
      cache: "no-store",
      redirect: "error",
    });

    if (!response.ok) return unavailable("upstream_" + response.status);
    const resultBody = await readJson(response, 100_000);
    if (!resultBody.ok) return unavailable(resultBody.status === 413 ? "oversize" : "malformed");
    const data = resultBody.value as { choices?: Array<{ message?: { content?: string | null } }> };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) return unavailable("empty_content");

    const advice = normalizeModelAdvice(JSON.parse(content));
    if (advice.urgency === "emergency") return jsonResponse(emergencyAdvice());
    const allowed = new Map(candidates.map((r) => [r.slug, r]));
    // If prose may refer to a rejected dish, discard it as well as the link.
    if (!advice.recommendations.length) return unavailable("no_selection");
    if (advice.recommendations.some((r) => !allowed.has(r.slug))) return unavailable("unlisted_dish");
    const recommendations = [...new Map(advice.recommendations.map((item) => [item.slug, item])).values()]
      .slice(0, 3)
      .map((item) => ({ ...item, portions: mainPortions(allowed.get(item.slug)!, fallback.servings) }));
    const result: AiAdvice = {
      ...advice,
      recommendations,
      servings: fallback.servings,
      source: "model",
      excludedSlugs: fallback.excludedSlugs,
      urgency: risk.medical ? "medical-caution" : advice.urgency,
      caution: fallback.caution || advice.caution,
    };
    return jsonResponse(result);
  } catch (error) {
    if (error instanceof SyntaxError || (error instanceof Error && error.name === "ZodError"))
      return unavailable("invalid_answer");
    if (error instanceof Error && error.name === "TimeoutError") return unavailable("timeout");
    return unavailable("network");
  }
}
