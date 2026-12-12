// Interpret a short food list only in response to an explicit allergy prompt.
// Use the same wording in the UI, the short conversation history and server checks.
export function allergyReply(message: string) {
  const text = message.trim();
  if (
    !/^[\u4e00-\u9fff、，,/\s]{1,32}$/.test(text) ||
    /过敏|不耐受|分钟|小时|想|可以|推荐|做|吃|换|什么|不知道|个人|人份/.test(text)
  )
    return text;
  const list = text
    .replace(/^(?:是|就是|我对)/, "")
    .replace(/[,，]/g, "、")
    .replace(/[啊呀呢]$/, "");
  return list ? "对" + list + "过敏" : text;
}
