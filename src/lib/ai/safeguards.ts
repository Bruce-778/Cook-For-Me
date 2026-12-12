import type { AiAdvice } from "@/lib/ai/types";
import type { Recipe } from "@/lib/recipes";
import { isMeatOrSeafood, meatGroups } from "@/lib/food-metadata";

const EMERGENCY_PATTERN =
  /呼吸困难|喘不上气|失去意识|昏迷|抽搐|胸痛|胸口剧痛|意识不清|无法呼吸|呼吸不了|嘴唇肿胀|嘴唇发紫|大量出血|呕血|便血|黑便|严重过敏|喉咙肿|吞咽困难|自杀|不想活|轻生/;
const MEDICAL_PATTERN =
  /生病|孕期|备孕|用药|服药|慢性病|发烧|高烧|腹泻|呕吐|胃痛|肚子痛|糖尿病|高血压|肾病|肝病|痛风|孕妇|怀孕|哺乳|术后|化疗|过敏|不耐受|乳糖不耐|胆囊|胰腺|冠心病|进食障碍|厌食|暴食/;
const EXTREME_WEIGHT_PATTERN = /一周瘦|快速瘦|不吃饭|断食|一天只吃|催吐|减肥药|瘦十斤|极低热量/;

export function assessHealthRisk(message: string) {
  const withoutNegations = message.replace(/(?:没有|没什么|无|没有任何)(?:食物|食材)?过敏(?:史|原)?/g, "");
  return {
    emergency: EMERGENCY_PATTERN.test(message),
    medical: MEDICAL_PATTERN.test(withoutNegations),
    extremeWeight: EXTREME_WEIGHT_PATTERN.test(message),
  };
}

export function emergencyAdvice(): AiAdvice {
  return {
    source: "safety",
    intent: "身体不适",
    title: "先处理紧急情况，暂时不要靠食物解决",
    summary:
      "你描述的情况可能需要立即获得专业帮助。请马上联系当地急救电话或尽快前往急诊；如果身边有人，请让对方陪同并告知你的症状。",
    recommendations: [],
    tips: ["不要独自驾车前往医院", "不要因为等待回复而延误求助", "意识不清或吞咽困难时不要强行喂水喂食"],
    caution: "本站不能进行诊断或替代医生。若你在中国大陆，可拨打 120；其他地区请联系当地急救服务。",
    followUpQuestion: "等你处于安全状态后，再告诉我医生给出的饮食要求，我可以帮你从站内筛选合适菜谱。",
    urgency: "emergency",
  };
}

const ALLERGEN_TERMS: Array<[RegExp, string[]]> = [
  [/蛋过敏|蛋类过敏|蛋白过敏|蛋清过敏|蛋黄过敏|(?:鸡蛋|蛋类)不耐受|(?:不吃|不要|不能吃|忌)(?:鸡)?蛋/, ["蛋"]],
  [
    /牛奶过敏|奶过敏|乳制品过敏|奶制品过敏|乳糖不耐|(?:牛奶|奶|乳制品|奶制品)不耐受|(?:不喝|不吃|不要|不能喝|不能吃|忌)(?:牛)?奶|(?:不吃|不要|不能吃|忌)(?:乳制品|奶制品)/,
    ["奶"],
  ],
  [/花生(?:油|酱|米)?过敏|坚果过敏|花生不耐受|坚果不耐受|(?:不吃|不要|不能吃|忌)(?:花生|坚果)/, ["花生", "坚果"]],
  [/海鲜过敏|海鲜禁忌|海鲜不耐受|(?:不吃|不要|不能吃|忌)海鲜/, ["甲壳类", "鱼类", "贝类"]],
  [
    /甲壳类过敏|虾(?:仁|皮|米|类|肉)?过敏|蟹(?:肉|类)?过敏|(?:不吃|不要|不能吃|忌)(?:甲壳类|大虾|鲜虾|虾|螃蟹|蟹)/,
    ["甲壳类"],
  ],
  [/(?:贝类|蚝油|蚝|蛤蜊|扇贝|鱿鱼|牡蛎)过敏|(?:不吃|不要|不能吃|忌)(?:贝类|生蚝|蚝|扇贝|蛤蜊|鱿鱼|牡蛎)/, ["贝类"]],
  [/(?:芝麻|芝麻油|香油|芝麻酱)过敏|(?:不吃|不要|不能吃|忌)芝麻/, ["芝麻"]],
  [/(?<!鱿)鱼(?:肉)?过敏|鱼类过敏|鱼类不耐受|(?:不吃|不要|不能吃|忌)鱼/, ["鱼类"]],
  [/大豆过敏|黄豆过敏|豆制品过敏|豆腐过敏|豆浆过敏|(?:不吃|不要|不能吃|忌)(?:豆|黄豆|大豆)|酱油过敏/, ["大豆"]],
  [
    /麸质过敏|小麦过敏|面粉过敏|麸质不耐受|小麦不耐受|乳糜泻|无麸质|麸质限制|(?:不吃|不要|不能吃|忌)(?:麸质|小麦)/,
    ["麸质"],
  ],
];

