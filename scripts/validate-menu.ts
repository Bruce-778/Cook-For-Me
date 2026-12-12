import assert from "node:assert/strict";
import { recipes } from "../src/lib/recipes";
import { excluded, generateMenu, type BlindBoxInput, type MenuResult } from "../src/lib/blindbox";
import { amountFor } from "../src/lib/step-ingredients";
import { pantryBatch, restorePantry } from "../src/lib/pantry";
import { recipeChart } from "../src/lib/recipe-charts";
import {
  availableSorts,
  shoppingIngredients,
  discoverUrl,
  parseFilters,
  recipePreview,
  searchRecipes,
  totalMinutes,
} from "../src/lib/recipe-search";
import { recipeOrigin } from "../src/lib/recipe-links";
import { easeStarsForDifficulty } from "../src/lib/difficulty";

const cards = recipes.map(recipePreview);
const saved = restorePantry('{"foods":["鸡蛋"],"time":30,"start":4}', ["鸡蛋", "番茄"]);
assert.deepEqual(saved, { foods: ["鸡蛋"], time: 30, start: 4 });
assert.equal(restorePantry("bad", []), null);
assert.equal(restorePantry('{"foods":["不可见"],"time":30}', []), null);
assert.equal(restorePantry('{"foods":[],"time":15,"start":-4}', [])?.start, 0);
assert.deepEqual(pantryBatch([1, 2], 4), { results: [1, 2], more: false, next: 0 });
assert.deepEqual(pantryBatch([1, 2, 3, 4, 5, 6], saved.start), { results: [5, 6, 1, 2], more: true, next: 0 });
assert.deepEqual(pantryBatch([], 0), { results: [], more: false, next: 0 });
for (const card of cards) {
  assert.equal(searchRecipes(cards, { q: card.title })[0]?.slug, card.slug, card.title);
  assert.ok(!("steps" in card) && !("ingredients" in card));
}
for (const q of ["鸡蛋、番茄", "西红柿和鸡蛋", " 鸡蛋  番茄 ", "番茄，鸡蛋，番茄", "番茄鸡蛋", "鸡蛋西红柿"]) {
  assert.deepEqual(
    searchRecipes(cards, { q }).map((r) => r.title),
    ["番茄炒蛋", "番茄鸡蛋面"],
  );
}
assert.equal(searchRecipes(cards, { q: "西红柿炒鸡蛋" })[0].title, "番茄炒蛋");
assert.ok(searchRecipes(cards, { q: "排骨" }).some((r) => r.title === "红烧排骨"));
assert.ok(searchRecipes(cards, { category: "米饭" }).some((r) => r.title === "黄金蛋炒饭"));
assert.ok(searchRecipes(cards, { category: "汤粥" }).some((r) => r.title === "鲫鱼豆腐汤"));
assert.ok(!searchRecipes(cards, { category: "甜点" }).some((r) => r.title === "虾仁豆腐蒸蛋"));
assert.ok(searchRecipes(cards, { difficulty: 1 }).every((r) => easeStarsForDifficulty(r.difficulty) === 5));
assert.ok(searchRecipes(cards, { difficulty: 2 }).every((r) => easeStarsForDifficulty(r.difficulty) >= 4));
assert.ok(!searchRecipes(cards, { q: "番茄" }).some((r) => r.title === "糖醋里脊"));
assert.ok(!searchRecipes(cards, { q: "土豆" }).some((r) => r.title === "锅包肉"));
assert.ok(!searchRecipes(cards, { q: "鱼" }).some((r) => /鱿鱼|鱼香/.test(r.title)));
assert.deepEqual([1, 2, 3, 4, 5].map(easeStarsForDifficulty), [5, 4, 3, 2, 0]);
const url = discoverUrl({ q: "西红柿、鸡蛋", maxTime: 15, spice: 0, tags: ["新手推荐"] });
const filters = parseFilters(new URL(url, "https://example.com").searchParams);
assert.equal(discoverUrl(filters), url);
assert.deepEqual(
  searchRecipes(cards, filters).map((r) => r.title),
  ["番茄炒蛋"],
);
assert.equal(recipeOrigin(url).href, url);
for (const bad of ["//example.com", "/discover/../other", "/favorites?admin=1", null, ["x"]]) {
  assert.equal(recipeOrigin(bad).href, "/discover");
}

