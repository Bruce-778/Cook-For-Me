"use client";

import { Minus, Plus } from "lucide-react";

export function ServingsControl({
  servings,
  onChange,
  disabled = false,
}: {
  servings: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="就餐人数"
      className="inline-flex shrink-0 items-center rounded-full border bg-white text-sm"
    >
      <button
        type="button"
        className="grid size-11 place-items-center rounded-full hover:bg-secondary disabled:opacity-35"
        onClick={() => onChange(servings - 1)}
        disabled={disabled || servings <= 1}
        aria-label="减少一人份"
      >
        <Minus className="size-4" />
      </button>
      <span className="min-w-11 text-center font-black tabular-nums" aria-live="polite">
        {servings} 人
      </span>
      <button
        type="button"
        className="grid size-11 place-items-center rounded-full hover:bg-secondary disabled:opacity-35"
        onClick={() => onChange(servings + 1)}
        disabled={disabled || servings >= 8}
        aria-label="增加一人份"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