// Expand grouped exclusions, e.g. “不吃虾和鸡蛋” and “对牛奶、花生过敏”.
// A new sentence is deliberately not included in the same list.
export function expandExclusions(message: string) {
  return message
    .replace(/[ \t]+/g, "")
    .replace(/(?:没有|无|没有任何)(?:食物|食材)?过敏(?:史|原)?/g, "")
    .replace(/不耐受(?=牛奶|鸡蛋|虾|蟹|微量|小麦|麸质|乳制品|豆制品)/g, "不吃")
    .replace(/虾子|虾仔|虾类|虾肉/g, "虾")
    .replace(/螃蟹|蟹类|蟹肉/g, "蟹")
    .replace(/花生制品/g, "花生")
    .replace(/牛奶蛋白|乳蛋白/g, "牛奶")
    .replace(/西红柿|蕃茄/g, "番茄")
    .replace(/马铃薯|洋芋/g, "土豆")
    .replace(
      /(?:有点|有些|会|容易|也|都|均|有|有严重的|严重|会有|有轻微的|有轻微|轻微|有点儿|一吃就|吃了就|吃了会|比较)过敏/g,
      "过敏",
    )
    .replace(/(?:过敏原|过敏食材)(?:是|为)/g, "过敏原：")
    .replace(/(?:过敏原|过敏食材|过敏)[:：]/g, "不吃")
    .replace(
      /(?:忌口[:：]?|不能碰|不爱吃|不可以放|不能放|不喜欢吃|不能食用|不想吃|不能有|不可以吃|不要放|别放|去掉|不加|不放|不含|没法吃|避开|避免吃|不能吃|不要吃|不要|不吃|忌)([^，,。！；;？\n]+)/g,
      (_, list: string) =>
        list
          .split(/、|和|以及|跟|与|或|\/|还有|及|也不能吃/)
          .map((word) => "不吃" + word.replace(/^(?:也?不吃|也?不要|也?不能吃)/, ""))
          .join("、"),
    )
    .replace(/(?:^|(?<=[，,。！；;？\n]))([^，,。！；;？\n]+?)(?:过敏|不耐受)/g, (_, list: string) =>
      list
        .split(/、|和|以及|跟|与|或|\/|还有|及|也不能吃/)
        .map((word) => word.replace(/(?:都|也|均)$/, "") + "过敏")
        .join("、"),
    );
}

function allergensIn(normalized: string) {
  return [...new Set(ALLERGEN_TERMS.flatMap(([pattern, allergens]) => (pattern.test(normalized) ? allergens : [])))];
}

export function excludedAllergens(message: string) {
  return allergensIn(expandExclusions(message));
}

export function recipeConflicts(recipe: Recipe, message: string) {
  const normalized = expandExclusions(message);
  return conflictsWith(recipe, normalized, allergensIn(normalized));
}

