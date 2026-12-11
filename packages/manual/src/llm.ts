import { GroqApiError } from "@tool-lab/core/types";
import type {
  ChatMessage,
  ChatResponse,
  ToolChoice,
} from "@tool-lab/core/types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL ?? "openai/gpt-oss-20b";
const MAX_RETRIES = 3;

function isRetryable(error: unknown): boolean {
  if (error instanceof GroqApiError) {
    return error.status === 429 || error.status >= 500;
  }

  if (!(error instanceof TypeError)) return false;

  let current: unknown = error;
  for (
    let depth = 0;
    depth < 4 && current && typeof current === "object";
    depth++
  ) {
    const code =
      "code" in current ? (current as { code?: unknown }).code : undefined;
    if (
      typeof code === "string" &&
      (code === "ECONNRESET" ||
        code === "ECONNREFUSED" ||
        code === "ETIMEDOUT" ||
        code === "EAI_AGAIN" ||
        code === "UND_ERR_CONNECT_TIMEOUT")
    ) {
      return true;
    }

    current =
      "cause" in current ? (current as { cause?: unknown }).cause : undefined;
  }

  return false;
}

function getRetryAfterMs(value: string | null): number | undefined {
  if (!value?.trim()) return undefined;

  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp)
    ? undefined
    : Math.max(0, timestamp - Date.now());
}

async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = MAX_RETRIES,
): Promise<T> {
  let retries = 0;

  while (true) {
    try {
      return await fn();
    } catch (error) {
      if (retries >= maxRetries || !isRetryable(error)) throw error;

      const retryAfterMs =
        error instanceof GroqApiError
          ? getRetryAfterMs(error.retryAfter)
          : undefined;
      const backoffMs =
        Math.min(30_000, 1_000 * 2 ** retries) + Math.random() * 1_000;
      await new Promise((resolve) =>
        setTimeout(resolve, retryAfterMs ?? backoffMs),
      );
      retries++;
    }
  }
}

export async function chatCompletion(
  messages: ChatMessage[],
  tools?: unknown[],
  max_tokens?: number | null,
  toolChoice: ToolChoice = "auto",
): Promise<ChatResponse> {
  return retryWithBackoff(async () => {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages,
        tools,
        tool_choice: toolChoice,
        temperature: 0,
        max_tokens: max_tokens ?? null,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      throw new GroqApiError(res.status, body, res.headers.get("retry-after"));
    }

    return (await res.json()) as ChatResponse;
  });
}
