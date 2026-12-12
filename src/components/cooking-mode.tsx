"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlarmClock,
  ArrowLeft,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Flame,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  TimerReset,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { Recipe } from "@/lib/recipes";
import { editTimer, newTimer, remaining, restoreSession, type CookingSession } from "@/lib/cooking-session";
import { LAST_COOK_KEY, readLocal, SESSION_PREFIX, writeLocal } from "@/lib/local-store";
import { recipeOrigin } from "@/lib/recipe-links";
import { FavoriteButton } from "./favorite-button";
import { StepNotes } from "./step-notes";
import { announce } from "./feedback";

function formatTime(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

function notify(audio: AudioContext | null) {
  try {
    navigator.vibrate?.([180, 100, 180]);
  } catch {
    /* Silent device. */
  }
  if (audio?.state !== "running") return;
  try {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 880;
    const now = audio.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(now + 0.5);
    oscillator.addEventListener(
      "ended",
      () => {
        oscillator.disconnect();
        gain.disconnect();
      },
      { once: true },
    );
  } catch {
    /* Always show an in-page alert as well. */
  }
}

function useScreenAwake(enabled: boolean) {
  const [status, setStatus] = useState("正在检查常亮权限");
  useEffect(() => {
    if (!enabled) return;
    let lock: WakeLockSentinel | undefined;
    let disposed = false;
    async function request() {
      if (disposed || document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const handle = await navigator.wakeLock.request("screen");
        if (disposed) {
          void handle.release();
          return;
        }
        lock = handle;
        setStatus("屏幕常亮中");
        handle.addEventListener("release", () => {
          if (!disposed && lock === handle) setStatus("屏幕可能自动锁定");
        });
      } catch {
        if (!disposed) setStatus("未开启常亮，请留意锁屏");
      }
    }
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      disposed = true;
      void lock?.release();
      document.removeEventListener("visibilitychange", request);
    };
  }, [enabled]);
  return status;
}

