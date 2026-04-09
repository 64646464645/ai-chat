/**
 * 从 SSE 文本块中提取增量文本（兼容 data: data: {...}）
 */
export function extractDeltaFromSSEEvent(event: string): string[] {
  // 一个 event 里可能会产出多个文本增量
  const result: string[] = [];
  const lines = event.split("\n");

  for (const line of lines) {
    if (!line.startsWith("data:")) continue;

    // 去掉 "data:" 前缀，兼容重复前缀场景
    let payload = line.replace(/^data:\s*/, "");
    while (payload.startsWith("data:")) {
      payload = payload.replace(/^data:\s*/, "");
    }

    if (!payload || payload === "[DONE]") continue;

    try {
      // DeepSeek/OpenAI 风格：choices[0].delta.content
      const json = JSON.parse(payload);
      const delta = json?.choices?.[0]?.delta?.content;
      if (typeof delta === "string" && delta.length > 0) {
        result.push(delta);
      }
    } catch {
      // 非法 JSON 分片直接忽略
    }
  }

  return result;
}

/**
 * 把 chunk 拼到 buffer，并按 \n\n 拆出完整 SSE 事件
 */
export function splitSSEEvents(buffer: string): { events: string[]; rest: string } {
  // SSE 事件以空行分隔，最后一段可能是不完整事件
  const events = buffer.split("\n\n");
  const rest = events.pop() ?? "";
  return { events, rest };
}