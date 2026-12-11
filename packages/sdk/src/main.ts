/**
 * This version uses the official groq-sdk. Compare with packages/manual to see what the SDK abstracts.
 */
import Groq, { APIError } from "groq-sdk";
import type { ChatCompletionMessageParam } from "groq-sdk/resources/chat/completions";
import { TOOLS, executeTool } from "@tool-lab/core/tools";
import { pathToFileURL } from "node:url";

const MAX_ITERATIONS = 5;
const DEBUG = process.argv.includes("--debug");
const GROQ_MODEL = process.env.GROQ_MODEL ?? "openai/gpt-oss-20b";
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function run(userInput: string): Promise<string> {
  function log(...args: unknown[]) {
    if (DEBUG) console.log("[debug]", ...args);
  }

  const messages: ChatCompletionMessageParam[] = [
    { role: "user", content: userInput },
  ];

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    log("Request messages:", JSON.stringify(messages, null, 2));

    let response;
    try {
      response = await groq.chat.completions.create({
        model: GROQ_MODEL,
        messages,
        tools: TOOLS,
        tool_choice: "auto",
        temperature: 0,
      });
    } catch (error) {
      if (error instanceof APIError && error.status === 401) {
        throw new Error(`Groq API error 401: ${error.message}`, {
          cause: error,
        });
      }
      throw error;
    }

    const choice = response.choices[0];
    log("Response choice:", JSON.stringify(choice, null, 2));

    if (choice.finish_reason === "stop") {
      return choice.message.content ?? "";
    }

    if (choice.finish_reason === "tool_calls") {
      const toolCalls = choice.message.tool_calls ?? [];
      messages.push({
        role: "assistant",
        content: choice.message.content,
        tool_calls: toolCalls,
      });

      for (const call of toolCalls) {
        log(
          `Executing tool ${call.function.name} with args ${call.function.arguments}`,
        );
        const result = executeTool(call.function.name, call.function.arguments);
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: result,
        });
      }
      continue;
    }

    throw new Error(`Unexpected finish_reason: ${choice.finish_reason}`);
  }

  throw new Error("Max iterations exceeded");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const input =
    process.argv
      .slice(2)
      .filter((a) => a !== "--debug")
      .join(" ") || "¿Cuánto es 25 por 4?";

  run(input)
    .then((answer) => console.log("\nAnswer:", answer))
    .catch((err: unknown) => {
      console.error("Error:", err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