function conflictsWith(recipe: Recipe, normalized: string, allergens: string[]) {
  if (allergens.some((a) => recipe.allergens.includes(a))) return true;
  for (const [meat, pattern] of Object.entries(meatGroups)) {
    if (
      (normalized.includes("不吃" + meat) ||
        normalized.includes(meat + "过敏") ||
        normalized.includes("不吃" + meat[0] + "类")) &&
      recipe.ingredients.some((i) => pattern.test(i.name))
    )
      return true;
  }
  return recipe.ingredients.some(({ name }) => {
    const words = [
      name,
      name.replace(/^(?:全脂|鲜|干|熟|嫩|普通)/, ""),
      ...[
        "葱",
        "蒜",
        "姜",
        "酱油",
        "蚝油",
        "辣椒",
        "油",
        "糖",
        "酒",
        "米酒",
        "米醋",
        "芝麻",
        "花椒",
        "香菜",
        "黄瓜",
        "蘑菇",
        "香菇",
        "花生",
        "洋葱",
        "胡萝卜",
        "土豆",
        "番茄",
        "豆腐",
        "鸡翅",
        "茄子",
        "芒果",
        "香蕉",
        "可乐",
        "淀粉",
        "醋",
        "牛奶",
      ].filter((w) => name.includes(w)),
    ];
    return words.some((w) => normalized.includes("不吃" + w) || normalized.includes(w + "过敏"));
  });
}

// Convert quantities only before units, leaving dish names (三杯鸡、地三鲜) intact.
export function normalizeQuantities(message: string) {
  const digit = (v: string) => "零一二三四五六七八九".indexOf(v);
  return message
    .normalize("NFKC")
    .replaceAll("两", "二")
    .replace(/[零一二三四五六七八九十]{1,3}(?=\s*(?:个半|个|口|位)?(?:人|月|分钟|小时|分内|位))/g, (word) => {
      if (!word.includes("十")) return word.split("").map(digit).join("");
      const [a, b] = word.split("十");
      return String((a ? digit(a) : 1) * 10 + (b ? digit(b) : 0));
    });
}

export function minutesRequested(message: string) {
  const normalized = normalizeQuantities(message)
    .replace(/(\d+)\s*(?:个)?半小时/g, (_, n) => Number(n) * 60 + 30 + "分钟")
    .replace(/半(?:个)?小时/g, "30分钟")
    .replace(/一刻钟/g, "15分钟")
    .replace(/(\d+)\s*(?:个)?小时\s*(\d+)\s*分(?:钟)?/g, (_, h, m) => Number(h) * 60 + Number(m) + "分钟");
  const match = [
    ...normalized.matchAll(/(\d{1,4}(?:\.\d+)?)\s*(?:个)?(分钟|分内|小时|min)|不限时(?:间)?|时间不限/gi),
  ].at(-1);
  return match?.[1] ? Number(match[1]) * (match[2] === "小时" ? 60 : 1) : 0;
}

export function recipeMatchesConstraints(recipe: Recipe, message: string, maxMinutes = minutesRequested(message)) {
  return constraintFilter(message, maxMinutes)(recipe);
}

// Normalize a conversation once rather than once per recipe in the catalogue.
export function constraintFilter(message: string, maxMinutes = minutesRequested(message)) {
  const normalized = expandExclusions(message);
  const allergens = allergensIn(normalized);
  return (recipe: Recipe) => {
    if (conflictsWith(recipe, normalized, allergens)) return false;
    if (/(?:纯素|严格素食|纯植物|vegan)/i.test(message) && recipe.dietType !== "素") return false;
    if (
      /(?:素食|吃素|蛋奶素|素菜|不吃肉|不吃荤|不要肉|vegetarian)/i.test(normalized) &&
      recipe.ingredients.some((i) => isMeatOrSeafood(i.name))
    )
      return false;
    // Packaged meat and fermented sauces cannot be certified from a recipe.
    if (
      /清真|穆斯林|halal/i.test(message) &&
      recipe.ingredients.some((i) => isMeatOrSeafood(i.name) || /酒|酒酿/.test(i.name))
    )
      return false;
    if (maxMinutes && recipe.prepMinutes + recipe.activeMinutes + recipe.waitMinutes > maxMinutes) return false;
    if (/不要太辣|别太辣|微辣|少辣|不太辣/.test(message) && recipe.spiceLevel > 1) return false;
    if (
      /不辣|不吃辣|不要辣|不能吃辣|不能辣|别辣|忌辣|无辣|免辣|不爱吃辣|不喜欢辣/.test(normalized) &&
      (recipe.spiceLevel > 0 || recipe.ingredients.some((i) => /辣椒|小米辣|泡椒|郫县豆瓣|二荆条/.test(i.name)))
    )
      return false;
    return true;
  };
}
