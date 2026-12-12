// Content-Length can be absent. Bound streamed bodies before allocating and
// parsing them, both for visitor requests and upstream model responses.
export async function readJson(input: Request | Response, maxBytes: number) {
  const tooLarge = () => ({ ok: false, status: 413 } as const);
  const invalid = () => ({ ok: false, status: 400 } as const);
  if (Number(input.headers.get("content-length")) > maxBytes) return tooLarge();
  const reader = input.body?.getReader();
  if (!reader) return invalid();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0;
  let content = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      length += chunk.value.byteLength;
      if (length > maxBytes) {
        void reader.cancel().catch(() => {});
        return tooLarge();
      }
      content += decoder.decode(chunk.value, { stream: true });
    }
    const value: unknown = JSON.parse(content + decoder.decode());
    return { ok: true, value } as const;
  } catch {
    return invalid();
  } finally {
    reader.releaseLock();
  }
}
