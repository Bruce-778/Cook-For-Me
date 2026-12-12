export function easeStarsForDifficulty(difficulty: number) {
  const value = Math.max(1, Math.min(5, Math.round(difficulty)));
  return value === 5 ? 0 : 6 - value;
}

export function easeFilterLabel(difficulty: number) {
  if (!difficulty || difficulty === 5) return "不限易做程度";
  const stars = easeStarsForDifficulty(difficulty);
  return stars === 5 ? "5 星 · 最易上手" : stars + " 星及以上";
}
