"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Clock3,
  CookingPot,
  Dices,
  LoaderCircle,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { allergyReply } from "@/lib/ai/clarification";
import type { AiAdvice, AiChatRequest } from "@/lib/ai/types";

type RecipeIndexItem = { slug: string; title: string; totalMinutes: number; servings: number };

type Conversation = {
  draft: string;
  answer: AiAdvice;
  history: AiChatRequest["history"];
  seen: string[];
};

// Written only by browser event handlers. Keep the tab's last result across
// client-side navigation, never in URLs, analytics or persistent storage.
let recent: Conversation | null = null;
let expiry: number | undefined;
function remember(value: Conversation | null) {
  window.clearTimeout(expiry);
  recent = value;
  if (value)
    expiry = window.setTimeout(() => {
      recent = null;
    }, 15 * 60_000);
}

const starters = [
  "鸡蛋和番茄，20 分钟做什么？",
  "两个人吃，想要清淡一点",
  "不吃海鲜，鸡肉怎么做？",
  "一个人下班，15 分钟能吃上什么？",
];

export function AiFoodAssistant({ recipeIndex, draft }: { recipeIndex: RecipeIndexItem[]; draft: string }) {
  const [message, setMessage] = useState(draft);
  const [answer, setAnswer] = useState<AiAdvice | null>(null);
  const [history, setHistory] = useState<AiChatRequest["history"]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const seen = useRef<string[]>([]);
  const controller = useRef<AbortController | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const output = useRef<HTMLDivElement>(null);
  const recipeMap = new Map(recipeIndex.map((r) => [r.slug, r]));
  useEffect(() => {
    const task = window.setTimeout(() => {
      if (!recent || (draft && draft !== recent.draft) || controller.current) return;
      setAnswer(recent.answer);
      setHistory(recent.history);
      seen.current = recent.seen;
      setMessage("");
    }, 0);
    return () => {
      window.clearTimeout(task);
      controller.current?.abort();
      controller.current = null;
    };
  }, [draft]);

  async function ask(question: string) {
    const raw = question.trim();
    const clean = answer?.clarifyAllergy ? allergyReply(raw) : raw;
    if (clean.length < 2 || controller.current) return;
    const pending = new AbortController();
    controller.current = pending;
    const timeout = window.setTimeout(() => pending.abort(), 22000);
    setLoading(true);
    setError("");
    setNotice("");
    setMessage(clean);
    try {
      const response = await fetch("/api/ai/advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          history,
          previousSlugs: seen.current,
          excludedSlugs: answer?.excludedSlugs,
        }),
        signal: pending.signal,
      });
      const data = (await response.json()) as AiAdvice & { error?: string };
      if (controller.current !== pending) return;
      if (!response.ok || data.error) {
        setError(data.error || "没有收到回答，请稍后重试。");
        return;
      }
      if (data.exhausted && answer?.recommendations.length && clean === "换一批") {
        setNotice(data.title + "。" + data.summary);
        setMessage("");
        return;
      }
      const reply = {
        role: "assistant" as const,
        content:
          data.title + "。" + data.summary + data.recommendations.map((r) => recipeMap.get(r.slug)?.title).join("、"),
      };
      // A simple re-roll shouldn't evict the original dietary conditions.
      const nextHistory =
        clean === "换一批" && history.length
          ? [...history.slice(0, -1), reply]
          : [...history, { role: "user" as const, content: clean }, reply].slice(-6);
      seen.current = [...new Set([...seen.current, ...data.recommendations.map((r) => r.slug)])].slice(-9);
      if (data.urgency !== "normal") remember(null);
      else remember({ draft, answer: data, history: nextHistory, seen: seen.current });
      setAnswer(data);
      setHistory(nextHistory);
      setMessage("");
      requestAnimationFrame(() => output.current?.scrollIntoView({ block: "nearest" }));
    } catch {
      if (controller.current === pending) setError("暂时连不上小厨。问题已保留，可以重试或直接查菜谱。");
    } finally {
      window.clearTimeout(timeout);
      if (controller.current === pending) {
        setLoading(false);
        controller.current = null;
      }
    }
  }

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    setLoading(false);
  }

  function reset() {
    cancel();
    remember(null);
    seen.current = [];
    setNotice("");
    setAnswer(null);
    setHistory([]);
    setMessage("");
    setError("");
    input.current?.focus();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(message);
  }

  return (
    <div className="mx-auto max-w-[960px]">
      <div className="flex items-center justify-between gap-3">
        <h1 className="page-title flex items-center gap-3">
          <Sparkles className="size-8 text-primary md:size-10" />
          问小厨
        </h1>
        {answer && (
          <button onClick={reset} type="button" className="text-link">
            <RotateCcw />
            重新问
          </button>
        )}
      </div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground md:text-base">
        说说手边的食材、时间和忌口，从站内菜谱里选。
      </p>
      <form
        onSubmit={submit}
        className="mt-5 rounded-[24px] border bg-white p-3 shadow-[0_9px_30px_#8347140e] focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10 md:p-5"
      >
        <label htmlFor="ai-question" className="sr-only">
          食材、人数、时间和忌口
        </label>
        <textarea
          ref={input}
          id="ai-question"
          value={message}
          readOnly={loading}
          maxLength={800}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
              e.preventDefault();
              void ask(message);
            }
          }}
          placeholder={
            answer?.clarifyAllergy
              ? "需要避开的食材，如鸡蛋、牛奶"
              : answer
                ? "补充新条件，比如：改成三个人吃"
                : "比如：两个人吃，有鸡蛋和番茄，20 分钟内，不辣"
          }
          className="block min-h-24 w-full resize-y rounded-xl px-2 py-2 text-base leading-7 outline-none placeholder:text-muted-foreground focus-visible:outline-none md:text-lg"
        />
        <div className="mt-1 flex items-center justify-between gap-3 border-t pt-3">
          <span className="pl-2 text-xs text-muted-foreground">
            {message.length}/800<span className="hidden md:inline"> · Enter 发送，Shift + Enter 换行</span>
          </span>
          {loading ? (
            <button type="button" className="secondary-action" onClick={cancel}>
              <X />
              停止
            </button>
          ) : (
            <button
              type="submit"
              disabled={message.trim().length < (answer?.clarifyAllergy ? 1 : 2)}
              className="primary-action"
            >
              <Send />
              {answer ? "继续问" : "问小厨"}
            </button>
          )}
        </div>
      </form>
      {error && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-secondary p-3 text-sm text-destructive"
        >
          <AlertTriangle className="size-4" />
          {error}
          <Link className="text-link text-primary" href="/discover">
            直接查菜谱 <ArrowRight />
          </Link>
        </div>
      )}
      <div aria-live="polite" aria-busy={loading} ref={output}>
        {loading ? (
          <p role="status" className="mt-6 flex gap-2 text-sm font-bold">
            <LoaderCircle className="size-5 animate-spin text-primary" />
            正在从菜库里挑选…
          </p>
        ) : answer ? (
          <section className="mt-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="truncate text-sm text-muted-foreground">你问：{history.at(-2)?.content}</p>
              {answer.recommendations.length > 0 && !notice && (
                <button type="button" onClick={() => void ask("换一批")} className="text-link shrink-0 text-primary">
                  <RotateCcw />
                  换一批
                </button>
              )}
            </div>
            {notice && (
              <p
                role="status"
                className="mb-3 rounded-xl bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground"
              >
                {notice}
              </p>
            )}
            {!!answer.excludedSlugs?.length && !answer.clarifyAllergy && (
              <p className="mb-3 text-xs leading-5 text-muted-foreground">已保留本次限制，修改请点「重新问」。</p>
            )}
            <div
              className={
                answer.urgency === "emergency"
                  ? "rounded-3xl bg-red-50 p-5 text-red-900"
                  : "rounded-3xl bg-secondary/75 p-5 md:p-6"
              }
            >
              <p className="mb-2 text-xs font-bold text-primary">
                {answer.source === "model"
                  ? "DeepSeek · 站内选菜"
                  : answer.source === "safety"
                    ? "紧急提示"
                    : answer.modelUnavailable
                      ? "这次没用上 AI，已按菜库筛选"
                      : "站内条件筛选 · 未调用 AI"}
              </p>
              <h2 className="text-xl font-black">{answer.title}</h2>
              <p className="mt-1 text-sm leading-6">{answer.summary}</p>
              {answer.caution && (
                <p className="mt-2 flex items-start gap-2 text-sm leading-6">
                  <AlertTriangle className="mt-1 size-4 shrink-0" />
                  {answer.caution}
                </p>
              )}
              {answer.nextMinutes && (
                <button
                  className="secondary-action mt-3"
                  onClick={() => void ask("时间改为 " + answer.nextMinutes + " 分钟")}
                >
                  改为 {answer.nextMinutes} 分钟 <ArrowRight />
                </button>
              )}
            </div>
            {answer.recommendations.map((item) => {
              const r = recipeMap.get(item.slug);
              if (!r) return null;
              const portion = "?servings=" + (answer.servings || r.servings) + "&from=%2Fassistant";
              return (
                <article
                  key={item.slug}
                  className="card-shadow mt-3 flex flex-col gap-4 rounded-3xl border bg-white p-5 md:flex-row md:items-center md:justify-between md:p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="text-xl font-black">{r.title}</h3>
                      <span className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Clock3 className="size-4" />
                        {r.totalMinutes} 分钟 · {answer.servings || r.servings} 人份
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.reason}</p>
                    {item.portions && (
                      <p className="mt-1 text-sm font-semibold leading-6 text-accent-foreground">{item.portions}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Link
                      className="secondary-action flex-1 px-3"
                      href={"/recipes/" + r.slug + portion}
                      aria-label={"看" + r.title + "的做法"}
                    >
                      看做法
                    </Link>
                    <Link
                      className="primary-action flex-1 px-3"
                      href={"/cook/" + r.slug + portion}
                      aria-label={"开始做" + r.title}
                    >
                      <CookingPot />
                      开始做
                    </Link>
                  </div>
                </article>
              );
            })}
            {answer.tips.length > 0 && (
              <ul className="mt-4 list-disc space-y-1 pl-5 text-sm leading-6 text-muted-foreground">
                {answer.tips.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            )}
            {answer.followUpQuestion && answer.urgency !== "emergency" && (
              <button className="text-link mt-4 text-left text-primary" onClick={() => input.current?.focus()}>
                {answer.followUpQuestion}
                <ArrowRight />
              </button>
            )}
          </section>
        ) : (
          <div className="mt-7">
            <h2 className="mb-3 text-base font-black">试试这样问</h2>
            <div className="grid gap-2.5 md:grid-cols-2">
              {starters.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => void ask(starter)}
                  className="flex items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-4 text-left text-sm font-medium transition-colors hover:border-primary/40 hover:text-primary"
                >
                  {starter}
                  <ArrowRight className="size-4 shrink-0 text-primary" />
                </button>
              ))}
            </div>
            <Link
              href="/blindbox"
              className="mt-4 flex items-center gap-3 rounded-2xl bg-accent p-4 text-sm font-bold text-accent-foreground"
            >
              <Dices />
              想配一桌？去食物盲盒生成菜单和购物清单 <ArrowRight className="ml-auto size-4 shrink-0" />
            </Link>
          </div>
        )}
      </div>
      <p className="mt-6 text-xs leading-6 text-muted-foreground">
        问题和最近 3 轮对话可能发给 DeepSeek，请勿填写个人敏感信息。仅供选菜参考，不代替医嘱。
      </p>
    </div>
  );
}
