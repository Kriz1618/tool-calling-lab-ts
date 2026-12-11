import { chatCompletion } from "./llm.ts";
import type { ChatMessage, ToolCall } from "@tool-lab/core/types";
import { TOOLS, executeTool } from "@tool-lab/core/tools";
import { pathToFileURL } from "node:url";

const MAX_ITERATIONS = 5;
const DEBUG = process.argv.includes("--debug");

type ChatCompletion = typeof chatCompletion;
type ExecuteTool = typeof executeTool;

export interface RunOptions {
  chatCompletion?: ChatCompletion;
  executeTool?: ExecuteTool;
  maxIterations?: number;
  debug?: boolean;
}

export async function run(
  userInput: string,
  options: RunOptions = {},
): Promise<string> {
  const requestCompletion = options.chatCompletion ?? chatCompletion;
  const runTool = options.executeTool ?? executeTool;
  const maxIterations = options.maxIterations ?? MAX_ITERATIONS;
  const debug = options.debug ?? DEBUG;

  function log(...args: unknown[]) {
    if (debug) console.log("[debug]", ...args);
  }

  const messages: ChatMessage[] = [{ role: "user", content: userInput }];

  for (let i = 0; i < maxIterations; i++) {
    log("Request messages:", JSON.stringify(messages, null, 2));

    const response = await requestCompletion(messages, TOOLS);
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

      for (const call of toolCalls as ToolCall[]) {
        log(
          `Executing tool ${call.function.name} with args ${call.function.arguments}`,
        );
        const result = runTool(call.function.name, call.function.arguments);
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: result,
        });
      }
      continue;
    }

    // finish_reason === 'length' u otro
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
