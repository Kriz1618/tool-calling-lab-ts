import assert from "node:assert/strict";
import test from "node:test";
import { runDeterministic } from "../src/deterministic.ts";
import type { ChatResponse, ToolChoice } from "@tool-lab/core/types";

test("runDeterministic forces calculate and lets the model provide its arguments", async () => {
  const requestedToolChoices: ToolChoice[] = [];
  let requestCount = 0;

  const answer = await runDeterministic("¿Cuánto es 25 por 4?", {
    chatCompletion: async (_messages, _tools, _maxTokens, toolChoice) => {
      requestedToolChoices.push(toolChoice ?? "auto");
      requestCount++;

      if (requestCount === 1) {
        return {
          choices: [
            {
              finish_reason: "tool_calls",
              message: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "call-1",
                    type: "function",
                    function: {
                      name: "calculate",
                      arguments: '{"a":25,"b":4,"op":"*"}',
                    },
                  },
                ],
              },
            },
          ],
        } satisfies ChatResponse;
      }

      return {
        choices: [
          {
            finish_reason: "stop",
            message: { role: "assistant", content: "25 por 4 es 100." },
          },
        ],
      } satisfies ChatResponse;
    },
  });

  assert.equal(answer, "25 por 4 es 100.");
  assert.deepEqual(requestedToolChoices, [
    { type: "function", function: { name: "calculate" } },
    "none",
  ]);
});

test("runDeterministic forces get_weather for weather questions", async () => {
  let requestCount = 0;
  const requestedToolChoices: ToolChoice[] = [];

  await runDeterministic("¿Qué tiempo hace en Tokyo?", {
    chatCompletion: async (_messages, _tools, _maxTokens, toolChoice) => {
      requestedToolChoices.push(toolChoice ?? "auto");
      requestCount++;

      if (requestCount === 1) {
        return {
          choices: [
            {
              finish_reason: "tool_calls",
              message: {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "call-1",
                    type: "function",
                    function: {
                      name: "get_weather",
                      arguments: '{"city":"Tokyo"}',
                    },
                  },
                ],
              },
            },
          ],
        } satisfies ChatResponse;
      }

      return {
        choices: [
          {
            finish_reason: "stop",
            message: { role: "assistant", content: "Tokyo is sunny." },
          },
        ],
      } satisfies ChatResponse;
    },
  });

  assert.deepEqual(requestedToolChoices, [
    { type: "function", function: { name: "get_weather" } },
    "none",
  ]);
});

test("runDeterministic rejects ambiguous or unsupported questions", async () => {
  await assert.rejects(runDeterministic("Hola"), /No deterministic tool route/);
  await assert.rejects(
    runDeterministic("What is the weather and calculate 2 + 2?"),
    /Cannot deterministically select a single tool/,
  );
});

test("runDeterministic rejects a tool call that differs from the forced tool", async () => {
  await assert.rejects(
    runDeterministic("¿Cuánto es 25 por 4?", {
      chatCompletion: async () => ({
        choices: [
          {
            finish_reason: "tool_calls",
            message: {
              role: "assistant",
              content: null,
              tool_calls: [
                {
                  id: "call-1",
                  type: "function",
                  function: {
                    name: "get_weather",
                    arguments: '{"city":"Tokyo"}',
                  },
                },
              ],
            },
          },
        ],
      }),
    }),
    /Unexpected tool call "get_weather"; expected "calculate"/,
  );
});
