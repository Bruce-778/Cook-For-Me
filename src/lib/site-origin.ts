const productionOrigin = "https://cook-for-me-five.vercel.app";

export function siteOrigin() {
  const fallback = process.env.NODE_ENV === "production" ? productionOrigin : "http://localhost:3001";
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SITE_URL?.trim() || fallback);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return new URL(fallback);
    if (process.env.NODE_ENV === "production" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return new URL(fallback);
    return new URL(url.origin);
  } catch {
    return new URL(fallback);
  }
}
