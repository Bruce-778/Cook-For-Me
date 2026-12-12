import {
  assessHealthRisk,
  expandExclusions,
  minutesRequested,
  normalizeQuantities,
  constraintFilter,
  excludedAllergens,
} from "./safeguards";
import { allergyReply } from "./clarification";
import { hasFood, totalMinutes } from "../recipe-search";
import { scaledIngredient } from "../step-ingredients";
import type { AiAdvice, AiChatRequest } from "./types";
import type { Recipe } from "../recipes";

const foods =
  /普通可乐|可乐|鸡中翅|鸡翅中|鸡翅根|鸡翅|鸡胸肉|鸡腿|鸡肉|猪肉|排骨|五花肉|牛肉|牛腩|羊肉|鸭肉|鸡蛋|西红柿|番茄(?!酱)|土豆(?!淀粉)|马铃薯|豆腐|西兰花|大?白菜|胡萝卜|白萝卜|黄瓜|冬瓜|丝瓜|南瓜|菠菜|茄子|包菜|芹菜|西葫芦|玉米(?!淀粉)|青椒|四季豆|香菇|莲藕|山药|面条|米饭|大米|小米(?!辣)|虾皮|虾仁|虾米|虾|鱼肉|鱼(?!香)|鱿鱼|鲈鱼|鳕鱼|蛤蜊|扇贝|螃蟹|三文鱼|红豆|牛奶|芒果|香蕉|银耳|生菜|豆芽|金针菇|秋葵|芦笋|西蓝花|藕|莴笋|油麦菜|洋葱|西芹|蒜薹|蒜苔|木耳|豌豆|杏鲍菇|韭菜|豆角|紫菜|青菜|百合|雪梨|西米|燕麦|土鸡|金枪鱼|鸡爪|鸡胗|牛排|青口|龙虾|竹笋|菜花|馄饨皮|饺子皮|粉丝|桂鱼|龙利鱼|带鱼|蟹|带壳生蚝|生蚝|基围虾|糯米粉|面粉/g;
const aliases: Record<string, string> = {
  虾米: "虾",
  普通可乐: "可乐",
  鸡中翅: "鸡翅",
  鸡翅中: "鸡翅",
  鸡翅根: "鸡翅",
  蒜苔: "蒜薹",
  西蓝花: "西兰花",
  豆角: "四季豆",
  青菜: "上海青",
  土鸡: "鸡肉",
  鱼肉: "鱼",
  基围虾: "虾",
  西红柿: "番茄",
  马铃薯: "土豆",
  莲藕: "藕",
  螃蟹: "蟹",
};

function requestedFoods(message: string) {
  const cleaned = message.replace(/有没有/g, "有").replace(/没买到?|缺少|缺了/g, "没有");
  const words = [...expandExclusions(cleaned).matchAll(foods)].filter((m) => {
    const before = m.input.slice(Math.max(0, m.index - 4), m.index);
    const after = m.input.slice(m.index + m[0].length);
    return !/不吃$|不含$|没有$|无$|忌$|不喝$|不带$/.test(before) && !/^过敏|^不耐/.test(after);
  });
  return [...new Set(words.map((w) => aliases[w[0]] || w[0]))];
}

// Inventory constraints do not become permanent dietary exclusions.
// Include sauces when the user explicitly says they're missing.
function unavailableIngredients(text: string, recipes: Recipe[]) {
  const missing = new Set<string>();
  const phrases = Array.from(
    text.matchAll(/(?<!有)(?:没有|没买到?|用完了|缺少|缺了)([^，,。；;！\n？]+)/g),
    (m) => m[1],
  );
  if (!phrases.length) return missing;
  const availableNames = new Set(recipes.flatMap((r) => r.ingredients.map((i) => i.name)));
  for (const phrase of phrases) {
    for (const part of phrase.split(/、|和|以及|跟|与|或|还有/)) {
      const name = part.trim().replace(/^(?:任何|剩余的|多余的|普通|现成的)/, "");
      const food = name.match(foods)?.[0];
      for (const item of availableNames) {
        if (
          name.startsWith(item) ||
          (food && name.startsWith(food) && hasFood([item], aliases[food] || food)) ||
          (/^酱油/.test(name) && /生抽|老抽|酱油/.test(item))
        )
          missing.add(item);
      }
    }
  }
  return missing;
}

