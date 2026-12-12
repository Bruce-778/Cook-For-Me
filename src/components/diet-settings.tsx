"use client";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { DIETARY_OPTIONS } from "@/lib/diet-options";
import { useDietSettings } from "@/lib/use-diet-settings";
export function DietSettings() {
  const [open, setOpen] = useState(false);
  const { servings, setServings, babyAge, setBabyAge, exclusions, setExclusions, hydrated } = useDietSettings();
  return (
    <section className="mt-8 rounded-[26px] border bg-[#edf5e8] p-5 md:p-7">
      <button
        disabled={!hydrated}
        className="flex min-h-11 w-full items-center justify-between text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>
          <span className="flex items-center gap-2 font-black">
            <ShieldCheck className="size-5 text-[#5e8557]" />
            饮食设置
          </span>
          <span className="mt-1 block text-sm text-muted-foreground">保存在当前设备，食物盲盒会严格排除命中项</span>
        </span>
        <strong>{open ? "收起" : "设置"}</strong>
      </button>
      {open && (
        <div className="mt-5 border-t border-[#bdd1b9] pt-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="font-bold">
              默认人数
              <select
                value={servings}
                onChange={(e) => setServings(Number(e.target.value))}
                className="mt-2 h-11 w-full rounded-xl border bg-white px-3"
              >
                {Array.from({ length: 8 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1}人
                  </option>
                ))}
              </select>
            </label>
            <label className="font-bold">
              宝宝月龄
              <select
                value={babyAge}
                onChange={(e) => setBabyAge(Number(e.target.value))}
                className="mt-2 h-11 w-full rounded-xl border bg-white px-3"
              >
                <option value={0}>不是宝宝餐</option>
                {Array.from({ length: 19 }, (_, i) => (
                  <option key={i + 6} value={i + 6}>
                    {i + 6}月
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mb-3 mt-5 font-black">忌口与过敏</p>
          <div className="flex flex-wrap gap-2">
            {DIETARY_OPTIONS.map((item) => (
              <button
                key={item}
                aria-pressed={exclusions.includes(item)}
                onClick={() => setExclusions((v) => (v.includes(item) ? v.filter((x) => x !== item) : [...v, item]))}
                className={`min-h-11 rounded-full border px-4 text-sm font-bold ${exclusions.includes(item) ? "border-[#5e8557] bg-[#5e8557] text-white" : "bg-white"}`}
              >
                {item}
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            这里只保存一般饮食偏好，不保存诊断或病史。严重过敏和特殊医学用途饮食请遵医嘱。
          </p>
        </div>
      )}
    </section>
  );
}
