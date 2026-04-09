# 🧠 AI 聊天项目后端最小实现文档（Node.js）

---

## 📌 一、项目目标

实现一个**最小可运行的 AI 聊天后端服务**，具备以下能力：

- 支持调用大模型（DeepSeek）
- 支持流式返回（SSE）
- 支持多轮对话（通过 messages 传递上下文）
- 提供一个统一接口 `/chat`

---

## 🏗 二、技术选型

| 模块     | 技术                     |
| -------- | ------------------------ |
| 运行环境 | Node.js (>=18)           |
| Web 框架 | Express                  |
| 请求方式 | fetch（原生）            |
| 流处理   | ReadableStream           |
| 通信方式 | SSE（text/event-stream） |

---

## 📁 三、项目结构（最简）

```
server/
├── server.js
├── package.json
└── .env
```

---

## ⚙️ 四、环境准备

### 1️⃣ 初始化项目

```bash
npm init -y
npm install express
```

---

### 2️⃣ Node 版本要求

```bash
node -v
# >= 18（必须支持 fetch）
```

---

### 3️⃣ 配置 API Key

创建 `.env` 文件：

```
DEEPSEEK_API_KEY=你的API_KEY
```

---

## 🚀 五、核心代码（最小实现）

### server.js

```js
import express from "express";
import dotenv from "dotenv";

dotenv.config();

const app = express();

app.use(express.json());

app.post("/chat", async (req, res) => {
  const { messages } = req.body;

  try {
    // 1️⃣ 请求 DeepSeek（开启流式）
    const response = await fetch(
      "https://api.deepseek.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          messages,
          stream: true,
        }),
      },
    );

    // 2️⃣ 设置 SSE 头
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    // 3️⃣ 读取流
    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);

      // 4️⃣ 转发给前端
      res.write(`data: ${chunk}\n\n`);
    }

    // 5️⃣ 结束响应
    res.end();
  } catch (error) {
    console.error("error:", error);

    res.status(500).json({
      error: "请求失败",
    });
  }
});

app.listen(3000, () => {
  console.log("🚀 server running at http://localhost:3000");
});
```

---

## 📡 六、接口说明

### POST `/chat`

---

### 请求参数

```json
{
  "messages": [{ "role": "user", "content": "你好" }]
}
```

---

### 响应类型

#### ✅ 流式（SSE）

```
data: {...}
data: {...}
data: {...}
```

---

## 🌊 七、流式实现原理

---

### 1️⃣ 什么是 SSE？

SSE（Server-Sent Events）是一种服务器向客户端**持续推送数据**的技术。

---

### 2️⃣ 实现关键点

```js
res.setHeader("Content-Type", "text/event-stream");
```

---

### 3️⃣ 数据格式

```txt
data: 内容

data: 内容

```

（注意必须有两个换行）

---

### 4️⃣ 数据流转过程

```
DeepSeek API（流）
        ↓
ReadableStream
        ↓
Node.js 转发
        ↓
前端实时接收
```

---

## 🧠 八、多轮对话说明

---

### 原理

通过 `messages` 维护上下文：

```json
[
  { "role": "user", "content": "你好" },
  { "role": "assistant", "content": "你好，有什么可以帮你？" },
  { "role": "user", "content": "今天天气怎么样？" }
]
```

---

### 注意点

- 每次请求都要传完整 `messages`
- 后端无需存储（最小实现）

---

## ⚠️ 九、常见问题

---

### ❌ 1. 没有流式效果？

检查：

- 是否设置 `stream: true`
- 是否使用 `getReader()`

---

### ❌ 2. 前端解析报错？

原因：

- 流数据是分块的（JSON 可能不完整）

解决：

```js
try {
  JSON.parse(data);
} catch {}
```

---

### ❌ 3. 请求无响应？

检查：

- 是否设置 `text/event-stream`
- 是否调用 `res.end()`

---

## 🔐 十、安全说明

---

### 为什么必须走后端？

- API Key 不能暴露在前端
- 防止被滥用

---

## 🧩 十一、可选优化（非必须）

---

### 1️⃣ 超时控制

```js
const controller = new AbortController();
setTimeout(() => controller.abort(), 10000);
```

---

### 2️⃣ 日志打印

```js
console.log("messages:", messages);
```

---

### 3️⃣ 错误处理增强

```js
if (!response.ok) {
  throw new Error("API 请求失败");
}
```

---

## 🏁 十二、总结

---

### ✅ 当前实现能力

- ✔ AI 聊天
- ✔ 流式输出
- ✔ 多轮对话
- ✔ 最小可运行

---

### 🚀 一句话描述（可用于简历）

> 基于 Node.js 实现 AI 聊天后端服务，通过 SSE 与 ReadableStream 实现流式输出，并支持多轮对话上下文传递

---

## 🎯 下一步建议

- 前端实现流式渲染
- 增加聊天 UI（气泡）
- 自动滚动优化体验

---

**到这里，你已经有一个可以跑的 AI Chat 后端了 ✅**
