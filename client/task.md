下面给你一份可以直接放到你项目里的“实现思路文档”（偏设计与步骤，不是成品代码）。你可以按这个自己手写。

---

# Vue3 + TS 前端实现思路（对接 AI Chat SSE 后端）

## 1. 目标与边界

### 目标

- 基于 `Vue3 + TypeScript` 实现一个最小聊天前端
- 对接后端 `POST /chat`
- 支持流式显示（边生成边渲染）
- 支持多轮对话（前端维护 `messages`）

### 非目标（先不做）

- 登录、鉴权体系
- 会话持久化到数据库
- 复杂 UI 动画与主题系统

---

## 2. 架构拆分

将前端分为四层，避免逻辑堆在 `App.vue`：

- **视图层（UI）**：输入区、消息列表、发送/停止按钮、错误提示
- **状态层（State）**：`messages`、`input`、`loading`、`error`、`controller`
- **请求层（API）**：封装 `chatStream(messages, callbacks)`
- **解析层（SSE Parser）**：将 chunk 拆为 event，并提取模型增量文本

推荐最小目录：

- `src/App.vue`
- `src/types/chat.ts`
- `src/api/chat.ts`
- `src/utils/sse.ts`

---

## 3. 数据模型设计

统一消息结构，便于维护：

- `role`: `"user" | "assistant" | "system"`
- `content`: `string`
- `id`（可选）：用于列表渲染和更新定位
- `createdAt`（可选）：后续排序和展示时间

前端维护一个 `messages` 数组：

- 用户发送时追加一条 `user`
- 同时追加一条空的 `assistant`
- 流式返回时持续 append 到最后这条 `assistant.content`

---

## 4. 核心交互流程（发送一次消息）

1. 校验输入（空文本直接返回）
2. 写入用户消息到 `messages`
3. 预创建一条空 assistant 消息（用于承接流）
4. 设置 `loading = true`，清空 `error`
5. 调用 `chatStream(messages, { onText, onError, onDone })`
6. `onText` 每收到增量就 append 到 assistant 消息
7. `onDone` 或异常时 `loading = false`

---

## 5. 流式解析策略（重点）

后端是 SSE 格式：`data: ...\n\n`。  
注意：网络传输是分块的，**每个 chunk 不一定是完整事件**。

### 必做机制：字符串缓冲区

- 准备 `buffer: string`
- 每次收到 chunk：`buffer += chunk`
- 用 `\n\n` 切出完整 event
- 剩余半截 event 保留在 `buffer` 等下次继续拼

### 每个 event 的处理

- 只处理 `data:` 开头行
- 去掉前缀得到 `payload`
- `payload === "[DONE]"` -> 结束
- 否则尝试 JSON 解析
- 从事件中提取增量文本（例如 `choices[0].delta.content`）
- 提取成功就回调给 UI 追加显示

### 容错原则

- `try/catch` 包裹 JSON.parse
- 非法片段忽略，不中断整条会话

---

## 6. API 封装建议

封装一个流式函数，UI 不直接关心 fetch 细节。

函数职责建议：

- 发起 `POST /api/chat`
- 处理非 2xx 响应（尽可能解析错误体）
- 读取 `ReadableStream`
- 调用解析器提取文本增量
- 通过回调或事件把文本推给上层

参数建议：

- 输入：`messages`、`signal`
- 回调：`onText(text)`、`onDone()`、`onError(err)`

---

## 7. 工程关键点

### 7.1 代理与跨域

开发期用 Vite 代理：

- 前端请求 `/api/chat`
- Vite 转发到 `http://localhost:3000/chat`

### 7.2 中断生成

- 每次发送前创建新的 `AbortController`
- 点击“停止”调用 `controller.abort()`
- `finally` 中清理 controller

### 7.3 防重复提交

- `loading` 时禁用发送按钮
- 键盘事件中也加防抖/状态判断

### 7.4 错误处理分层

- 网络层：HTTP 状态、解析错误体
- 解析层：坏块容错跳过
- UI 层：统一显示短错误文案

### 7.5 自动滚动

- 每次 assistant 文本更新后滚动到底部
- 可通过 `nextTick + scrollIntoView` 实现

---

## 8. 页面最小组成

- 消息区域：循环渲染 `messages`
- 输入区域：`textarea`
- 操作区：发送按钮、停止按钮、清空会话按钮（可选）
- 状态区：`loading` 提示、`error` 文本

渲染策略：

- `user` 与 `assistant` 分样式
- assistant 支持长文本换行（`white-space: pre-wrap`）

---

## 9. 开发步骤（建议按顺序）

1. 先实现单轮请求（不流式，验证通路）
2. 再接入流式读取和基础解析
3. 再改成消息列表 + 多轮上下文
4. 最后补中断、错误提示、自动滚动与样式

---

## 10. 联调检查清单

- 后端 `npm start` 后，`GET /` 返回健康 JSON
- 前端请求地址是 `/api/chat`（不是硬编码错端口）
- 请求体包含完整 `messages`
- 浏览器 Network 能看到持续下载（stream）
- 控制台无持续 JSON parse 崩溃
- 结束时 `loading` 状态恢复

---

## 11. 常见问题与定位

- **现象：一次性全量返回，不是流式**  
  排查：前端是否使用 `getReader()` 循环读；是否被中间层缓冲。

- **现象：多轮不生效**  
  排查：每次请求是否仅传最后一句；应传完整上下文。

- **现象：解析报错多**  
  原因：把 chunk 当完整 JSON；需先按 SSE event 边界切分。

- **现象：跨域报错**  
  处理：优先用 Vite 代理；或后端显式加 CORS。

---

## 12. 下一步可扩展

- 会话列表（多会话切换）
- 本地持久化（localStorage）
- Markdown 渲染与代码高亮
- Token 计数、速率限制提示
- 重试与网络恢复策略

---

如果你愿意，我下一条可以给你一版“**更细的任务拆解清单**”（按文件维度：`App.vue` 要做什么、`api/chat.ts` 要做什么、`utils/sse.ts` 要做什么），你可以边写边勾选。
