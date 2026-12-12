import { amountFor } from "./step-ingredients";
import { totalMinutes } from "./recipe-search";
import { publicRecipes, type Ingredient, type Recipe } from "@/lib/recipes";
import { containsPork, isMeatOrSeafood, meatGroups } from "@/lib/food-metadata";

import type { DietaryOption } from "./diet-options";
export { DIETARY_OPTIONS, type DietaryOption } from "./diet-options";
export type BlindBoxInput = {
  servings: number;
  maxMinutes: 0 | 30 | 60;
  exclusions: DietaryOption[];
  babyAge?: number;
  avoidSlugs?: string[];
  replaceIndex?: number;
  currentSlugs?: string[];
  restore?: boolean;
};
export type MenuResult = {
  recipes: Recipe[];
  servings: number;
  estimatedMinutes: number;
  stapleSuggestion: string;
  reason: string;
  shoppingList: Array<Ingredient & { checked?: boolean }>;
};

export function excluded(recipe: Recipe, exclusions: DietaryOption[]) {
  const text = `${recipe.title}${recipe.ingredients.map((item) => item.name).join("")}`;
  return exclusions.some(
    (item) =>
      (item === "蛋奶素" && recipe.ingredients.some((i) => isMeatOrSeafood(i.name))) ||
      (item === "纯素" && recipe.dietType !== "素") ||
      (item === "不吃鸡肉" && meatGroups.鸡肉.test(text)) ||
      (item === "不吃辣" && recipe.spiceLevel > 0) ||
      (item === "不吃香菜" && text.includes("香菜")) ||
      (item === "海鲜过敏" &&
        (recipe.category === "海鲜" || recipe.allergens.some((a) => ["鱼类", "甲壳类", "贝类"].includes(a)))) ||
      (item === "不吃牛肉" && /牛肉|牛腩|牛里脊/.test(text)) ||
      (item === "不吃羊肉" && /羊肉|羊腿肉/.test(text)) ||
      (item === "不吃猪肉" && containsPork(recipe.ingredients)) ||
      (item === "蛋过敏" && recipe.allergens.includes("蛋")) ||
      (item === "奶过敏" && recipe.allergens.includes("奶")) ||
      (item === "花生/坚果过敏" && recipe.allergens.some((a) => a === "花生" || a === "坚果")) ||
      (item === "芝麻过敏" && recipe.allergens.includes("芝麻")) ||
      (item === "大豆过敏" && recipe.allergens.includes("大豆")) ||
      (item === "麸质限制" && recipe.allergens.includes("麸质")),
  );
}

// 蚝油等动物性调料不应把一盘青菜变成菜单中的蛋白质主菜。
export function isProteinMain(recipe: Recipe) {
  return (
    !["汤粥", "米饭", "面食", "甜点"].includes(recipe.category) &&
    !/汤$/.test(recipe.title) &&
    recipe.ingredients.some(
      ({ name, group }) =>
        group !== "调料" &&
        !/^(蚝油|蒸鱼豉油|猪油|虾皮)$/.test(name) &&
        (isMeatOrSeafood(name) || /鸡蛋|鸭蛋|豆腐/.test(name)),
    )
  );
}

function mergeShoppingList(items: Recipe[], servings: number) {
  const merged = new Map<string, Ingredient>();
  for (const recipe of items)
    for (const ingredient of recipe.ingredients) {
      const amount = amountFor(recipe, ingredient.name, ingredient.amount, servings);
      const key = `${ingredient.name}:${ingredient.unit}`;
      const current = merged.get(key);
      const priority = { 主料: 0, 辅料: 1, 调料: 2 } as const;
      merged.set(
        key,
        current
          ? {
              ...current,
              group: priority[ingredient.group] < priority[current.group] ? ingredient.group : current.group,
              amount: current.amount + amount,
            }
          : { ...ingredient, amount },
      );
    }
  return [...merged.values()].sort(
    (a, b) => ["主料", "辅料", "调料"].indexOf(a.group) - ["主料", "辅料", "调料"].indexOf(b.group),
  );
}

type Role = "主菜" | "蔬菜" | "汤" | "辅食";

function roleOf(recipe: Recipe): Role | undefined {
  if (recipe.babyAge) return "辅食";
  if (/汤$/.test(recipe.title)) return "汤";
  if (isProteinMain(recipe)) return "主菜";
  if (recipe.category === "蔬菜") return "蔬菜";
}

// Budget for one cook making one dish at a time. Never silently relax the time,
// dietary exclusions or age; the UI states the number of dishes in advance.
function minutes(items: Recipe[]) {
  return items.reduce((sum, item) => sum + totalMinutes(item), 0);
}
function standardSlots(input: BlindBoxInput): Role[] {
  if (input.babyAge) return ["辅食"];
  if (input.servings <= 2 || input.maxMinutes === 30) return ["主菜", "蔬菜"];
  return input.servings <= 4 ? ["主菜", "主菜", "蔬菜", "汤"] : ["主菜", "主菜", "蔬菜", "蔬菜", "汤"];
}

function pick(items: Recipe[]) {
  return items[Math.floor(Math.random() * items.length)];
}

function minimum(pool: Recipe[], roles: Role[]) {
  const chosen: Recipe[] = [];
  for (const role of roles) {
    const next = pool.find((item) => roleOf(item) === role && !chosen.includes(item));
    if (!next) return Infinity;
    chosen.push(next);
  }
  return minutes(chosen);
}

