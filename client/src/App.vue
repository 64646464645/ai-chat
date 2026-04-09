<script setup lang="ts">
import { nextTick, ref, watch } from "vue";
import { chatStream } from "./api/chat";
import type { ChatMessage } from "./types/chat";

const input = ref("");
const loading = ref(false);
const error = ref("");
const messages = ref<ChatMessage[]>([
  {
    role: "assistant",
    content: "你好，我是 AI 助手。你可以直接输入问题开始对话。",
  },
]);
const listRef = ref<HTMLElement | null>(null);
const abortController = ref<AbortController | null>(null);

const canSend = () => {
  return !loading.value && input.value.trim().length > 0;
};

const scrollToBottom = async () => {
  await nextTick();
  if (!listRef.value) return;
  listRef.value.scrollTop = listRef.value.scrollHeight;
};

const sendMessage = async () => {
  if (!canSend()) return;

  const userText = input.value.trim();
  input.value = "";
  error.value = "";

  messages.value.push({ role: "user", content: userText });
  messages.value.push({ role: "assistant", content: "" });

  const assistantIndex = messages.value.length - 1;
  loading.value = true;
  abortController.value = new AbortController();
  await scrollToBottom();

  try {
    await chatStream(messages.value, {
      signal: abortController.value.signal,
      onText: (text) => {
        messages.value[assistantIndex].content += text;
      },
      onDone: () => {
        loading.value = false;
      },
      onError: (err) => {
        if (err.name !== "AbortError") {
          error.value = err.message || "请求失败，请稍后重试";
        }
      },
    });
  } catch (err) {
    const e = err as Error;
    if (e.name !== "AbortError") {
      error.value = e.message || "请求失败，请稍后重试";
    }
  } finally {
    loading.value = false;
    abortController.value = null;

    const last = messages.value[messages.value.length - 1];
    if (last?.role === "assistant" && !last.content.trim()) {
      last.content = "（未收到模型输出）";
    }
  }
};

const stopGenerate = () => {
  abortController.value?.abort();
  loading.value = false;
};

const clearMessages = () => {
  if (loading.value) return;
  messages.value = [
    {
      role: "assistant",
      content: "会话已清空。你可以继续提问。",
    },
  ];
  error.value = "";
};

const onEnterSend = (event: KeyboardEvent) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    void sendMessage();
  }
};

watch(
  messages,
  () => {
    void scrollToBottom();
  },
  { deep: true }
);
</script>

<template>
  <main class="chat-page">
    <header class="chat-header">
      <h1>AI Chat</h1>
      <p class="desc">支持流式输出和多轮上下文</p>
    </header>

    <section ref="listRef" class="message-list">
      <article
        v-for="(message, index) in messages"
        :key="`${message.role}-${index}`"
        class="message"
        :class="`is-${message.role}`"
      >
        <div class="role">{{ message.role === "user" ? "你" : "助手" }}</div>
        <p class="content">{{ message.content || "..." }}</p>
      </article>
    </section>

    <p v-if="error" class="error">{{ error }}</p>

    <section class="composer">
      <textarea
        v-model="input"
        rows="4"
        class="input"
        placeholder="输入你的问题，Enter 发送，Shift + Enter 换行"
        :disabled="loading"
        @keydown="onEnterSend"
      />
      <div class="actions">
        <button class="btn" :disabled="!canSend()" @click="sendMessage">发送</button>
        <button class="btn ghost" :disabled="!loading" @click="stopGenerate">停止</button>
        <button class="btn ghost" :disabled="loading" @click="clearMessages">清空</button>
      </div>
    </section>
  </main>
</template>

<style scoped>
.chat-page {
  display: grid;
  grid-template-rows: auto 1fr auto auto;
  gap: 12px;
  height: 100%;
  min-height: 100svh;
  padding: 20px;
  box-sizing: border-box;
  text-align: left;
}

.chat-header h1 {
  margin: 0;
  font-size: 30px;
}

.desc {
  margin-top: 6px;
  color: var(--text);
}

.message-list {
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: var(--bg);
}

.message {
  width: 100%;
  max-width: 85%;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 12px;
  box-sizing: border-box;
}

.message.is-user {
  align-self: flex-end;
  background: var(--accent-bg);
  border-color: var(--accent-border);
}

.message.is-assistant {
  align-self: flex-start;
}

.role {
  font-size: 12px;
  margin-bottom: 6px;
  opacity: 0.8;
}

.content {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--text-h);
}

.composer {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px;
}

.input {
  width: 100%;
  min-height: 88px;
  border: 1px solid var(--border);
  border-radius: 8px;
  box-sizing: border-box;
  padding: 10px;
  resize: vertical;
  color: var(--text-h);
  background: var(--bg);
}

.actions {
  margin-top: 10px;
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.btn {
  border: 1px solid var(--accent-border);
  background: var(--accent-bg);
  color: var(--text-h);
  border-radius: 8px;
  padding: 6px 12px;
  cursor: pointer;
}

.btn.ghost {
  border-color: var(--border);
  background: transparent;
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.error {
  margin: 0;
  color: #dc2626;
}
</style>