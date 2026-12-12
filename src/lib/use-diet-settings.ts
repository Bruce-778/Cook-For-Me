"use client";

import { useEffect, useState } from "react";
import { readLocal, writeLocal } from "./local-store";
import { DIETARY_OPTIONS, type DietaryOption } from "@/lib/diet-options";

const KEY = "cfm:v2:diet-settings";

export function useDietSettings() {
  const [servings, setServings] = useState(4);
  const [maxMinutes, setMaxMinutes] = useState<0 | 30 | 60>(60);
  const [babyAge, setBabyAge] = useState(0);
  const [exclusions, setExclusions] = useState<DietaryOption[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const task = window.setTimeout(() => {
      try {
        const saved = JSON.parse(readLocal(KEY) ?? "null");
        if (saved && typeof saved === "object") {
          if (Number.isInteger(saved.servings) && saved.servings >= 1 && saved.servings <= 8) setServings(saved.servings);
          if (Number.isInteger(saved.babyAge) && (saved.babyAge === 0 || saved.babyAge >= 6 && saved.babyAge <= 24)) setBabyAge(saved.babyAge);
          if ([0, 30, 60].includes(saved.maxMinutes)) setMaxMinutes(saved.maxMinutes);
          if (Array.isArray(saved.exclusions)) setExclusions(DIETARY_OPTIONS.filter(option => saved.exclusions.includes(option)));
        }
      } catch { /* 损坏或不可用的本机存储使用默认值。 */ }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(task);
  }, []);

  useEffect(() => {
    // 必须先完成读取，首次渲染的默认值不能覆盖用户已经保存的忌口。
    if (!hydrated) return;
    writeLocal(KEY, JSON.stringify({ servings, maxMinutes, babyAge, exclusions }));
  }, [hydrated, servings, babyAge, exclusions, maxMinutes]);

  return { maxMinutes, setMaxMinutes, servings, setServings, babyAge, setBabyAge, exclusions, setExclusions, hydrated };
}
