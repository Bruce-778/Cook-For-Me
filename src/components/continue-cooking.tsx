"use client";

import Link from "next/link";
import { ChevronRight, CookingPot } from "lucide-react";
import { useSyncExternalStore } from "react";
import { LAST_COOK_KEY, readLocal, SESSION_PREFIX, subscribeLocal } from "@/lib/local-store";
import type { RecipePreview } from "@/lib/recipe-search";

function subscribe(notify: () => void) {
  return subscribeLocal(LAST_COOK_KEY, notify);
}
function snapshot() {
  const key = readLocal(LAST_COOK_KEY);
  return key?.startsWith(SESSION_PREFIX) ? readLocal(key) : null;
}

export function ContinueCooking({ recipes }: { recipes: RecipePreview[] }) {
  const value = useSyncExternalStore(subscribe, snapshot, () => null);
  if (!value) return null;
  let session;
  try {
    session = JSON.parse(value);
  } catch {
    return null;
  }
  const recipe = recipes.find((recipe) => recipe.slug === session?.slug);
  if (
    !recipe ||
    !Array.isArray(session.completedSteps) ||
    session.completedSteps.length >= recipe.stepCount ||
    !Number.isInteger(session.currentStep) ||
    session.currentStep < 0 ||
    session.currentStep >= recipe.stepCount ||
    !Number.isInteger(session.servings) ||
    session.servings < 1 ||
    session.servings > 8
  )
    return null;
  return (
    <Link
      href={"/cook/" + recipe.slug + "?servings=" + session.servings}
      className="mt-5 flex items-center gap-3 rounded-2xl bg-[#e8f2e3] p-4 text-[#355a37] hover:bg-[#dfeeda] md:px-6"
    >
      <CookingPot className="size-6 shrink-0" />
      <span className="min-w-0 flex-1 text-sm sm:flex sm:items-center sm:gap-4">
        <strong className="block text-base">
          {recipe.title} · {session.servings} 人份
        </strong>
        第 {session.currentStep + 1} 步 / 共 {recipe.stepCount} 步
      </span>
      <span className="inline-flex items-center text-sm font-bold">
        接着做 <ChevronRight className="size-4" />
      </span>
    </Link>
  );
}
