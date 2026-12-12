export const FAVORITES_KEY = "cfm:v1:favorites";
export const RECENTS_KEY = "cfm:v1:recent-recipes";
export const LAST_COOK_KEY = "cfm:v1:last-cook";
export const SESSION_PREFIX = "cfm:v1:cooking-session:";

const volatile = new Map<string, string | null>();

export function readLocal(key: string): string | null {
  if (typeof window === "undefined") return null;
  if (volatile.has(key)) return volatile.get(key) ?? null;
  try { return window.localStorage.getItem(key); } catch { return null; }
}

export function writeLocal(key: string, value: string | null) {
  if (typeof window === "undefined") return false;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    volatile.delete(key);
  } catch {
    // Private browsing or quota exceeded. Keep working until the page is closed.
    volatile.set(key, value);
  }
  window.dispatchEvent(new CustomEvent("cfm:storage", { detail: { key } }));
  return !volatile.has(key);
}

export function subscribeLocal(key: string, onChange: () => void) {
  const updated = (e: Event) => {
    const changed = e instanceof StorageEvent ? e.key : (e as CustomEvent<{ key?: string }>).detail?.key;
    if (!changed || changed === key) onChange();
  };
  window.addEventListener("cfm:storage", updated);
  window.addEventListener("storage", updated);
  return () => {
    window.removeEventListener("cfm:storage", updated);
    window.removeEventListener("storage", updated);
  };
}

export function readStringList(key: string): string[] {
  try {
    const value: unknown = JSON.parse(readLocal(key) ?? "[]");
    return Array.isArray(value) && value.every(item => typeof item === "string") ? [...new Set<string>(value)] : [];
  } catch { return []; }
}

export function writeStringList(key: string, values: string[]) {
  return writeLocal(key, JSON.stringify(values));
}