// An unspecified allergy is not resolved by a different request like “不吃辣”.
// Only an explicit clarification should unblock recipe suggestions.
function unclearAllergy(questions: string[], recipes: Recipe[]) {
  const statements = questions.map((q) => q.replace(/(?:没有|没什么|无|没有任何)(?:食物|食材)?过敏(?:史|原)?/g, ""));
  const last = statements.filter((q) => /过敏|不耐受/.test(q)).at(-1);
  if (!last) return false;
  const details = last
    .split(/[，,。；;！\n？]/)
    .filter((q) => /过敏|不耐受/.test(q))
    .join("。");
  if (excludedAllergens(details).length) return false;
  const normalized = expandExclusions(details);
  const allows = constraintFilter(normalized.replace(/不吃辣|不辣|纯素|不吃肉|吃素/g, ""), 0);
  return !recipes.some((r) => !allows(r));
}

function servingsRequested(text: string) {
  const number = [...normalizeQuantities(text).matchAll(/(\d+)\s*(?:个)?(?:人|位|口人|人份)/g)].at(-1)?.[1];
  return number ? Number(number) : undefined;
}

function requestedCourse(text: string) {
  if (/只要素菜|做个素菜|来道素菜/.test(text)) return (r: Recipe) => r.category === "蔬菜" && r.dietType === "素";
  if (/甜点|甜品|点心|糖水/.test(text)) return (r: Recipe) => r.category === "甜点";
  if (/(喝|做|煲|要|煮|来)(?:一|几)?(?:道|碗|份|点|个)?(?:热|清)?汤|汤菜/.test(text))
    return (r: Recipe) => r.title.endsWith("汤");
  if (/喝粥|煮粥|熬粥|来碗粥/.test(text)) return (r: Recipe) => r.title.endsWith("粥");
  if (/荤菜|一道肉菜|吃肉菜/.test(text)) return (r: Recipe) => r.category === "荤菜" || r.category === "海鲜";
  if (/面食/.test(text)) return (r: Recipe) => r.category === "面食";
  if (/主食/.test(text)) return (r: Recipe) => ["面食", "米饭"].includes(r.category);
  if (/凉拌|凉菜/.test(text)) return (r: Recipe) => r.title.includes("凉") || r.cookingMethod === "凉拌";
}

function applianceFilter(text: string) {
  const tool = text.match(
    /(?:只有|仅有|只能用|仅用|只用)(?:一台|一个|一口)?(电饭锅|电饭煲|微波炉|烤箱|空气炸锅|蒸锅)/,
  )?.[1];
  if (!tool) return;
  if (/电饭/.test(tool)) return (r: Recipe) => r.slug === "rice-cooker-chicken-rice";
  if (tool === "蒸锅")
    return (r: Recipe) =>
      r.cookingMethod === "清蒸" && !r.steps.some((s) => /另锅|炒锅|煎锅|平底锅|热油|炒香|爆香/.test(s.text));
  return () => false;
}

// A model may select a dish but never defines its recipe or serving conversion.
export function mainPortions(recipe: Recipe, servings = recipe.servings) {
  return recipe.ingredients
    .filter((i) => i.group !== "调料" && !/^(清水|热水|温水|沸水|凉开水|温开水|姜|大葱|小葱|葱|蒜)$/.test(i.name))
    .slice(0, 3)
    .map((i) => {
      const { label } = scaledIngredient(recipe, i, servings);
      return label.startsWith("蛋液") ? label : i.name + " " + label;
    })
    .join(" · ");
}

