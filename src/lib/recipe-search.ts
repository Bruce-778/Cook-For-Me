import { meatGroups } from "./food-metadata";
import type { Recipe } from "./recipes";

export const ingredientShortcuts = ["鸡蛋", "番茄", "土豆", "豆腐", "鸡肉", "猪肉", "虾", "面条"];
export const categories = ["全部", "荤菜", "海鲜", "蔬菜", "米饭", "面食", "汤粥", "甜点"];
export const audienceCategories = ["新手推荐", "减脂餐", "清淡恢复", "老人友好", "宝宝辅食"];
export const cuisineCategories = [
  "经典川菜",
  "东北风味",
  "湖南风味",
  "广东风味",
  "江浙风味",
  "江西风味",
  "新疆风味",
  "台湾家常",
];

export function totalMinutes(recipe: Pick<Recipe, "prepMinutes" | "activeMinutes" | "waitMinutes">) {
  return recipe.prepMinutes + recipe.activeMinutes + recipe.waitMinutes;
}

const water = /^(清水|温水|热水|温开水|凉开水|水)$/;

// Count sauces and aromatics too: cola, for example, is filed under 调料.
export function shoppingIngredients(recipe: Pick<RecipePreview, "foods" | "seasonings">) {
  return [...new Set([...recipe.foods, ...recipe.seasonings])].filter(
    (name) => !water.test(name) && name !== "食盐" && name !== "食用油",
  );
}

// Only the searchable card fields cross the server/client boundary, never the full cookbook.
export function recipePreview(recipe: Recipe) {
  const {
    slug,
    title,
    aliases,
    category,
    tags,
    featureTags,
    dietType,
    difficulty,
    spiceLevel,
    prepMinutes,
    activeMinutes,
    waitMinutes,
    babyAge,
    likes,
    weeklyLikes,
    cookingMethod,
  } = recipe;
  const foods = recipe.ingredients.filter((i) => i.group !== "调料" && !water.test(i.name));
  return {
    slug,
    title,
    aliases,
    category,
    tags,
    featureTags,
    dietType,
    difficulty,
    spiceLevel,
    prepMinutes,
    activeMinutes,
    waitMinutes,
    babyAge,
    likes,
    weeklyLikes,
    cookingMethod,
    foods: foods.map((i) => i.name),
    seasonings: recipe.ingredients.filter((i) => i.group === "调料").map((i) => i.name),
    stepCount: recipe.steps.length,
  };
}

export type RecipePreview = ReturnType<typeof recipePreview>;

export const defaultFilters = {
  q: "",
  category: "全部",
  tags: [] as string[],
  maxTime: 0,
  difficulty: 0,
  spice: -1,
  dietType: "",
  babyAge: 0,
  sort: "recommended",
};
export type Filters = typeof defaultFilters;
export const sortLabels = {
  recommended: "综合推荐",
  time: "用时最短",
  easy: "最易上手",
  few: "用料最少",
  popular: "本周点赞",
  total: "累计点赞",
};

export function availableSorts(recipes: RecipePreview[]) {
  const weekly = recipes.some((r) => r.weeklyLikes > 0);
  const total = recipes.some((r) => r.likes > 0);
  return Object.entries(sortLabels).filter(([key]) => (key !== "popular" || weekly) && (key !== "total" || total));
}

