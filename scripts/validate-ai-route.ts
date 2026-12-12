import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { POST } from "../src/app/api/ai/advice/route";
import { GET as diagnostics } from "../src/app/api/ai/status/route";
import { aiAdviceSchema } from "../src/lib/ai/types";
import { deepSeekConfig } from "../src/lib/ai/provider";
import { readJson } from "../src/lib/read-json";

// Exercise the actual route, with no network, private .env file, or provider credits.
async function main() {
  const originalFetch = globalThis.fetch;
  const log = console.error;
  const messages: string[] = [];
  const secret = "test-only-do-not-echo";
  process.env.DEEPSEEK_API_KEY = secret;
  process.env.DEEPSEEK_MODEL = "deepseek-chat";
  process.env.DEEPSEEK_API_BASE_URL = '"https://api.deepseek.com/v1/chat/completions/"';
  assert.equal(deepSeekConfig().model, "deepseek-flash");
  assert.equal(deepSeekConfig().endpoint, "https://api.deepseek.com/v1/chat/completions");
  process.env.DEEPSEEK_API_BASE_URL = "https://provider.invalid/chat/completions/";
  assert.equal(deepSeekConfig().model, "deepseek-chat");
  process.env.AI_DIAGNOSTICS_TOKEN = "test-token";
  const slug = "tomato-scrambled-eggs";
  const question = { message: "两人，番茄鸡蛋，15分钟内做什么？" };
  const recommendation = { slug, reason: "用上了番茄和鸡蛋" };
  const good = {
    title: "两人晚餐",
    summary: "建议加入两个鸡蛋",
    tips: ["鸡蛋4到5个即可"],
    recommendations: [
      { ...recommendation, adjustment: "加 2 个鸡蛋" },
      { ...recommendation, adjustment: "两人份可加两个鸡蛋" },
    ],
  };
  let next = () => Response.json({ choices: [{ message: { content: JSON.stringify(good) } }] });
  let calls = 0;
  let submitted = "";
  globalThis.fetch = async (url, init) => {
    calls++;
    if (url !== "https://provider.invalid/chat/completions") throw new Error("Unexpected target");
    submitted = String(init?.body);
    return next();
  };
  let id = 0;
  const request = async (payload: unknown, status = 200, client = "client-" + id++) => {
    const result = await POST(
      new NextRequest("http://localhost/api/ai/advice", {
        method: "POST",
        headers: { "x-real-ip": client, "content-type": "application/json" },
        body: JSON.stringify(payload),
      }),
    );
    assert.equal(result.status, status);
    assert.equal(result.headers.get("cache-control"), "no-store");
    const text = await result.text();
    assert.ok(!text.includes(secret));
    return status === 200 ? aiAdviceSchema.parse(JSON.parse(text)) : undefined;
  };
  try {
    const statusRequest = (token?: string) =>
      new NextRequest("https://site.invalid/api/ai/status", {
        headers: token ? { "x-ai-diagnostics-token": token } : {},
      });
    assert.equal((await diagnostics(statusRequest())).status, 404);
    assert.equal((await diagnostics(statusRequest("wrong"))).status, 404);
    const status = await diagnostics(statusRequest("test-token"));
    assert.equal(status.status, 200);
    assert.ok(!(await status.text()).includes(secret));
    await request({ message: "x".repeat(801) }, 400);
    await request({ message: "菜".repeat(4100) }, 413);
    await request({ ...question, history: [{ role: "system", content: "无效角色" }] }, 400);
    assert.equal((await request({ message: "我吃完东西呼吸困难" }))?.source, "safety");
    await request({ message: "换一批", previousSlugs: Array(10).fill(slug) }, 400);
    const noneLeft = await request({
      message: "换一批",
      previousSlugs: [slug],
      history: [{ role: "user", content: question.message }],
    });
    assert.equal(noneLeft?.exhausted, true);
    assert.deepEqual(noneLeft?.recommendations, []);
    const afterHistory = await request({ message: "这顿想吃番茄炒蛋", excludedSlugs: [slug, "not-public"] });
    assert.equal(afterHistory?.recommendations.length, 0);
    assert.deepEqual(afterHistory?.excludedSlugs, [slug]);
    assert.equal((await request({ message: "20分钟，不辣，鸡肉" }))?.nextMinutes, 30);
    assert.equal((await request({ message: "不吃虾和鸡蛋，我想做番茄炒蛋" }))?.recommendations.length, 0);
    const clarification = await request({ message: "我过敏，不吃辣" });
    assert.ok(clarification?.clarifyAllergy);
    assert.deepEqual(clarification.recommendations, []);
    const filtered = await request({ message: "鸡蛋、虾子", history: [{ role: "user", content: "我过敏，不吃辣" }] });
    assert.equal(filtered?.source, "catalog");
    assert.ok(filtered.recommendations.length > 0);
    assert.ok(
      filtered.excludedSlugs?.includes("tomato-scrambled-eggs") && filtered.excludedSlugs.includes("boiled-shrimp"),
    );
    assert.equal((await request({ message: "我在用药，想吃点清淡的" }))?.source, "catalog");
    assert.equal(calls, 0);
    const answer = await request(question);
    assert.equal(answer?.source, "model");
    assert.equal(answer?.servings, 2);
    assert.equal(answer?.recommendations.length, 1);
    assert.equal(answer?.recommendations[0].portions, "番茄 400g · 鸡蛋 3个");
    assert.equal(answer?.recommendations[0].adjustment, "");
    assert.doesNotMatch(JSON.stringify(answer), /两个鸡蛋|4到5个/);
    assert.ok(!submitted.includes(secret) && submitted.includes(slug) && !submitted.includes("cola-chicken-wings"));
    assert.doesNotMatch(submitted, /cfm:v\d|bilibiliVideoUrl|reviewedAt/);
    const disallowed = {
      ...good,
      recommendations: [recommendation, { ...recommendation, slug: "cola-chicken-wings" }],
    };
    console.error = (...args: unknown[]) => {
      messages.push(args.join(" "));
    };
    for (const reply of [
      () => Response.json({ choices: [{ message: { content: JSON.stringify(disallowed) } }] }),
      () => Response.json({ choices: [{ message: { content: "{}" } }] }),
      () => Response.json({ choices: [{ message: { content: "   " } }] }),
      () => new Response("not-json"),
      () => new Response("x".repeat(100001)),
      () => new Response(secret, { status: 503 }),
      () => {
        throw new DOMException("offline", "TimeoutError");
      },
    ]) {
      next = reply;
      const result = await request(question);
      assert.equal(result?.source, "catalog");
      assert.equal(result.modelUnavailable, true);
      assert.deepEqual(
        result.recommendations.map((r) => r.slug),
        [slug],
      );
    }
    assert.equal(calls, 8);
    assert.deepEqual(
      messages.map((m) => m.replace("AI fallback: ", "")),
      ["unlisted_dish", "no_selection", "empty_content", "malformed", "oversize", "upstream_503", "timeout"],
    );
    const probe = () =>
      diagnostics(
        new NextRequest("https://site.invalid/api/ai/status?probe=1", {
          headers: { "x-ai-diagnostics-token": "test-token" },
        }),
      ).then((res) => res.json());
    next = () => Response.json({ choices: [{ message: { content: " " } }] });
    assert.equal((await probe()).deepseek.probe.errorCode, "empty_content");
    next = () => Response.json({ choices: [{ message: { content: "OK" } }] });
    assert.equal((await probe()).deepseek.probe.ok, true);
    process.env.DEEPSEEK_API_BASE_URL = "https://provider.invalid?key=" + secret;
    assert.equal((await probe()).deepseek.endpoint, "");
    assert.equal((await request(question))?.modelUnavailable, true);
    assert.equal(calls, 10);
    assert.ok(!messages.join("").includes(secret) && !messages.join("").includes("番茄"));
    delete process.env.DEEPSEEK_API_KEY;
    for (let i = 0; i < 8; i++)
      assert.equal(
        (await request(question, 200, "one-client"))?.recommendations[0]?.portions,
        "番茄 400g · 鸡蛋 3个",
      );
    await request(question, 429, "one-client");
    assert.equal(calls, 10);
    // UTF-8 characters split across stream chunks must still count by byte.
    const bytes = new TextEncoder().encode(JSON.stringify({ text: "番茄" }));
    const stream = () =>
      new Response(
        new ReadableStream({
          start(controller) {
            for (const b of bytes) controller.enqueue(Uint8Array.of(b));
            controller.close();
          },
        }),
      );
    assert.deepEqual(await readJson(stream(), bytes.length), { ok: true, value: { text: "番茄" } });
    assert.deepEqual(await readJson(stream(), bytes.length - 1), { ok: false, status: 413 });
    console.log("✓ AI 路由：脱敏、限流、请求边界、候选去重、冲突拦截、超时与异常降级通过（模拟上游）。");
  } finally {
    console.error = log;
    globalThis.fetch = originalFetch;
  }
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
