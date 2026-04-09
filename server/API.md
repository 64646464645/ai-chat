# AI Chat 后端接口文档

本文档说明当前后端对前端暴露的接口，以及前端如何正确调用。

---

## 1. 接口总览

后端当前提供以下 HTTP 接口：

- `GET /`：健康检查
- `POST /chat`：AI 聊天（SSE 流式返回）

服务默认地址：

- `http://localhost:3000`

---

## 2. `GET /` 健康检查

用于判断后端是否启动成功。

### 请求

- Method: `GET`
- URL: `/`
- Body: 无

### 响应

- Status: `200`
- Content-Type: `application/json`

示例：

```json
{
  "status": "ok",
  "service": "ai-chat-server"
}
```

---

## 3. `POST /chat` 聊天接口（流式）

### 3.1 请求说明

- Method: `POST`
- URL: `/chat`
- Content-Type: `application/json`

请求体：

```json
{
  "messages": [
    { "role": "user", "content": "你好" }
  ]
}
```

`messages` 规则：

- 必须是非空数组
- 每项建议包含：
  - `role`: `system | user | assistant`
  - `content`: 字符串
- 多轮对话时，每次请求都要传完整上下文（后端不存储会话）

---

### 3.2 成功响应说明（SSE）

成功时后端会返回：

- Status: `200`
- Content-Type: `text/event-stream; charset=utf-8`
- 连接保持，持续推送数据块

SSE 数据格式：

```txt
data: <chunk>

data: <chunk>

```

注意：每条 `data:` 事件后面有两个换行（`\n\n`）。

---

### 3.3 失败响应说明（JSON）

1) 参数错误（例如 `messages` 为空）：

- Status: `400`

```json
{
  "error": "messages 必须是非空数组"
}
```

2) 服务端未配置 Key：

- Status: `500`

```json
{
  "error": "服务端未配置 DEEPSEEK_API_KEY"
}
```

3) 上游模型接口失败：

- Status: 上游返回码（如 `401`、`429`、`500`）

```json
{
  "error": "DeepSeek API 请求失败",
  "detail": "..."
}
```

---

## 4. 前端如何调用

下面示例使用 `fetch` + `ReadableStream` 读取 SSE 文本流。

```javascript
async function chat(messages, onChunk) {
  const resp = await fetch("http://localhost:3000/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ messages })
  });

  if (!resp.ok) {
    let detail = "";
    try {
      const err = await resp.json();
      detail = err.error || JSON.stringify(err);
    } catch {
      detail = await resp.text();
    }
    throw new Error(`请求失败: ${resp.status} ${detail}`);
  }

  if (!resp.body) {
    throw new Error("浏览器不支持流式读取");
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const text = decoder.decode(value, { stream: true });
    onChunk(text); // 把文本片段交给 UI 逐步渲染
  }
}
```

调用示例：

```javascript
const messages = [
  { role: "user", content: "你好，帮我介绍一下 SSE" }
];

chat(messages, (chunk) => {
  console.log("收到流片段:", chunk);
});
```

---

## 5. 常见前端处理建议

- 流式数据按块到达，单个块不一定是完整 JSON，不要强依赖每块都能 `JSON.parse`
- UI 层建议做增量渲染（边收边显示）
- 若前端和后端端口不同，需要后端加 CORS（当前最小实现未启用）
- 调试时先访问 `GET /` 确认服务在线，再调 `POST /chat`

---

## 6. curl 测试

PowerShell / 命令行可用：

```bash
curl -N -X POST "http://localhost:3000/chat" ^
  -H "Content-Type: application/json" ^
  -d "{\"messages\":[{\"role\":\"user\",\"content\":\"你好\"}]}"
```

说明：

- `-N` 用于关闭缓冲，便于观察流式输出

