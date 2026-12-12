export const pantryTimes = [0, 15, 30, 60];
export const pantrySize = 4;

// Store only food shortcuts, the time choice and the position, never recipes.
export function restorePantry(raw: string | null, options: string[]) {
  try {
    const saved = JSON.parse(raw ?? "null");
    if (!pantryTimes.includes(saved?.time) || !Array.isArray(saved?.foods)) return null;
    const foods = options.filter((item) => saved.foods.includes(item));
    if (foods.length !== saved.foods.length) return null;
    const start =
      Number.isSafeInteger(saved.start) && saved.start >= 0 && saved.start % pantrySize === 0 ? saved.start : 0;
    return { foods, time: Number(saved.time), start: Number(start) };
  } catch {
    return null;
  }
}

export function pantryBatch<T>(matches: T[], offset: number) {
  const start = offset < matches.length && offset >= 0 ? offset : 0;
  const more = matches.length > pantrySize;
  const results = matches.slice(start, start + pantrySize);
  if (more && results.length < pantrySize) results.push(...matches.slice(0, pantrySize - results.length));
  const next = start + pantrySize >= matches.length ? 0 : start + pantrySize;
  return { results, more, next };
}
