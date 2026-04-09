// 聊天请求参数和回调类型定义
import type { ChatMessage, ChatStreamOptions } from "../types/chat";
import { extractDeltaFromSSEEvent, splitSSEEvents } from "../utils/sse";

/**
 * 发起流式聊天请求，并把增量文本通过 onText 回调给上层 UI。
 */
export async function chatStream(
  messages: ChatMessage[],
  options: ChatStreamOptions = {}
): Promise<void> {
  const { signal, onText, onDone, onError } = options;

  try {
    // 通过 Vite 代理访问后端 /chat
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages }),
      signal,
    });

    if (!response.ok) {
      let message = `请求失败: ${response.status}`;
      try {
        const data = await response.json();
        message = data?.error || message;
      } catch {
        // ignore
      }
      throw new Error(message);
    }

    if (!response.body) {
      throw new Error("响应体为空，无法流式读取");
    }

    // 读取浏览器流式响应
    const reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // chunk 可能只包含半个事件，先切完整事件再处理
      const { events, rest } = splitSSEEvents(buffer);
      buffer = rest;

      for (const event of events) {
        // 每个事件中可能含有多个 data 行增量
        const deltas = extractDeltaFromSSEEvent(event);
        deltas.forEach((t) => onText?.(t));
      }
    }

    onDone?.();
  } catch (error) {
    const err = error instanceof Error ? error : new Error("未知错误");
    onError?.(err);
    throw err;
  }
}