import assert from "node:assert/strict";
import { recipes as catalog, publicRecipes as recipes, type Recipe } from "../src/lib/recipes";
import { recipeChart, charts } from "../src/lib/recipe-charts";
import { excluded, type MenuResult } from "../src/lib/blindbox";

const origin = process.env.LOCAL_BASE_URL ?? "http://localhost:3001";
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname), "此冒烟测试仅允许本地地址");

async function request(path: string, expected = 200, body?: unknown) {
  const response = await fetch(new URL(path, origin), {
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
    ...(body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  assert.equal(response.status, expected, `${path} HTTP 状态`);
  return response;
}

async function main() {
  for (const path of ["/", "/discover", "/favorites", "/ranking", "/blindbox", "/assistant"]) await request(path);
  for (const by of ["time", "easy", "few"] as const) {
    const chart = await (await request("/ranking?by=" + by)).text();
    const expected = recipeChart(recipes, [], by).list;
    assert.ok(chart.includes(charts[by].note));
    assert.deepEqual(
      Array.from(chart.matchAll(/href="\/recipes\/([a-z0-9-]+)\?from=%2Franking%3Fby%3D[a-z]+"/g), (m) => m[1]),
      expected.map((r) => r.slug),
    );
  }
  const back = await (await request("/recipes/tomato-scrambled-eggs?from=%2Franking%3Fby%3Dfew")).text();
  assert.ok(back.includes("返回榜单") && back.includes('href="/ranking?by=few"'));
  await request("/api/ranking/weekly?limit=0", 400);
  const week = await (await request("/api/ranking/weekly?limit=5")).json();
  assert.ok(week.items.length <= 5 && week.items.every((r: Recipe) => r.weeklyLikes > 0));
  if (!week.available) assert.deepEqual(week.items, []);
  const manifest = await (await request("/manifest.webmanifest")).json();
  assert.equal(manifest.short_name, "胡闹厨房");
  for (const icon of manifest.icons) {
    assert.ok(["/icon", "/apple-icon"].includes(icon.src));
    const response = await request(icon.src);
    assert.equal(response.headers.get("content-type"), "image/png");
    assert.ok((await response.arrayBuffer()).byteLength > 500);
  }
  const sitemap = await (await request("/sitemap.xml")).text();
  const paths = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => new URL(m[1]).pathname);
  assert.deepEqual(
    paths.sort(),
    [
      "/",
      "/discover",
      "/blindbox",
      "/assistant",
      "/ranking",
      ...recipes.filter((r) => r.editorialStatus === "reviewed").map((r) => "/recipes/" + r.slug),
    ].sort(),
  );
  const anonymous = await request("/api/recipes/my-likes", 401);
  assert.match(anonymous.headers.get("cache-control") || "", /no-store/);
  if (process.env.CHECK_PRODUCTION_BUILD === "1") {
    await request("/api/ai/status", 404);
    assert.doesNotMatch(sitemap, /localhost|127\.0\.0\.1/);
  }
  const emergency = await request("/api/ai/advice", 200, { message: "现在呼吸困难" });
  assert.equal(emergency.headers.get("cache-control"), "no-store");
  const advice = await emergency.json();
  assert.equal(advice.source, "safety");
  assert.deepEqual(advice.recommendations, []);
  const allergy = await (await request("/api/ai/advice", 200, { message: "家里有人过敏，不想吃辣" })).json();
  assert.equal(allergy.clarifyAllergy, true);
  assert.equal(allergy.source, "catalog");
  assert.deepEqual(allergy.recommendations, []);
  const avoid = await (
    await request("/api/ai/advice", 200, {
      message: "鸡蛋",
      history: [{ role: "user", content: "家里有人过敏，不想吃辣" }],
    })
  ).json();
  assert.equal(avoid.source, "catalog");
  assert.ok(avoid.excludedSlugs.includes("tomato-scrambled-eggs"));
  await request("/api/ai/advice", 400, { message: " " });
  await request("/api/ai/advice", 413, { message: "菜".repeat(4_100) });
  const matches = await (await request("/api/recipes?q=西红柿、鸡蛋&maxTime=15&spice=0")).json();
  assert.deepEqual(
    matches.items.map((r: Recipe) => r.slug),
    ["tomato-scrambled-eggs"],
  );
  await request("/api/recipes?maxTime=-1", 400);
  await request("/api/recipes?babyAge=25", 400);
  const linked = await (await request("/recipes/tomato-scrambled-eggs?servings=3&from=%2Fassistant")).text();
  assert.ok(
    linked.includes("返回问小厨") &&
      linked.includes('href="/cook/tomato-scrambled-eggs?servings=3&amp;from=%2Fassistant"'),
  );
  const first = await (await request("/api/recipes?limit=80")).json();
  const second = await (await request("/api/recipes?limit=80&page=2")).json();
  assert.equal(first.total, recipes.length);
  assert.equal(new Set([...first.items, ...second.items].map((r: Recipe) => r.slug)).size, recipes.length);
  // 分批检查，避免给本机同时发出数百请求。
  for (let i = 0; i < recipes.length; i += 4) {
    await Promise.all(
      recipes.slice(i, i + 4).map(async (recipe) => {
        const detail = (await (await request(`/api/recipes/${recipe.slug}`)).json()) as Recipe;
        assert.equal(detail.title, recipe.title);
        assert.deepEqual(
          detail.ingredients,
          JSON.parse(JSON.stringify(recipe.ingredients)),
          `${recipe.slug} 服务与源码版本一致`,
        );
        assert.deepEqual(detail.steps, JSON.parse(JSON.stringify(recipe.steps)));
        const html = await (await request(`/recipes/${recipe.slug}`)).text();
        assert.ok(html.includes(recipe.title), `${recipe.slug} 标题必须渲染`);
        assert.ok(html.includes("复制待备清单") && html.includes("预览清单文本"), recipe.slug + " 必须能查看待备清单");
        assert.ok(
          html.includes('href="' + recipe.bilibiliSearchUrl.replaceAll("&", "&amp;") + '"'),
          recipe.slug + " 必须显示 B 站同名搜索入口",
        );
        if (recipe.editorialStatus !== "reviewed") assert.match(html, /<meta name="robots" content="noindex/);
        if (recipe.bilibiliVideoUrl)
          assert.ok(html.includes(recipe.bilibiliVideoUrl), `${recipe.slug} 视频链接必须渲染`);
        const cook = await (await request(`/cook/${recipe.slug}`)).text();
        assert.match(cook, /<meta name="robots" content="noindex/);
      }),
    );
  }
  await request("/api/recipes?limit=-1", 400);
  await request("/api/recipes/not-a-real-recipe", 404);
  const conditions = { servings: 2, maxMinutes: 0, exclusions: ["海鲜过敏", "不吃猪肉"] };
  if (recipes.length < catalog.length) {
    for (const hidden of catalog.filter((r) => !recipes.includes(r))) {
      await request("/api/recipes/" + hidden.slug, 404);
    }
  }
  if (recipes.length < 2) {
    await request("/api/blindbox", 400, conditions);
    console.log("✓ 仅展示经复核菜谱：公开页面、受限目录、未公开详情 API 和菜单不足时的响应符合预期。");
    return;
  }
  const result = (await (await request("/api/blindbox", 200, conditions)).json()) as MenuResult;
  assert.equal(result.recipes.length, 2);
  assert.ok(result.recipes.every((recipe) => !excluded(recipe, ["海鲜过敏", "不吃猪肉"])));
  assert.ok(result.shoppingList.length > 0);
  const currentSlugs = result.recipes.map((r) => r.slug);
  const current = { ...conditions, currentSlugs, compact: true };
  const restored = await (await request("/api/blindbox", 200, { ...current, restore: true })).json();
  assert.deepEqual(
    restored.recipes.map((r: Recipe) => r.slug),
    currentSlugs,
  );
  assert.deepEqual(restored.shoppingList, result.shoppingList);
  assert.ok(restored.recipes.every((r: Recipe) => !("steps" in r)));
  const swapped = await (await request("/api/blindbox", 200, { ...current, replaceIndex: 1 })).json();
  assert.equal(swapped.recipes[0].slug, currentSlugs[0]);
  assert.ok(!currentSlugs.includes(swapped.recipes[1].slug));
  await request("/api/blindbox", 400, { ...current, restore: true, replaceIndex: 1 });
  await request("/api/blindbox", 400, {
    servings: 2,
    maxMinutes: 0,
    exclusions: ["不吃猪肉"],
    currentSlugs: ["twice-cooked-pork", "celery-lily"],
    replaceIndex: 1,
  });
  await request("/api/blindbox", 413, {
    servings: 2,
    maxMinutes: 0,
    exclusions: [],
    currentSlugs: ["x".repeat(17_000)],
  });
  console.log(
    `✓ 6 个主页面、${recipes.length} 个详情页、${recipes.length} 个烹饪页、${recipes.length} 个详情 API、站点地图、三种榜单、搜索分页、AI 分流、匿名权限、视频入口、换菜与恢复、错误边界通过本地 HTTP 冒烟测试。`,
  );
  console.log("未调用付费 AI、未写入点赞数据库；HTTP 检查不替代浏览器交互或实做复核。");
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