export function CookingMode({ recipe, servings, from }: { recipe: Recipe; servings: number; from?: string }) {
  const sessionKey = SESSION_PREFIX + recipe.slug + ":" + servings;
  const steps = recipe.steps;
  const [current, setCurrent] = useState(0);
  const [done, setDone] = useState<number[]>([]);
  const [timers, setTimers] = useState<CookingSession["timers"]>({});
  const [hydrated, setHydrated] = useState(false);
  const [now, setNow] = useState(0);
  const [warning, setWarning] = useState(false);
  const [sound, setSound] = useState(true);
  const audio = useRef<AudioContext | null>(null);
  const [list, setList] = useState(false);
  const resetDialog = useRef<HTMLDialogElement>(null);
  const finished = done.length === steps.length;
  const awake = useScreenAwake(!finished);
  const detail =
    "/recipes/" +
    recipe.slug +
    "?servings=" +
    servings +
    (from ? "&from=" + encodeURIComponent(recipeOrigin(from).href) : "");
  const step = steps[current];
  const timer = timers[current] ?? newTimer(step.timerSeconds);
  const seconds = remaining(timer, now);
  const isDone = done.includes(current);
  const progress = Math.round((done.length * 100) / steps.length);
  const others = Object.entries(timers).filter(
    ([i, t]) => Number(i) !== current && (t.running || t.remainingSeconds === 0),
  );

  function enableSound() {
    // Creating the context from the click is essential on mobile browsers.
    try {
      const player = (audio.current ??= new AudioContext());
      if (player.state !== "running")
        void player.resume().catch(() => {
          if (audio.current === player) setSound(false);
        });
      setSound(true);
    } catch {
      setSound(false);
      announce("当前浏览器无法播放提示音，请留意倒计时");
    }
  }
  useEffect(
    () => () => {
      void audio.current?.close().catch(() => {});
      audio.current = null;
    },
    [finished],
  );

  useEffect(() => {
    document.body.classList.add("cooking-mode-active");
    const id = window.setTimeout(() => {
      const saved = restoreSession(readLocal(sessionKey), recipe, servings);
      if (saved && saved.completedSteps.length < steps.length) {
        setCurrent(saved.currentStep);
        setDone(saved.completedSteps);
        setTimers(saved.timers);
        const running = Object.values(saved.timers).some((timer) => timer.running);
        if (running) setSound(false);
        announce("接着做第 " + (saved.currentStep + 1) + " 步" + (running ? " · 计时已恢复，点喇叭开启声音" : ""));
      }
      setNow(Date.now());
      setHydrated(true);
    }, 0);
    return () => {
      window.clearTimeout(id);
      document.body.classList.remove("cooking-mode-active");
    };
  }, [recipe, servings, steps.length, sessionKey]);

  useEffect(() => {
    if (!hydrated) return;
    const started = current !== 0 || done.length > 0 || Object.keys(timers).length > 0;
    if (!started || finished) {
      writeLocal(sessionKey, null);
      if (readLocal(LAST_COOK_KEY) === sessionKey) writeLocal(LAST_COOK_KEY, null);
      return;
    }
    const session: CookingSession = {
      version: 1,
      slug: recipe.slug,
      servings,
      currentStep: current,
      completedSteps: done,
      timers,
      updatedAt: Date.now(),
    };
    if (!writeLocal(sessionKey, JSON.stringify(session))) {
      announce("存储不可用，刷新页面会丢失进度");
    }
    writeLocal(LAST_COOK_KEY, sessionKey);
  }, [hydrated, finished, current, done, recipe.slug, servings, sessionKey, timers]);

  useEffect(() => {
    const active = Object.entries(timers).filter(([, t]) => t.running);
    if (!active.length) return;
    // Persist changes, not every tick. Absolute deadlines survive a backgrounded tab.
    const tick = () => {
      const timestamp = Date.now();
      setNow(timestamp);
      const expired = active.filter(([, t]) => remaining(t, timestamp) === 0);
      if (!expired.length) return;
      setTimers((old) => {
        const next = { ...old };
        for (const [index, t] of expired)
          if (old[Number(index)] === t) {
            next[Number(index)] = { ...t, running: false, remainingSeconds: 0, targetEndAt: null };
          }
        return next;
      });
      if (sound) notify(audio.current);
      announce("第 " + expired.map(([index]) => Number(index) + 1).join("、") + " 步时间到，请检查");
    };
    const interval = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [timers, sound]);

  function goTo(index: number) {
    setCurrent(index);
    setList(false);
    setWarning(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function control(action: "toggle" | "add" | "reset") {
    if (action === "toggle" && !timer.running && sound) enableSound();
    const timestamp = Date.now();
    setNow(timestamp);
    setWarning(false);
    setTimers((old) => ({ ...old, [current]: editTimer(timer, action, timestamp) }));
  }
  function advance() {
    if (timer.running && seconds > 0 && !warning) {
      setWarning(true);
      return;
    }
    const completed = isDone ? done : [...done, current];
    setDone(completed);
    setTimers((old) => {
      const next = { ...old };
      delete next[current];
      return next;
    });
    const next = steps.findIndex((_, i) => i > current && !completed.includes(i));
    const first = steps.findIndex((_, i) => !completed.includes(i));
    goTo(next >= 0 ? next : first >= 0 ? first : 0);
  }
  function restart() {
    setTimers({});
    setDone([]);
    goTo(0);
    resetDialog.current?.close();
  }

  if (finished)
    return (
      <section className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 py-12 text-center">
        <span className="grid size-20 place-items-center rounded-3xl bg-accent text-accent-foreground">
          <ChefHat className="size-10" />
        </span>
        <h1 className="page-title mt-6">{recipe.title}，上桌！</h1>
        <p className="mt-3 text-muted-foreground">
          {servings} 人份 · {steps.length} 步全部完成
        </p>
        <div className="mt-8 flex items-center gap-3">
          <FavoriteButton name={recipe.title} slug={recipe.slug} />
          <Link className="secondary-action" href={detail}>
            回看菜谱
          </Link>
          <Link className="primary-action" href="/">
            回首页
          </Link>
        </div>
        <button className="text-link mt-4" onClick={restart}>
          <RotateCcw />
          再做一次
        </button>
      </section>
    );

  const navigation = (
    <nav aria-label="烹饪步骤" className="rounded-3xl border bg-white p-3">
      <h2 className="p-3 font-bold">
        全部步骤 · 已完成 {done.length}/{steps.length}
      </h2>
      {steps.map((s, index) => {
        const t = timers[index];
        return (
          <button
            key={index}
            aria-current={index === current ? "step" : undefined}
            onClick={() => goTo(index)}
            className="flex min-h-12 w-full items-center gap-2 rounded-2xl px-3 py-2 text-left text-sm font-semibold hover:bg-background aria-[current]:bg-secondary aria-[current]:text-primary"
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-background text-xs">
              {done.includes(index) ? (
                <Check className="size-4 text-accent-foreground" aria-label="已完成" />
              ) : (
                index + 1
              )}
            </span>
            {s.title}
            {t && (
              <span className="ml-auto text-xs tabular-nums">
                {remaining(t, now) === 0 ? "时间到" : formatTime(remaining(t, now))}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-md">
        <div className="page-shell flex h-[68px] items-center justify-between gap-2">
          <Link href={detail} className="text-link shrink-0">
            <ArrowLeft />
            退出
          </Link>
          <div className="min-w-0 text-center">
            <p className="truncate font-black">{recipe.title}</p>
            <p className="text-xs text-muted-foreground">
              {servings} 人份 · 已完成 {done.length} / {steps.length} 步
            </p>
          </div>
          <button
            className="text-link lg:hidden"
            onClick={() => setList(!list)}
            aria-expanded={list}
            aria-controls="step-nav"
          >
            {list ? <X /> : <ListOrdered />}
            {list ? "收起" : "步骤"}
          </button>
          <button onClick={() => resetDialog.current?.showModal()} className="text-link hidden lg:inline-flex">
            <RotateCcw />
            重新开始
          </button>
        </div>
        <div className="h-1.5 bg-muted" role="progressbar" aria-label="烹饪进度" aria-valuenow={progress}>
          <div className="h-full rounded-r-full bg-primary transition-all" style={{ width: progress + "%" }} />
        </div>
      </header>
      <div className="page-shell grid items-start gap-4 pt-4 md:pt-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
        <div id="step-nav" className={list ? "" : "hidden lg:block"}>
          {navigation}
        </div>
        <div className="min-w-0">
          {others.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2" aria-label="其他步骤的计时">
              {others.map(([key, t]) => (
                <button key={key} className="secondary-action text-primary" onClick={() => goTo(Number(key))}>
                  <AlarmClock />第 {Number(key) + 1} 步 ·{" "}
                  {remaining(t, now) ? formatTime(remaining(t, now)) : "时间到，请检查"}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_270px] xl:gap-8">
            <section key={current} aria-live="polite">
              <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
                <span className="text-primary">
                  第 {current + 1} / {steps.length} 步
                </span>
                {step.heat !== "不适用" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-primary">
                    <Flame className="size-4" />
                    {step.heat}
                  </span>
                )}
                <span className="text-muted-foreground">{step.time}</span>
                {isDone && <span className="text-accent-foreground">已完成</span>}
              </div>
              <h1 className="mt-2 text-[28px] leading-snug font-black md:text-4xl">{step.title}</h1>
              <StepNotes recipe={recipe} step={step} servings={servings} cooking />
            </section>

            <aside className="card-shadow h-fit rounded-3xl border bg-white p-4 sm:p-5">
              {isDone ? (
                <button
                  className="secondary-action w-full"
                  onClick={() => setDone(done.filter((i) => i !== current))}
                >
                  重做这一步
                </button>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 xl:block xl:text-center">
                    <div className="flex items-center gap-1 xl:justify-center">
                      <span className="text-sm font-bold text-muted-foreground">本步计时</span>
                      <button
                        type="button"
                        aria-label="到时声音和振动"
                        aria-pressed={sound}
                        title={sound ? "关闭声音和振动" : "开启声音和振动"}
                        className="grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-secondary aria-pressed:text-primary"
                        onClick={() => (sound ? setSound(false) : enableSound())}
                      >
                        {sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
                      </button>
                    </div>
                    <span
                      role="timer"
                      aria-label="本步剩余时间"
                      className="text-[36px] leading-tight font-black tracking-tight tabular-nums xl:my-3 xl:block xl:text-5xl"
                    >
                      {formatTime(seconds)}
                    </span>
                  </div>
                  {seconds === 0 && (
                    <p role="alert" className="mt-2 text-sm font-bold text-primary">
                      时间到，请检查完成状态。
                    </p>
                  )}
                  <div className="mt-3 flex gap-2">
                    <button
                      disabled={!hydrated}
                      className="primary-action min-w-20 flex-1 px-2"
                      onClick={() => control("toggle")}
                    >
                      {timer.running ? <Pause /> : <Play />}
                      {timer.running
                        ? "暂停"
                        : seconds === 0
                          ? "再计时"
                          : seconds === step.timerSeconds
                            ? "开始"
                            : "继续"}
                    </button>
                    <button
                      disabled={!hydrated || seconds > 86370}
                      className="secondary-action px-3 tabular-nums"
                      onClick={() => control("add")}
                    >
                      +30 秒
                    </button>
                    <button
                      disabled={!hydrated}
                      className="secondary-action size-11 px-0"
                      aria-label="重置本步计时"
                      onClick={() => control("reset")}
                    >
                      <TimerReset />
                    </button>
                  </div>
                </>
              )}
              <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
                {awake} · {sound ? "离开页面可能收不到提醒" : "仅页面提醒"}
              </p>
            </aside>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button onClick={() => resetDialog.current?.showModal()} className="text-link lg:hidden">
              <RotateCcw />
              重新开始
            </button>
            {current < steps.length - 1 && (
              <button className="text-link ml-auto" onClick={() => goTo(current + 1)}>
                先看下一步 <ChevronRight />
              </button>
            )}
          </div>
        </div>
      </div>
      <footer className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 px-4 pt-3 pb-[calc(.75rem+env(safe-area-inset-bottom))] backdrop-blur">
        {warning && timer.running && (
          <p role="alert" className="mb-2 text-center text-sm font-bold text-primary">
            还在计时，再点一次将停止计时并完成本步。
          </p>
        )}
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            className="secondary-action h-13 px-3 md:px-6"
            disabled={!hydrated || current <= 0}
            onClick={() => goTo(current - 1)}
          >
            <ChevronLeft />
            上一步
          </button>
          <button className="primary-action h-13 flex-1 px-2 text-base" disabled={!hydrated} onClick={advance}>
            <Check />
            {warning && timer.running
              ? "确认完成"
              : isDone
                ? "继续未完成步骤"
                : done.length === steps.length - 1
                  ? "完成这道菜"
                  : "完成，继续"}
          </button>
        </div>
      </footer>
      <dialog
        ref={resetDialog}
        className="m-auto max-w-[90vw] rounded-3xl bg-white p-6 text-foreground backdrop:bg-black/30"
        aria-labelledby="restart-title"
      >
        <h2 id="restart-title" className="text-xl font-bold">
          重新开始做{recipe.title}？
        </h2>
        <p className="my-4 text-sm leading-6 text-muted-foreground">将清除当前 {servings} 人份的全部步骤和计时。</p>
        <div className="flex justify-end gap-2">
          <button onClick={() => resetDialog.current?.close()} className="secondary-action">
            取消
          </button>
          <button onClick={restart} className="primary-action">
            重新开始
          </button>
        </div>
      </dialog>
    </div>
  );
}