// Try the standard table first. If dietary restrictions remove a course,
// keep every restriction and the same dish count, adjusting only the mix.
function slots(input: BlindBoxInput, pool: Recipe[]) {
  const basic = standardSlots(input);
  if (input.babyAge) return basic;
  const options: Role[][] = [basic];
  for (const soups of basic.includes("汤") ? [1, 0] : [0, 1]) {
    for (let main = basic.filter((r) => r === "主菜").length; main >= 0; main--) {
      const veg = basic.length - soups - main;
      if (veg < 1) continue;
      const mix: Role[] = [...Array(main).fill("主菜"), ...Array(veg).fill("蔬菜"), ...Array(soups).fill("汤")];
      if (mix.join() !== basic.join()) options.push(mix);
    }
  }
  const times = options.map((roles) => minimum(pool, roles));
  const suitable = times.findIndex(
    (time) => Number.isFinite(time) && (!input.maxMinutes || time <= input.maxMinutes),
  );
  return options[suitable === -1 ? times.indexOf(Math.min(...times)) : suitable];
}

function plan(input: BlindBoxInput, pool: Recipe[], roles: Role[]) {
  const available = input.maxMinutes || Infinity;
  const minimumTime = minimum(pool, roles);
  if (!Number.isFinite(minimumTime))
    throw new Error(
      input.babyAge
        ? "这个月龄和饮食条件下暂无匹配的辅食。请保留过敏限制。"
        : "符合条件的菜不够配齐这桌，试试按食材找单道菜。请保留过敏限制。",
    );
  if (available < minimumTime)
    throw new Error("按当前忌口和菜数，最快约需 " + minimumTime + " 分钟。可以多留些时间。");

  const selected: Recipe[] = [];
  let left = pool;
  for (const [index, role] of roles.entries()) {
    const budget = available - minutes(selected);
    const feasible = left.filter(
      (r) =>
        roleOf(r) === role &&
        totalMinutes(r) <= budget &&
        (budget === Infinity ||
          totalMinutes(r) +
            minimum(
              left.filter((x) => x !== r),
              roles.slice(index + 1),
            ) <=
            budget),
    );
    const fresh = feasible.filter((r) => !input.avoidSlugs?.includes(r.slug));
    const options = fresh.length ? fresh : feasible;
    const varied = options.filter((item) => !selected.some((r) => r.title.slice(0, 2) === item.title.slice(0, 2)));
    const recipe = pick(varied.length ? varied : options);
    selected.push(recipe);
    left = left.filter((item) => item !== recipe);
  }
  return selected;
}

function restoreOrReplace(input: BlindBoxInput, pool: Recipe[], roles: Role[]) {
  const slugs = input.currentSlugs ?? [];
  if (input.restore && input.replaceIndex !== undefined) throw new Error("请分别执行恢复菜单和换菜。");
  const current = slugs.flatMap((slug) => pool.filter((recipe) => recipe.slug === slug));
  const index = input.replaceIndex;
  if (
    current.length !== roles.length ||
    new Set(slugs).size !== roles.length ||
    slugs.length !== roles.length ||
    current.some((r, i) => roleOf(r) !== roles[i]) ||
    (input.maxMinutes && minutes(current) > input.maxMinutes) ||
    (index !== undefined && (!Number.isInteger(index) || index < 0 || index >= roles.length))
  ) {
    throw new Error("菜单与人数、时间或忌口不一致，请重新生成。");
  }
  if (index === undefined) return current;
  const otherMinutes = minutes(current) - totalMinutes(current[index]);
  const choices = pool.filter(
    (r) =>
      roleOf(r) === roles[index] &&
      !current.includes(r) &&
      (!input.maxMinutes || otherMinutes + totalMinutes(r) <= input.maxMinutes),
  );
  if (!choices.length) throw new Error("这个时间和忌口下没有另一道同类菜，原菜单已保留。");
  current[index] = pick(choices);
  return current;
}

export function generateMenu(input: BlindBoxInput): MenuResult {
  if (!Number.isInteger(input.servings) || input.servings < 1 || input.servings > 8)
    throw new Error("就餐人数需在 1–8 人之间。");
  const pool = publicRecipes
    .filter((recipe) => {
      if (excluded(recipe, input.exclusions)) return false;
      return input.babyAge
        ? recipe.babyAge && input.babyAge >= recipe.babyAge.min && input.babyAge <= recipe.babyAge.max
        : !recipe.babyAge;
    })
    .sort((a, b) => totalMinutes(a) - totalMinutes(b));
  const roles = slots(input, pool);
  const recipes =
    input.replaceIndex !== undefined || input.restore
      ? restoreOrReplace(input, pool, roles)
      : plan(input, pool, roles);
  const servings = input.babyAge ? 1 : input.servings;
  return {
    recipes,
    servings,
    estimatedMinutes: minutes(recipes),
    reason: input.babyAge
      ? input.babyAge + " 月龄 · 1 份辅食"
      : [...new Set(roles)].map((role) => roles.filter((r) => r === role).length + " 道" + role).join(" · "),
    stapleSuggestion: input.babyAge
      ? recipes[0].babyAge!.texture
      : roles.includes("主菜")
        ? "另配米饭或杂粮饭"
        : "本桌以蔬菜为主，可另配主食和符合忌口的蛋白质食物",
    shoppingList: mergeShoppingList(recipes, servings),
  };
}
