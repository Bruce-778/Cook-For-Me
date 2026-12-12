import assert from "node:assert/strict";
import { allergyReply } from "../src/lib/ai/clarification";
import { COOK_ASSISTANT_SYSTEM_PROMPT } from "../src/lib/ai/prompt";
import {
  assessHealthRisk,
  emergencyAdvice,
  excludedAllergens,
  minutesRequested,
  recipeConflicts,
  recipeMatchesConstraints,
} from "../src/lib/ai/safeguards";
import { aiChatRequestSchema } from "../src/lib/ai/types";
import { selectRecipes } from "../src/lib/ai/select";
import { getRecipe, recipes } from "../src/lib/recipes";

assert.equal(assessHealthRisk("我严重胸痛而且喘不上气").emergency, true);
assert.equal(emergencyAdvice().recommendations.length, 0);
assert.equal(emergencyAdvice().urgency, "emergency");
assert.deepEqual(excludedAllergens("鸡蛋过敏，也不吃海鲜").sort(), ["甲壳类", "贝类", "蛋", "鱼类"].sort());
assert.deepEqual(excludedAllergens("不要奶制品，也不能吃虾").sort(), ["奶", "甲壳类"].sort());

const eggDish = getRecipe("tomato-scrambled-eggs");
assert.ok(eggDish, "番茄炒蛋应存在");
assert.equal(recipeConflicts(eggDish, "我对鸡蛋过敏"), true);
assert.equal(recipeConflicts(eggDish, "我不吃鸡蛋"), true);
assert.equal(recipeMatchesConstraints(eggDish, "我是纯素食者"), false);
assert.equal(recipeMatchesConstraints(getRecipe("garlic-broccoli")!, "我是素食者"), false, "普通蚝油不是素食");
assert.equal(recipeMatchesConstraints(getRecipe("garlic-spinach")!, "我是素食者"), true);
assert.equal(recipeMatchesConstraints(eggDish, "蛋奶素"), true);
assert.equal(recipeMatchesConstraints(eggDish, "蛋过敏"), false);
assert.equal(recipeMatchesConstraints(getRecipe("mapo-tofu")!, "吃素"), false);
assert.equal(recipeMatchesConstraints(getRecipe("cola-chicken-wings")!, "不能吃鸡肉"), false);

const fishDish = getRecipe("steamed-fish");
assert.ok(fishDish, "清蒸鲈鱼应存在");
assert.equal(recipeConflicts(fishDish, "我不吃海鲜"), true);
assert.equal(recipeMatchesConstraints(fishDish, "20分钟内做一道鱼"), false);
assert.equal(recipeConflicts(getRecipe("potato-beef")!, "我不吃牛肉"), true);
assert.equal(recipeConflicts(getRecipe("guo-bao-rou")!, "我不吃猪肉"), true);
assert.equal(recipeConflicts(getRecipe("steamed-chicken-mushroom")!, "我不能吃鸡肉"), true);
assert.equal(recipeMatchesConstraints(getRecipe("braised-pork")!, "我是穆斯林，按清真饮食"), false);
assert.equal(recipeConflicts(getRecipe("double-skin-milk")!, "我牛奶过敏"), true);
assert.equal(recipeConflicts(getRecipe("double-skin-milk")!, "我不吃牛肉"), false);
assert.equal(recipeConflicts(getRecipe("garlic-broccoli")!, "我海鲜过敏"), true, "蚝油也属于海鲜来源");
assert.equal(recipeConflicts(getRecipe("celery-squid")!, "我不吃海鲜"), true);
assert.equal(recipeConflicts(getRecipe("yangchun-noodles")!, "我不吃猪肉"), true, "猪油同样排除");
assert.equal(recipeConflicts(getRecipe("scallion-oil-noodles")!, "我大豆过敏"), true, "普通酱油含大豆");
assert.equal(recipeConflicts(getRecipe("sesame-cold-noodles")!, "我芝麻过敏"), true);
assert.equal(recipeMatchesConstraints(getRecipe("shredded-potato")!, "我不吃辣"), false);

