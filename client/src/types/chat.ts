// 聊天消息角色：系统提示、用户输入、助手输出
export type ChatRole = "system" | "user" | "assistant";

// 单条聊天消息结构
export interface ChatMessage {
  // 消息发送方角色
  role: ChatRole;
  // 消息文本内容
  content: string;
}

// 流式聊天回调配置
export interface ChatStreamOptions {
  // 用于中断请求（停止生成）
  signal?: AbortSignal;
  // 收到增量文本时触发
  onText?: (text: string) => void;
  // 流式读取结束时触发
  onDone?: () => void;
  // 请求或解析异常时触发
  onError?: (error: Error) => void;
}