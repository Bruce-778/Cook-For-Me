import assert from "node:assert/strict";
import { editTimer, newTimer, remaining, restoreSession } from "../src/lib/cooking-session";
import { recipes } from "../src/lib/recipes";

const recipe = recipes[0];
const base = newTimer(recipe.steps[0].timerSeconds);
const start = editTimer(base, "toggle", 5_000);
assert.equal(remaining(start, 5_350), base.initialSeconds);
const more = editTimer(start, "add", 9_700);
assert.equal(more.targetEndAt, start.targetEndAt! + 30_000);
const paused = editTimer(more, "toggle", 10_000);
assert.equal(remaining(paused, 15_000), base.initialSeconds + 25);
const resume = editTimer(paused, "toggle", 55_000);
assert.equal(remaining(resume, 56_000), base.initialSeconds + 24);
assert.equal(remaining(resume, 8_000_000), 0);
assert.deepEqual(editTimer(resume, "reset", 99_000), base);
const session = {
  version: 1,
  slug: recipe.slug,
  servings: 2,
  completedSteps: [1, 1, -1, 8],
  currentStep: 0,
  timers: { 0: more, 1: start, 9: more, 2: { remainingSeconds: -1 } },
};
const restored = restoreSession(JSON.stringify(session), recipe, 2);
assert.deepEqual(restored?.completedSteps, [1]);
assert.deepEqual(restored?.timers, { 0: more });
assert.equal(restoreSession(JSON.stringify(session), recipe, 3), null);
assert.equal(restoreSession(JSON.stringify({ ...session, currentStep: 0.5 }), recipe, 2), null);
assert.equal(restoreSession("invalid", recipe, 2), null);
console.log("✓ 计时开始、加时、暂停、后台恢复、到期、重置和异常进度校验通过。");
