// src/deterministic.ts
import { chatCompletion } from "./llm.ts";
import type { ChatMessage, ToolChoice } from "@tool-lab/core/types";
import { TOOLS, executeTool } from "@tool-lab/core/tools";
import { selectTool } from "./intent.ts";

type Deps = {
  chat: typeof chatCompletion;
  runTool: typeof executeTool;
};

export interface DeterministicOptions {
  chatCompletion?: typeof chatCompletion;
  executeTool?: typeof executeTool;
  chat?: typeof chatCompletion;
  runTool?: typeof executeTool;
}

const defaultDeps: Deps = { chat: chatCompletion, runTool: executeTool };

async function forceToolCall(
  input: string,
  toolName: string,
  deps: Deps,
): Promise<{ messages: ChatMessage[]; result: string }> {
  const messages: ChatMessage[] = [{ role: "user", content: input }];
  const forced: ToolChoice = { type: "function", function: { name: toolName } };

  const response = await deps.chat(messages, TOOLS, undefined, forced);
  const choice = response.choices[0];
  if (!choice) throw new Error("No choices returned");
  if (choice.finish_reason !== "tool_calls") {
    throw new Error(`Expected tool call, got ${choice.finish_reason}`);
  }

  const calls = choice.message.tool_calls ?? [];
  if (calls.length === 0) throw new Error("No tool calls returned");

  messages.push({
    role: "assistant",
    content: choice.message.content,
    tool_calls: calls,
  });

  let lastResult = "";
  for (const call of calls) {
    if (call.function.name !== toolName) {
      throw new Error(
        `Unexpected tool call "${call.function.name}"; expected "${toolName}"`,
      );
    }
    lastResult = deps.runTool(call.function.name, call.function.arguments);
    messages.push({ role: "tool", tool_call_id: call.id, content: lastResult });
  }

  return { messages, result: lastResult };
}

async function finalize(messages: ChatMessage[], deps: Deps): Promise<string> {
  const response = await deps.chat(messages, TOOLS, undefined, "none");
  const choice = response.choices[0];
  if (!choice) throw new Error("No choices returned");
  if (choice.finish_reason !== "stop") {
    throw new Error(`Unexpected finish_reason: ${choice.finish_reason}`);
  }
  return choice.message.content ?? "";
}

export async function runDeterministic(
  input: string,
  options: DeterministicOptions = {},
): Promise<string> {
  const deps: Deps = {
    chat: options.chatCompletion ?? options.chat ?? defaultDeps.chat,
    runTool: options.executeTool ?? options.runTool ?? defaultDeps.runTool,
  };
  const toolName = selectTool(input);
  const { messages } = await forceToolCall(input, toolName, deps);
  return finalize(messages, deps);
}
