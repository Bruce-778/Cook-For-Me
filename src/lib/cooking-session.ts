import type { Recipe } from "./recipes";

export type TimerState = {
  initialSeconds: number;
  remainingSeconds: number;
  targetEndAt: number | null;
  running: boolean;
};

export type CookingSession = {
  version: 1;
  slug: string;
  servings: number;
  currentStep: number;
  completedSteps: number[];
  timers: Record<number, TimerState>;
  updatedAt: number;
};

export function newTimer(initialSeconds: number): TimerState {
  return { initialSeconds, remainingSeconds: initialSeconds, targetEndAt: null, running: false };
}

export function remaining(timer: TimerState, now: number) {
  return timer.running && timer.targetEndAt !== null
    ? Math.max(0, Math.ceil((timer.targetEndAt - now) / 1000))
    : timer.remainingSeconds;
}

export function editTimer(timer: TimerState, action: "toggle" | "add" | "reset", now: number): TimerState {
  const seconds = remaining(timer, now);
  if (action === "reset") return newTimer(timer.initialSeconds);
  if (action === "add") {
    const running = timer.running && seconds > 0;
    return {
      ...timer,
      running,
      remainingSeconds: seconds + 30,
      targetEndAt: running ? timer.targetEndAt! + 30000 : null,
    };
  }
  if (timer.running && seconds > 0) return { ...timer, running: false, targetEndAt: null, remainingSeconds: seconds };
  const duration = seconds || timer.initialSeconds;
  return { ...timer, running: true, targetEndAt: now + duration * 1000, remainingSeconds: duration };
}

export function restoreSession(raw: string | null, recipe: Recipe, servings: number): CookingSession | null {
  if (!raw) return null;
  const inRange = (n: unknown): n is number =>
    typeof n === "number" && Number.isInteger(n) && n >= 0 && n < recipe.steps.length;
  try {
    const value = JSON.parse(raw) as Partial<CookingSession>;
    if (
      !value ||
      value.version !== 1 ||
      value.slug !== recipe.slug ||
      value.servings !== servings ||
      !inRange(value.currentStep) ||
      !Array.isArray(value.completedSteps) ||
      !value.timers ||
      typeof value.timers !== "object"
    )
      return null;
    const completedSteps = [...new Set(value.completedSteps.filter(inRange))];
    const timers: CookingSession["timers"] = {};
    for (const [key, t] of Object.entries(value.timers)) {
      const step = Number(key);
      if (
        !inRange(step) ||
        completedSteps.includes(step) ||
        !t ||
        typeof t.running !== "boolean" ||
        t.initialSeconds !== recipe.steps[step].timerSeconds ||
        !Number.isSafeInteger(t.remainingSeconds) ||
        t.remainingSeconds < 0 ||
        t.remainingSeconds > 86400 ||
        (t.running &&
          (!t.targetEndAt || !Number.isSafeInteger(t.targetEndAt) || t.targetEndAt > Date.now() + 86400000))
      )
        continue;
      timers[step] = { ...t, targetEndAt: t.running ? t.targetEndAt : null };
    }
    return {
      version: 1,
      slug: recipe.slug,
      servings,
      currentStep: value.currentStep,
      completedSteps,
      timers,
      updatedAt: Number(value.updatedAt) || 0,
    };
  } catch {
    return null;
  }
}