// A missing database and a genuine zero both give useful, non-popularity charts.
const original = recipes.map((r) => r.slug);
const empty = recipeChart(recipes, [], "popular");
assert.equal(empty.active, "time");
assert.deepEqual(empty.tabs, ["time", "easy", "few"]);
assert.equal(recipeChart(recipes, [], ["few", "easy"]).active, "time");
assert.deepEqual(
  availableSorts(cards).map(([key]) => key),
  ["recommended", "time", "easy", "few"],
);
assert.ok(shoppingIngredients(cards.find((r) => r.title === "可乐鸡翅")!).includes("普通可乐"));
assert.deepEqual(shoppingIngredients(cards.find((r) => r.title === "蒜蓉菠菜")!), ["菠菜", "蒜"]);
for (const by of empty.tabs) {
  const { list, active } = recipeChart(recipes, [], by);
  assert.equal(list.length, 10);
  assert.equal(new Set(list.map((r) => r.slug)).size, 10);
  assert.ok(list.every((r) => !r.babyAge));
  assert.equal(active, by);
  assert.equal(recipeOrigin("/ranking?by=" + by).href, "/ranking?by=" + by);
  const value = (r: (typeof cards)[number]) =>
    by === "time" ? totalMinutes(r) : by === "easy" ? r.difficulty : shoppingIngredients(r).length;
  for (let n = 1; n < list.length; n++) {
    assert.ok(value(list[n - 1]) <= value(list[n]));
    if (by === "easy" && value(list[n - 1]) === value(list[n])) assert.ok(list[n - 1].stepCount <= list[n].stepCount);
  }
}
assert.deepEqual(
  recipes.map((r) => r.slug),
  original,
);
assert.equal(recipeOrigin("/ranking?by=few&next=other").href, "/discover");
const subset = recipes.filter((r) => r.editorialStatus === "reviewed");
assert.deepEqual(
  recipeChart(subset, [], "few").list,
  searchRecipes(subset.filter((r) => !r.babyAge).map(recipePreview), { sort: "few" }).slice(0, 10),
);
const fixture = [{ ...recipes[0], likes: 2, weeklyLikes: 1 }];
const withLikes = recipeChart(recipes, fixture, undefined);
assert.equal(withLikes.active, "popular");
assert.equal(withLikes.list[0].weeklyLikes, 1);
assert.equal(recipeChart(recipes, fixture, "time").active, "time");
assert.equal(availableSorts(fixture.map(recipePreview)).length, 6);

const ids = (menu: MenuResult) => menu.recipes.map((r) => r.slug);
let checked = 0;
function verify(input: BlindBoxInput) {
  const menu = generateMenu(input);
  const n = input.babyAge ? 1 : input.servings <= 2 || input.maxMinutes === 30 ? 2 : input.servings <= 4 ? 4 : 5;
  assert.equal(new Set(ids(menu)).size, n);
  assert.equal(menu.recipes.length, n);
  assert.ok(menu.recipes.every((r) => !excluded(r, input.exclusions)));
  assert.equal(
    menu.estimatedMinutes,
    menu.recipes.reduce((sum, r) => sum + totalMinutes(r), 0),
  );
  assert.ok(!input.maxMinutes || menu.estimatedMinutes <= input.maxMinutes);
  const amounts = new Map<string, number>();
  for (const r of menu.recipes) {
    if (input.babyAge) assert.ok(r.babyAge && r.babyAge.min <= input.babyAge && r.babyAge.max >= input.babyAge);
    else assert.ok(!r.babyAge);
    for (const i of r.ingredients) {
      const key = i.name + i.unit;
      amounts.set(key, (amounts.get(key) || 0) + amountFor(r, i.name, i.amount, menu.servings));
    }
  }
  assert.equal(menu.shoppingList.length, amounts.size);
  for (const i of menu.shoppingList) assert.equal(amounts.get(i.name + i.unit), i.amount);
  const restored = generateMenu({ ...input, replaceIndex: undefined, restore: true, currentSlugs: ids(menu) });
  assert.deepEqual(ids(restored), ids(menu));
  checked++;
  return menu;
}

for (let servings = 1; servings <= 8; servings++) {
  for (const maxMinutes of [0, 30, 60] as const) verify({ servings, maxMinutes, exclusions: [] });
  verify({ servings, maxMinutes: 30, exclusions: ["纯素", "不吃辣"] });
  verify({ servings, maxMinutes: 0, exclusions: ["海鲜过敏", "不吃猪肉", "蛋过敏", "芝麻过敏"] });
}
for (let babyAge = 6; babyAge <= 24; babyAge++) verify({ servings: 4, maxMinutes: 0, babyAge, exclusions: [] });
const input: BlindBoxInput = { servings: 4, maxMinutes: 0, exclusions: [] };
const base = verify(input);
assert.throws(() => generateMenu({ ...input, restore: true, replaceIndex: 0, currentSlugs: ids(base) }), /分别执行/);
for (const [replaceIndex] of base.recipes.entries()) {
  const next = verify({ ...input, currentSlugs: ids(base), replaceIndex });
  next.recipes.forEach((recipe, i) => assert.equal(recipe.slug === base.recipes[i].slug, i !== replaceIndex));
}
assert.throws(
  () => generateMenu({ ...input, restore: true, currentSlugs: Array(4).fill("tomato-scrambled-eggs") }),
  /不一致/,
);
assert.throws(
  () => generateMenu({ ...input, servings: 6, maxMinutes: 60, exclusions: ["纯素", "不吃辣"] }),
  /最快约需/,
);
console.log("✓ 搜索、筛选、返回路径与 " + checked + " 组家庭菜单、月龄、换菜和购物清单校验通过。");