export function parseFilters(params: Pick<URLSearchParams, "get" | "getAll">): Filters {
  const str = (k: string) => params.get(k)?.trim() || "";
  const num = (k: string, min: number, max: number, fallback = 0) => {
    const n = Number(str(k));
    return str(k) && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
  };
  const tags = [
    ...new Set(
      params
        .getAll("tag")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
  const babyAge = num("babyAge", 6, 24);
  if (babyAge && !tags.includes("宝宝辅食")) tags.push("宝宝辅食");
  return {
    q: (params.get("q") ?? "").slice(0, 120),
    category: str("category") || "全部",
    tags,
    maxTime: num("maxTime", 0, 1440),
    difficulty: num("difficulty", 0, 5),
    spice: num("spice", -1, 3, -1),
    dietType: str("dietType"),
    babyAge,
    sort: Object.hasOwn(sortLabels, str("sort")) ? str("sort") : defaultFilters.sort,
  };
}

export function discoverUrl(changes: Partial<Filters> = {}) {
  const { tags, ...values } = { ...defaultFilters, ...changes };
  const params = new URLSearchParams();
  for (const key of Object.keys(values) as Array<keyof typeof values>) {
    if (values[key] !== defaultFilters[key]) params.set(key, String(values[key]));
  }
  tags.forEach((tag) => params.append("tag", tag));
  return params.size ? "/discover?" + params.toString() : "/discover";
}

const synonyms: Record<string, string> = {
  西红柿: "番茄",
  蕃茄: "番茄",
  马铃薯: "土豆",
  洋芋: "土豆",
  包心菜: "包菜",
  卷心菜: "包菜",
  花椰菜: "菜花",
  西蓝花: "西兰花",
  青花菜: "西兰花",
  玉蜀黍: "玉米",
};
const foodGroups: Record<string, RegExp> = {
  ...meatGroups,
  鸡翅: /鸡中翅|鸡翅/,
  鱼: /^(?!.*(?:鱿鱼|墨鱼|蒸鱼豉油)).*(?:鱼|鲑|鳕|鲈|鲫)/,
  面条: /面条|细面|宽面/,
  虾: /活虾|虾仁|大虾|鲜虾/,
  鸡蛋: /鸡蛋|蛋清|蛋黄/,
  排骨: /排骨|肋排/,
  番茄: /^(鲜|熟|大)?番茄$/,
  土豆: /^土豆$/,
  玉米: /^(甜|鲜)?玉米$/,
};
const normalize = (s: string) =>
  s
    .replace(/西红柿|蕃茄|马铃薯|洋芋|包心菜|卷心菜|花椰菜|西蓝花|青花菜|玉蜀黍/g, (word) => synonyms[word])
    .replace(/番茄炒鸡蛋/g, "番茄炒蛋")
    .toLowerCase();

export function searchTerms(query: string) {
  const terms = normalize(query)
    .split(/[\s,，、+＋;；/|。]+|以及|和/)
    .filter(Boolean);
  return [
    ...new Set(
      terms.flatMap((term) => {
        // Accept common shorthand without splitting actual dish names such as 番茄鸡蛋面.
        if (!/^(?:鸡蛋|番茄|土豆|豆腐|鸡肉|猪肉|虾|面条|青椒|牛肉|排骨|黄瓜|胡萝卜|西兰花|茄子){2,}$/.test(term))
          return [term];
        return term.match(/鸡蛋|番茄|土豆|豆腐|鸡肉|猪肉|虾|面条|青椒|牛肉|排骨|黄瓜|胡萝卜|西兰花|茄子/g) || [term];
      }),
    ),
  ];
}

export function hasFood(foods: string[], food: string) {
  const word = normalize(food);
  const group = Object.hasOwn(foodGroups, word) ? foodGroups[word] : undefined;
  return foods.some((name) => (group ? group.test(name) : name.includes(word)));
}

function matchScore(r: RecipePreview, word: string) {
  if ([r.title, ...r.aliases].some((name) => normalize(name) === word)) return 10;
  if (hasFood(r.foods, word))
    return normalize(r.title).includes(word) || (word === "鸡蛋" && r.title.includes("蛋")) ? 7 : 5;
  if (Object.hasOwn(foodGroups, word)) return 0;
  if (r.aliases.concat(r.title).some((name) => normalize(name).includes(word))) return 4;
  if ([r.category, r.cookingMethod, ...r.tags, ...r.featureTags, ...r.seasonings].some((s) => s.includes(word)))
    return 2;
  return 0;
}

export function searchRecipes(recipes: RecipePreview[], filters: Partial<Filters> = {}) {
  const { q, category, tags, maxTime, difficulty, spice, dietType, babyAge, sort } = {
    ...defaultFilters,
    ...filters,
  };
  const words = searchTerms(q);
  const matches = recipes.flatMap((recipe) => {
    const soup = category === "汤粥" && recipe.title.endsWith("汤");
    if (
      (category !== "全部" && recipe.category !== category && !soup) ||
      !tags.every((tag) => recipe.tags.includes(tag)) ||
      (maxTime && totalMinutes(recipe) > maxTime) ||
      (difficulty && recipe.difficulty > difficulty) ||
      (spice >= 0 && recipe.spiceLevel !== spice) ||
      (dietType && recipe.dietType !== dietType) ||
      (babyAge && (!recipe.babyAge || babyAge < recipe.babyAge.min || babyAge > recipe.babyAge.max))
    )
      return [];
    let score = 0;
    for (const word of words) {
      const weight = matchScore(recipe, word);
      if (!weight) return [];
      score += weight;
    }
    return [{ recipe, score }];
  });
  matches.sort((a, b) => {
    const x = a.recipe,
      y = b.recipe;
    switch (sort) {
      case "time":
        return totalMinutes(x) - totalMinutes(y) || b.score - a.score;
      case "easy":
        return x.difficulty - y.difficulty || x.stepCount - y.stepCount || totalMinutes(x) - totalMinutes(y);
      case "few":
        return shoppingIngredients(x).length - shoppingIngredients(y).length || totalMinutes(x) - totalMinutes(y);
      case "total":
        return y.likes - x.likes || b.score - a.score;
      case "popular":
        return y.weeklyLikes - x.weeklyLikes || b.score - a.score;
      default:
        return (
          b.score - a.score || (words.length ? totalMinutes(x) - totalMinutes(y) : 0) || y.weeklyLikes - x.weeklyLikes
        );
    }
  });
  return matches.map((m) => m.recipe);
}
