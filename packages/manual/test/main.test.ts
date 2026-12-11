import assert from "node:assert/strict";
import test from "node:test";
import { run } from "../src/main.ts";
import type { ChatResponse } from "@tool-lab/core/types";

test("run devuelve una respuesta final sin ejecutar herramientas", async () => {
  const answer = await run("Hola", {
    chatCompletion: async () => ({
      choices: [
        {
          finish_reason: "stop",
          message: {
            role: "assistant",
            content: "Hola, ¿en qué puedo ayudarte?",
          },
        },
      ],
    }),
  });

  assert.equal(answer, "Hola, ¿en qué puedo ayudarte?");
});

test("run ejecuta una tool call y continúa hasta stop", async () => {
  let calls = 0;
  const result = await run("¿Cuánto es 25 por 4?", {
    chatCompletion: async () => {
      calls++;
      if (calls === 1) {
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
    executeTool: (name, rawArgs) => {
      assert.equal(name, "calculate");
      assert.equal(rawArgs, '{"a":25,"b":4,"op":"*"}');
      return "100";
    },
  });

  assert.equal(result, "25 por 4 es 100.");
  assert.equal(calls, 2);
});

test("run puede procesar varias tool calls en una iteración", async () => {
  let calls = 0;
  const toolResults: string[] = [];
  const result = await run("Dos cálculos", {
    chatCompletion: async () => {
      calls++;
      if (calls === 1) {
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
                      arguments: '{"a":2,"b":3,"op":"+"}',
                    },
                  },
                  {
                    id: "call-2",
                    type: "function",
                    function: {
                      name: "calculate",
                      arguments: '{"a":4,"b":5,"op":"*"}',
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
            message: { role: "assistant", content: "Listo" },
          },
        ],
      } satisfies ChatResponse;
    },
    executeTool: (_name, rawArgs) => {
      const value = rawArgs.includes('"op":"+"') ? "5" : "20";
      toolResults.push(value);
      return value;
    },
  });

  assert.equal(result, "Listo");
  assert.deepEqual(toolResults, ["5", "20"]);
});

test("run rechaza finish_reason inesperados", async () => {
  await assert.rejects(
    run("Genera mucho", {
      chatCompletion: async () => ({
        choices: [
          {
            finish_reason: "length",
            message: { role: "assistant", content: null },
          },
        ],
      }),
    }),
    /Unexpected finish_reason: length/,
  );
});

test("run respeta el límite máximo de iteraciones", async () => {
  await assert.rejects(
    run("Sigue llamando herramientas", {
      maxIterations: 2,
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
                    name: "calculate",
                    arguments: '{"a":1,"b":1,"op":"+"}',
                  },
                },
              ],
            },
          },
        ],
      }),
      executeTool: () => "2",
    }),
    /Max iterations exceeded/,
  );
});
