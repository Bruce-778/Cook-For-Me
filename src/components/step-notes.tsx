import { CheckCircle2, CircleAlert } from "lucide-react";
import { stepIngredientLabels, stepText } from "@/lib/step-ingredients";
import type { Recipe, RecipeStep } from "@/lib/recipes";

export function StepNotes({
  recipe,
  step,
  servings,
  cooking = false,
}: {
  recipe: Recipe;
  step: RecipeStep;
  servings: number;
  cooking?: boolean;
}) {
  const items = stepIngredientLabels(recipe, step, servings);
  const portions = items.filter((item) => item.amount);
  const prepared = items.filter((item) => !item.amount);
  return (
    <>
      <p className={cooking ? "mt-3 text-[19px] leading-relaxed font-medium md:text-[24px]" : "mt-2 leading-7"}>
        {stepText(recipe, step, servings)}
      </p>
      {portions.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {portions.map((i) => (
            <span
              key={i.name}
              className="rounded-lg bg-secondary px-2 py-1 text-sm font-semibold text-secondary-foreground"
            >
              {i.name === "鸡蛋" && i.amount?.startsWith("蛋液") ? "" : i.name} {i.amount}
            </span>
          ))}
        </div>
      )}
      {cooking && prepared.length > 0 && (
        <p className="mt-2 text-sm text-muted-foreground">用已备好的{prepared.map((i) => i.name).join("、")}</p>
      )}
      {(step.waterTemperature !== "不适用" || step.oilTemperature !== "不适用") && (
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {[
            step.waterTemperature !== "不适用" && "用水：" + step.waterTemperature,
            step.oilTemperature !== "不适用" && "油温：" + step.oilTemperature,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      <div className="mt-3 flex items-start gap-2 text-accent-foreground">
        <CheckCircle2 className="mt-1 size-4 shrink-0" />
        <p className={cooking ? "text-base leading-7 font-semibold" : "text-sm leading-6 font-semibold"}>
          {step.cue}
        </p>
      </div>
      {step.safety && (
        <p className="mt-2 flex gap-2 text-sm leading-6 text-[#923b2c]">
          <CircleAlert className="mt-1 size-4 shrink-0" />
          {step.safety}
        </p>
      )}
    </>
  );
}