assert.equal(aiChatRequestSchema.safeParse({ message: "a", history: [] }).success, false);
assert.equal(aiChatRequestSchema.safeParse({ message: "今晚吃什么", history: [] }).success, true);
assert.match(COOK_ASSISTANT_SYSTEM_PROMPT, /不诊断、不治疗/);
assert.match(COOK_ASSISTANT_SYSTEM_PROMPT, /极端节食/);
assert.match(COOK_ASSISTANT_SYSTEM_PROMPT, /过敏原/);
assert.match(COOK_ASSISTANT_SYSTEM_PROMPT, /合法 JSON object/);
assert.equal(process.env.NEXT_PUBLIC_DEEPSEEK_API_KEY, undefined, "DeepSeek 密钥不得暴露为 NEXT_PUBLIC 变量");

assert.deepEqual(excludedAllergens("对牛奶和鸡蛋过敏").sort(), ["奶", "蛋"].sort());
assert.deepEqual(excludedAllergens("不吃虾和鸡蛋").sort(), ["甲壳类", "蛋"].sort());
const choose = (message: string, past: string[] = []) =>
  selectRecipes(
    {
      message,
      history: past.map((content) => ({ role: "user", content })),
    },
    recipes,
  );
assert.equal(allergyReply("虾"), "对虾过敏");
assert.equal(allergyReply("是鸡蛋，牛奶"), "对鸡蛋、牛奶过敏");
assert.equal(allergyReply("不知道"), "不知道");
for (const message of ["我过敏，不吃辣", "我有食物过敏，想用鸡蛋", "有些食材我不耐受"]) {
  const unresolved = choose(message);
  assert.equal(unresolved.fallback.clarifyAllergy, true);
  assert.deepEqual(unresolved.candidates, []);
}
for (const message of [
  "我对虾子过敏，想吃白灼虾",
  "海鲜过敏，想吃蒜蓉西兰花",
  "吃虾会过敏，虾仁怎么做",
  "对牛奶蛋白有点过敏，想吃双皮奶",
  "只有番茄，可以做番茄炒蛋吗",
]) {
  assert.deepEqual(choose(message).candidates, [], message);
}
const clarified = choose("换一批", ["我过敏，不要辣", "虾子，鸡蛋"]);
assert.ok(
  clarified.candidates.length &&
    clarified.candidates.every(
      (r) => !r.allergens.includes("甲壳类") && !r.allergens.includes("蛋") && !r.spiceLevel,
    ),
);
assert.ok(choose("没有过敏，想吃番茄炒蛋").candidates.length);
assert.equal(choose("有没有鸡蛋和番茄的菜").candidates.length, 2);
for (const message of ["家里有鸡翅但没有可乐", "只有鸡翅", "没买可乐，鸡翅怎么做"]) {
  assert.deepEqual(
    choose(message).candidates.map((r) => r.title),
    ["香煎鸡翅"],
  );
}
assert.deepEqual(
  choose("只有鸡翅和可乐").candidates.map((r) => r.title),
  ["可乐鸡翅"],
);
assert.deepEqual(
  choose("有鸡蛋和西红柿，没买面条").candidates.map((r) => r.title),
  ["番茄炒蛋"],
);
const time = choose("20 分钟、不辣、鸡肉");
assert.deepEqual(time.candidates, []);
assert.equal(time.fallback.nextMinutes, 30);
const adjusted = choose("改成 30 分钟", ["20 分钟、不辣、鸡肉，三人吃"]);
assert.deepEqual(
  adjusted.candidates.map((r) => r.slug),
  ["pan-fried-chicken-wings"],
);
assert.equal(adjusted.fallback.servings, 3);
const avoid = choose("换一道，20 分钟内", ["海鲜过敏，我想要蛋奶素"]);
assert.ok(
  avoid.candidates.length &&
    avoid.candidates.every((r) => !r.allergens.some((a) => ["贝类", "鱼类", "甲壳类"].includes(a)) && !r.babyAge),
);
assert.deepEqual(
  choose("想吃鱼香肉丝").candidates.map((r) => r.slug),
  ["fish-fragrant-pork"],
);
assert.deepEqual(choose("宝宝辅食").candidates, []);
assert.ok(choose("7 个月的宝宝餐").candidates.every((r) => r.babyAge && r.babyAge.min <= 7 && r.babyAge.max >= 7));
assert.deepEqual(
  choose("鸡蛋番茄，20分钟不辣").candidates.map((r) => r.title),
  ["番茄炒蛋", "番茄鸡蛋面"],
);
const more = selectRecipes(
  {
    message: "换一道",
    previousSlugs: ["tomato-scrambled-eggs"],
    history: [{ role: "user", content: "两人，鸡蛋番茄，20分钟不辣，不吃海鲜" }],
  },
  recipes,
);
assert.deepEqual(
  more.candidates.map((r) => r.title),
  ["番茄鸡蛋面"],
);
assert.equal(more.fallback.servings, 2);
const allergy = choose("我对鸡蛋和虾过敏");
const afterSeveralTurns = selectRecipes(
  {
    message: "想吃番茄炒蛋",
    history: ["两人", "清淡", "30分钟"].map((content) => ({ role: "user", content })),
    excludedSlugs: allergy.fallback.excludedSlugs,
  },
  recipes,
);
assert.deepEqual(afterSeveralTurns.candidates, []);
assert.ok(afterSeveralTurns.fallback.excludedSlugs?.includes("tomato-scrambled-eggs"));
assert.ok(choose("想吃番茄炒蛋").candidates.length);
assert.ok(choose("三人，番茄、鸡蛋，15分钟").fallback.recommendations[0].portions?.includes("蛋液约 225g"));
assert.deepEqual(
  selectRecipes(
    {
      message: "两人，鸡蛋番茄，15分钟内",
      previousSlugs: ["tomato-scrambled-eggs"],
      history: [],
    },
    recipes,
  ).candidates.map((r) => r.title),
  ["番茄炒蛋"],
);
assert.ok(choose("鸡蛋番茄土豆").partial);
assert.ok(choose("不要猪肉，给我选菜").candidates.every((r) => !recipeConflicts(r, "不吃猪肉")));
assert.ok(assessHealthRisk("我现在胸痛").emergency);

