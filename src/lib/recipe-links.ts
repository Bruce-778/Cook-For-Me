const destinations = {
  "/favorites": "返回收藏",
  "/blindbox": "返回菜单",
  "/ranking": "返回榜单",
  "/assistant": "返回问小厨",
  "/#kitchen-heading": "返回选食材",
} as const;

// Only carry a local, recognised return destination through the cooking flow.
// Shared links intentionally include servings, never the prior search.
export function recipeOrigin(from: unknown) {
  if (typeof from === "string") {
    if (Object.hasOwn(destinations, from)) {
      return { href: from, label: destinations[from as keyof typeof destinations] };
    }
    if (/^\/ranking\?by=(time|easy|few|popular)$/.test(from)) return { href: from, label: "返回榜单" };
    if (from.startsWith("/discover?") && from.length <= 2400) {
      return { href: from, label: "返回找菜" };
    }
  }
  return { href: "/discover", label: "返回找菜" };
}