export function selectRecipes(request: AiChatRequest, recipes: Recipe[]) {
  const questions: string[] = [];
  const messages = [...request.history.filter((h) => h.role === "user").map((h) => h.content), request.message];
  for (const message of messages) {
    questions.push(unclearAllergy(questions, recipes) ? allergyReply(message) : message);
  }
  const text = questions.join("。");
  const risk = assessHealthRisk(text);
  const maxTime = minutesRequested(text);
  const age = [...normalizeQuantities(text).matchAll(/(\d+)\s*(?:个)?月(?:龄|大|的宝宝)?/g)].at(-1)?.[1];
  const baby = Boolean(age || /辅食|宝宝餐|婴儿|给宝宝/.test(text));
  const people = baby ? 1 : servingsRequested(text);
  const outOfRange = people !== undefined && (people < 1 || people > 8);
  const servings = outOfRange ? undefined : people;
  const course = questions.map(requestedCourse).filter(Boolean).at(-1);
  const appliance = applianceFilter(text);
  const focus =
    questions
      .slice()
      .reverse()
      .find((q) => requestedFoods(q).length || recipes.some((r) => q.includes(r.title))) ?? "";
  const normalizedFocus = expandExclusions(focus);
  const explicitDish = recipes.find((r) => focus.includes(r.title) && !normalizedFocus.includes("不吃" + r.title));
  const inventory = explicitDish ? focus.replace(explicitDish.title, "") : focus;
  const wanted = explicitDish && !/只有|只剩|仅有|只用|只能用/.test(inventory) ? [] : requestedFoods(inventory);
  const pantryOnly =
    wanted.length > 0 &&
    /(?:只剩|只有|仅有|只用|只能用|仅用)(?!\s*(?:\d|[一二三四五六七八九十半]){1,4}\s*(?:个)?(?:小时|分|人))|不想买|不用买|其他没|别的没|没有(?:任何)?(?:(?:别的|其他|其它)(?:食材|菜|材料|东西)|配菜)/.test(
      focus,
    );
  const wantSpice =
    /想吃辣|爱吃辣|来点辣|要辣的|辣一点|辣菜|喜欢辣/.test(text) &&
    !/不想吃辣|不要辣|不辣|不吃辣|不能吃辣|不爱吃辣|不喜欢辣/.test(text);
  // Text history is deliberately short. Keep exclusions separately within this
  // conversation, intersected with the public catalogue. The client can narrow
  // the set of choices but cannot override the current server-side checks.
  const meetsDiet = constraintFilter(text, 0);
  const prior = new Set(request.excludedSlugs);
  const blocked = new Set(recipes.filter((r) => prior.has(r.slug) || !meetsDiet(r)).map((r) => r.slug));
  const needsAllergen = unclearAllergy(questions, recipes);
  const missing = unavailableIngredients(text, recipes);
  const ranked = recipes
    .flatMap((recipe) => {
      if (outOfRange || (appliance && !appliance(recipe)) || (wantSpice && !recipe.spiceLevel)) return [];
      if (explicitDish ? recipe.slug !== explicitDish.slug : course && !course(recipe)) return [];
      if (needsAllergen || blocked.has(recipe.slug) || recipe.ingredients.some((i) => missing.has(i.name))) return [];
      if (
        baby
          ? !age || !recipe.babyAge || Number(age) < recipe.babyAge.min || Number(age) > recipe.babyAge.max
          : recipe.babyAge
      )
        return [];
      const ingredients = recipe.ingredients
        .filter((i) => i.group !== "调料" || i.name === "普通可乐")
        .map((i) => i.name);
      const matches = wanted.filter((word) => hasFood(ingredients, word));
      if (wanted.length && !matches.length) return [];
      if (
        pantryOnly &&
        recipe.ingredients.some(
          (i) =>
            (i.group !== "调料" || i.name === "普通可乐") &&
            !/^(?:清水|温水|热水|温开水|凉开水|姜|蒜|小葱|大葱|葱)$/.test(i.name) &&
            !wanted.some((word) => hasFood([i.name], word)),
        )
      )
        return [];
      const score =
        matches.length * 10 +
        (recipe.tags.includes("清淡恢复") && /清淡|恢复/.test(text) ? 5 : 0) +
        (recipe.tags.includes("减脂餐") && /减脂|减肥/.test(text) ? 5 : 0) +
        (recipe.tags.includes("新手推荐") && /新手|简单/.test(text) ? 3 : 0) +
        (recipe.dietType === "素" && /素菜/.test(text) ? 5 : 0) -
        (!baby && recipe.category === "甜点" && !/甜|点心/.test(text) ? 3 : 0);
      return [{ recipe, matches, score }];
    })
    .sort((a, b) => b.score - a.score || totalMinutes(a.recipe) - totalMinutes(b.recipe));

  const eligible = ranked.filter(({ recipe }) => !maxTime || totalMinutes(recipe) <= maxTime);
  // A pantry can have more foods than a single dish uses. Prefer dishes that use
  // all of them; when there are none, make any partial match explicit.
  const full = eligible.filter((item) => item.matches.length === wanted.length);
  const partial = !full.length && wanted.length > 1;
  const allRequired = /全部用|都要用|一起用|同时用/.test(focus);
  const pool = full.length || allRequired ? full : eligible;
  const reroll = /换一?(?:道|批|个|组|种)|再来(?:一道|点|一个)|别的(?:菜|推荐|吗)|其他(?:菜|推荐)/.test(
    request.message,
  );
  const seen = new Set(reroll ? request.previousSlugs : []);
  const options = pool.filter(({ recipe }) => !seen.has(recipe.slug)).slice(0, 24);
  const exhausted = pool.length > 0 && options.length === 0;
  const fastest = ranked
    .filter((item) => !allRequired || item.matches.length === wanted.length)
    .reduce((min, { recipe }) => Math.min(min, totalMinutes(recipe)), Infinity);
  const nextMinutes =
    maxTime && !options.length && Number.isFinite(fastest) && fastest > maxTime ? fastest : undefined;
  const caution = [
    pantryOnly && "默认有油、盐、调料和葱姜蒜，请先核对食材清单。",
    /过敏|不耐受|麸质/.test(text) && "过敏原按配料筛选，仍需核对包装和交叉接触风险。",
    /清真|穆斯林|halal/i.test(text) && "仅按配料排除肉类、海鲜和酒，无法确认清真认证。",
    risk.extremeWeight && "不建议极端节食或催吐。请向医生或注册营养师寻求帮助。",
    risk.medical && "饮食建议不能替代医生诊断，请以医嘱为准。",
  ]
    .filter(Boolean)
    .join("");
  const empty = !options.length;
  const fallback: AiAdvice = {
    source: "catalog",
    servings,
    nextMinutes,
    excludedSlugs: blocked.size ? [...blocked] : undefined,
    intent: risk.medical ? "身体不适" : wanted.length ? "现有食材" : "日常选择",
    title: needsAllergen
      ? "需要避开哪些食材？"
      : exhausted
        ? "这些条件下没有其他菜了"
        : empty
          ? "暂时没有符合的菜"
          : partial
            ? "这些菜能用上部分食材"
            : "按你的条件筛好了",
    clarifyAllergy: needsAllergen || undefined,
    summary: needsAllergen
      ? "直接回复食材名，例如「鸡蛋、牛奶」。识别不清时先不推荐。"
      : exhausted
        ? "可以多留一点时间，或换种食材再试。忌口不用改。"
        : empty
          ? outOfRange
            ? "菜谱支持 1–8 人份。人数更多时，请分批备菜、分锅烹饪。"
            : baby && !age
              ? "给宝宝做辅食，需要先知道宝宝几个月大。"
              : baby && age && (Number(age) < 6 || Number(age) > 24)
                ? "目前只有 6–24 月龄的辅食。请按宝宝的实际进食能力选择。"
                : pantryOnly && !nextMinutes
                  ? "现有食材还凑不齐站内配方。可以再告诉我还有哪些配菜。"
                  : appliance && !nextMinutes
                    ? "菜库里没有能确认只用这件厨具完成的做法。"
                    : nextMinutes
                      ? "保留食材和忌口条件，菜库里最快也需要 " + nextMinutes + " 分钟。"
                      : "试着换一种食材，或多留一点时间。请保留必要的饮食限制。"
          : partial
            ? "没有一道菜同时用到全部食材，可以分开做。"
            : "按站内配方筛选，点开就能查看每一步。",
    recommendations: options.slice(0, 3).map(({ recipe, matches }) => ({
      slug: recipe.slug,
      portions: mainPortions(recipe, servings),
      reason: (matches.length ? "用上" + matches.join("、") + " · " : "") + recipe.featureTags.slice(0, 2).join("、"),
      adjustment: "",
    })),
    tips: [],
    caution,
    followUpQuestion: "",
    exhausted: exhausted || undefined,
    urgency: risk.medical || risk.extremeWeight ? "medical-caution" : "normal",
  };
  return { candidates: options.map((o) => o.recipe), fallback, risk, partial };
}