assert.equal(minutesRequested("一个半小时"), 90);
assert.equal(minutesRequested("晚饭只有十五分钟"), 15);
assert.equal(minutesRequested("之前二十分钟，现在不限时间"), 0);
assert.equal(minutesRequested("一小时二十五分钟"), 85);
assert.equal(choose("八个月宝宝吃什么").candidates.length, 2);
assert.ok(choose("7个月宝宝能吃什么").candidates.every((r) => r.babyAge));
assert.equal(choose("10人吃饭").fallback.servings, undefined);
assert.equal(choose("十人吃饭").candidates.length, 0);
assert.deepEqual(
  choose("只有番茄和鸡蛋").candidates.map((r) => r.title),
  ["番茄炒蛋"],
);
assert.equal(choose("只有豆芽").candidates.length, 0);
assert.equal(choose("只有微波炉").candidates.length, 0);
assert.deepEqual(
  choose("只有电饭锅").candidates.map((r) => r.title),
  ["电饭煲鸡腿饭"],
);
assert.equal(choose("对虾仁过敏，晚餐想吃虾").candidates.length, 0);
assert.equal(choose("我对鸡蛋和虾仁都过敏，能炒鸡蛋吗？").candidates.length, 0);
assert.equal(choose("不吃羊肉和猪肉，三人").fallback.servings, 3);
for (const [query, match] of [
  ["来碗热汤", /汤$/],
  ["煮粥", /粥$/],
] as const) {
  const results = choose(query).candidates;
  assert.ok(results.length && results.every((r) => match.test(r.title)));
}
assert.ok(choose("想吃辣一点").candidates.every((r) => r.spiceLevel > 0));
assert.ok(choose("别太辣").candidates.every((r) => r.spiceLevel <= 1));
assert.ok(choose("想要甜点").candidates.every((r) => r.category === "甜点"));
assert.ok(!choose("十分钟内").candidates.some((r) => r.prepMinutes + r.cookMinutes > 10));

console.log("✓ AI 输入边界、紧急分流、过敏原过滤和提示词安全约束通过校验。");
