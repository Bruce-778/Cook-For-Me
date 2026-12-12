import type { Recipe, RecipeStep } from "./recipes";

// 下面的数字是用户看到的步骤编号（从 1 开始）。单次用料放在首次备料时，
// 回锅或上桌不重复扣量。分次添加的调味料独立标注，校验脚本核对合计。
const marinade = { 生抽: { 1: 5, 2: 10 }, 食用油: { 3: 15, 4: 10 } };
const split: Record<string, Record<string, Record<number, number>>> = {
  "pepper-pork": marinade,
  "fish-fragrant-pork": { ...marinade, 玉米淀粉: { 1: 5, 2: 5 } },
  "kung-pao-chicken": { ...marinade, 玉米淀粉: { 1: 5, 2: 5 } },
  "sweet-sour-pork": { 食盐: { 1: 1, 4: 1 }, 生抽: { 1: 5, 4: 5 } },
  "black-pepper-beef": { ...marinade, 生抽: { 1: 5, 2: 7 }, 清水: { 1: 20, 2: 20 }, 玉米淀粉: { 1: 5, 2: 3 } },
  "beijing-sauce-pork": { 食用油: { 3: 20, 4: 5 } },
  "moo-shu-pork": { 食用油: { 2: 10, 4: 15 }, 生抽: { 1: 5, 5: 10 } },
  "garlic-sprout-pork": { ...marinade, 生抽: { 1: 5, 5: 10 } },
  "steamed-fish": { 姜: { 2: 10, 4: 10 }, 大葱: { 2: 15, 4: 15 } },
  "garlic-scallops": { 蒜: { 2: 17.5, 3: 17.5 } },
  "braised-hairtail": { 料酒: { 1: 10, 3: 10 } },
  "steamed-cod": { 姜: { 2: 7.5, 4: 7.5 } },
  "garlic-broccoli": { 食盐: { 2: 1, 5: 1 } },
  "home-style-tofu": { 清水: { 4: 150, 5: 30 } },
  "mapo-tofu": { 清水: { 4: 200, 5: 20 }, 食盐: { 1: 1, 6: 1 } },
  "braised-eggplant": { 食盐: { 1: 1, 2: 1 } },
  "tomato-zucchini": { 食盐: { 3: 1, 5: 1 } },
  "cucumber-salad": { 食盐: { 2: 1, 3: 1 } },
  "egg-fried-rice": { 食用油: { 2: 10, 3: 10 } },
  "tomato-egg-noodles": { 食用油: { 1: 8, 2: 7 } },
  "scallion-pancake": { 食用油: { 3: 15, 5: 20 } },
  "tomato-tofu-soup": { 食盐: { 2: 1, 5: 1 } },
  "sichuan-boiled-pork": { 食盐: { 2: 1, 5: 2 }, 食用油: { 2: 10, 3: 10, 6: 15 }, 蒜: { 3: 10, 5: 10 } },
  "pickled-cabbage-fish": { 料酒: { 1: 10, 2: 5 }, 食盐: { 1: 1, 4: 2 }, 白胡椒粉: { 1: 1, 4: 1 }, 蒜: { 3: 10, 7: 10 }, 食用油: { 2: 15, 7: 10 } },
  "di-san-xian": { 食用油: { 2: 15, 3: 15, 4: 5 } },
  "fish-fragrant-eggplant": { 食用油: { 3: 20, 4: 5 } },
  "preserved-egg-pork-porridge": { 皮蛋: { 4: 1, 6: 1 }, 食盐: { 3: 1, 6: 2 } },
  "chive-pockets": { 食用油: { 2: 10, 5: 8, 6: 7 } },
  "hunan-stir-fried-pork": { 食用油: { 1: 5, 3: 5, 6: 5 } },
  "sweet-sour-spare-ribs": { 清水: { 1: 800, 4: 400 }, 香醋: { 4: 25, 6: 15 } },
};

export function allocateStepPortions(recipe: Recipe): RecipeStep[] {
  if (recipe.editorialStatus === "reviewed") return recipe.steps;
  const amounts = recipe.steps.map(s => ({ ...s.ingredientAmounts }));
  for (const { name, amount } of recipe.ingredients) {
    if (amounts.some(step => step[name] !== undefined)) continue;
    const portions = split[recipe.slug]?.[name];
    if (portions) {
      for (const [number, portion] of Object.entries(portions)) {
        amounts[Number(number) - 1][name] = portion;
      }
    } else {
      const index = recipe.steps.findIndex(s => s.ingredients.includes(name));
      if (index !== -1) amounts[index][name] = amount;
    }
  }
  return recipe.steps.map((step, index) => ({
    ...step, ingredientAmounts: amounts[index], oilAmountMl: amounts[index]["食用油"],
  }));
}
