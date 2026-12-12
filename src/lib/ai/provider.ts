// Server-only configuration shared by the advice route and the owner's connection test.
// The URL is deployment configuration, never supplied by a visitor.
function setting(raw: string | undefined) {
  return (raw ?? "")
    .trim()
    .replace(/^(['"])(.*)\1$/, "$2")
    .trim();
}

export function deepSeekConfig() {
  const raw = setting(process.env.DEEPSEEK_API_BASE_URL) || "https://api.deepseek.com";
  const apiKey = setting(process.env.DEEPSEEK_API_KEY).replace(/^Bearer\s+/i, "");
  const configuredModel = setting(process.env.DEEPSEEK_MODEL);
  let baseUrl = "";
  let model = configuredModel || "deepseek-flash";
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash) {
      const path = url.pathname.replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
      baseUrl = url.origin + path;
      // Only map retired aliases on the official service. A custom proxy may
      // have its own aliases and there must never be a second paid request.
      if (url.origin === "https://api.deepseek.com" && /^(?:deepseek-chat|deepseek-reasoner)$/i.test(model)) {
        model = "deepseek-flash";
      }
    }
  } catch {
    // Invalid settings must not send credentials or leak the raw value to logs.
  }
  return { apiKey, baseUrl, model, endpoint: baseUrl ? baseUrl + "/chat/completions" : "" };
}
