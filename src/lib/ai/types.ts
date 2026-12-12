import { z } from "zod";

const excludedSlugs = z
  .array(z.string().regex(/^[a-z0-9-]{1,90}$/))
  .max(256)
  .optional();

export const aiChatRequestSchema = z.object({
  message: z.string().trim().min(2, "请再多告诉我一点").max(800, "一次最多输入 800 个字"),
  // Local identifiers only. Never include them as extra model instructions.
  previousSlugs: z
    .array(z.string().regex(/^[a-z0-9-]{1,90}$/))
    .max(9)
    .optional(),
  excludedSlugs,
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1200),
      }),
    )
    .max(6)
    .default([]),
});

export const aiRecommendationSchema = z.object({
  slug: z.string(),
  reason: z.string().min(1).max(120),
  adjustment: z.string().max(120).default(""),
  portions: z.string().max(180).optional(),
});

export const aiAdviceSchema = z.object({
  intent: z.enum(["日常选择", "现有食材", "减脂管理", "身体不适", "忌口过敏", "快速做饭", "家庭场景"]),
  title: z.string().min(1).max(40),
  summary: z.string().min(1).max(260),
  recommendations: z.array(aiRecommendationSchema).max(5),
  tips: z.array(z.string().min(1).max(100)).max(4),
  caution: z.string().max(220).default(""),
  followUpQuestion: z.string().max(100).default(""),
  source: z.enum(["model", "catalog", "safety"]).optional(),
  servings: z.number().int().min(1).max(8).optional(),
  nextMinutes: z.number().positive().optional(),
  clarifyAllergy: z.boolean().optional(),
  exhausted: z.boolean().optional(),
  modelUnavailable: z.boolean().optional(),
  excludedSlugs,
  urgency: z.enum(["normal", "medical-caution", "emergency"]).default("normal"),
});

export type AiChatRequest = z.infer<typeof aiChatRequestSchema>;
export type AiAdvice = z.infer<typeof aiAdviceSchema>;
