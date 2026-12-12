import type { Ingredient, Recipe, RecipeStep } from "./recipes";

export function validServings(input: unknown, fallback: number) {
  const value = Number(input);
  return Number.isInteger(value) && value >= 1 && value <= 8 ? value : fallback;
}

export function formatAmount(amount: number) {
  const digits = amount < 100 ? 2 : 0;
  return String(Number(amount.toFixed(digits)));
}

export function amountFor(recipe: Pick<Recipe, "slug" | "servings">, name: string, amount: number, servings: number) {
  // This is the oil bath, not a measure of oil consumed per serving.
  return recipe.slug === "guo-bao-rou" && name === "食用油" ? amount : (amount * servings) / recipe.servings;
}

function replaceWeights(text: string, ratio: number) {
  return text.replace(
    /(\d+(?:\.\d+)?)\s*(ml|g)\b/g,
    (_, amount, unit) => formatAmount(Number(amount) * ratio) + unit,
  );
}

// Keep the exact quantity for calculations; give the cook something they
// can break off or cut, rather than asking them to measure 0.33 of a pod.
function pieces(amount: number) {
  const whole = Math.floor(amount);
  const part = amount - whole;
  for (const n of [2, 3, 4, 5]) {
    const count = Math.round(part * n);
    if (count > 0 && Math.abs(part * n - count) < 1e-8) {
      if (n === 2) return whole ? whole + " 个半" : "半个";
      return (whole ? whole + " 又 " : "") + count + "/" + n + " 个";
    }
  }
  return formatAmount(amount) + "个";
}

export function portionLabel(item: Ingredient, amount: number) {
  if (item.name === "鸡蛋" && item.unit === "个" && !Number.isInteger(amount)) {
    return "蛋液约 " + Math.round(amount * 50) + "g";
  }
  if (item.unit === "个") return pieces(amount);
  return formatAmount(amount) + item.unit;
}

export function scaledIngredient(recipe: Recipe, ingredient: Ingredient, servings: number) {
  const amount = amountFor(recipe, ingredient.name, ingredient.amount, servings);
  let note = ingredient.note || "";
  let listLabel: string | undefined;
  if (ingredient.unit === "个" && ingredient.name === "鸡蛋" && !Number.isInteger(amount)) {
    note = "备 " + Math.ceil(amount) + " 个，打散后称取";
    listLabel = note + "约 " + Math.round(amount * 50) + "g 蛋液";
  } else if (ingredient.unit === "g" && /^(鸡)?蛋清$/.test(ingredient.name)) {
    note = "约需 " + Math.ceil(amount / 30) + " 个鸡蛋，分离蛋清后称取";
    listLabel = note + " " + formatAmount(amount) + "g";
  } else if (ingredient.name === "八角" && !Number.isInteger(amount)) {
    note = "按比例掰开取用";
  } else if (servings !== recipe.servings) {
    const ratio = servings / recipe.servings;
    note = /茶匙|汤匙/.test(note)
      ? ""
      : replaceWeights(note, ratio).replace(
          /约\s*(\d+)\s*(个|只)/,
          (_, count, unit) => "约 " + Math.max(1, Math.round(Number(count) * ratio)) + " " + unit,
        );
  }
  const label = portionLabel(ingredient, amount);
  return { label, note, listLabel: listLabel ?? label };
}

// Round the running total, then take the difference. When two portions are
// 1/3 g each, show 0.33 + 0.34 g instead of losing 0.01 g from the total.
function displayedPortion(recipe: Recipe, step: RecipeStep, name: string, servings: number) {
  let prior = 0;
  for (const part of recipe.steps) {
    if (part === step) break;
    prior += part.ingredientAmounts?.[name] ?? 0;
  }
  const current = step.ingredientAmounts?.[name] ?? 0;
  const rounded = (n: number) => Number(formatAmount(amountFor(recipe, name, n, servings)));
  return Number((rounded(prior + current) - rounded(prior)).toFixed(2));
}

export function stepText(recipe: Recipe, step: RecipeStep, servings: number) {
  const ratio = servings / recipe.servings;
  if (ratio === 1) return step.text;
  // Fixed process water, the weight of one dumpling/pancake and water per bowl
  // should not change. Timers, temperatures and cut sizes are never scaled.
  const text = step.text.replace(/(\d+(?:\.\d+)?)\s*(ml|g)\b/g, (match, amount, unit, offset) => {
    const before = step.text.slice(0, offset);
    if (/每个约\s*$|每次舀入约\s*$|分成约\s*$|每碗倒\s*$|焯水\s*$/.test(before)) return match;
    if (unit === "ml" && ["1800", "2000"].includes(amount)) return match;
    const item = recipe.ingredients.find(
      (i) =>
        i.unit === unit &&
        step.ingredientAmounts?.[i.name] === Number(amount) &&
        (before.trimEnd().endsWith(i.name) ||
          (i.name === "玉米淀粉" && /淀粉\s*$/.test(before)) ||
          (i.name === "清水" && /水\s*$/.test(before)) ||
          (i.name === "食用油" && /油\s*$/.test(before))),
    );
    return (item ? displayedPortion(recipe, step, item.name, servings) : formatAmount(Number(amount) * ratio)) + unit;
  });
  return text.replace(/分成 (\d+) 份|倒入 (\d+) 个浅碗/g, (_, parts, bowls) => {
    const count = Math.max(1, Math.round(Number(parts || bowls) * ratio));
    return parts ? "分成 " + count + " 份" : "倒入 " + count + " 个浅碗";
  });
}

export function stepIngredientLabels(recipe: Recipe, step: RecipeStep, servings: number) {
  return step.ingredients.map((name) => {
    const ingredient = recipe.ingredients.find((item) => item.name === name);
    const portion = step.ingredientAmounts?.[name];
    if (!ingredient || portion === undefined) return { name, amount: null };
    return {
      name,
      amount: portionLabel(
        ingredient,
        ingredient.unit === "个"
          ? amountFor(recipe, name, portion, servings)
          : displayedPortion(recipe, step, name, servings),
      ),
    };
  });
}
