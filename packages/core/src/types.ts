export interface ChatMessage {
  role: "user" | "assistant" | "tool" | "system";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: unknown[];
}

export interface ChatResponse {
  choices: Array<{
    finish_reason: "stop" | "tool_calls" | "length" | string;
    message: {
      role: string;
      content: string | null;
      tool_calls?: Array<{
        id: string;
        type: "function";
        function: { name: string; arguments: string };
      }>;
    };
  }>;
}

export type ToolChoice =
  "auto" | "none" | { type: "function"; function: { name: string } };

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export class GroqApiError extends Error {
  readonly status: number;
  readonly retryAfter: string | null;

  constructor(status: number, body: string, retryAfter: string | null) {
    super(`Groq API error ${status}: ${body}`);
    this.name = "GroqApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}
