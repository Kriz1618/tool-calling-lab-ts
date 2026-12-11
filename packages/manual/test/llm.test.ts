import assert from "node:assert/strict";
import test from "node:test";
import { chatCompletion } from "../src/llm.ts";
import type { ChatResponse } from "@tool-lab/core/types";

test("chatCompletion sends the request and returns JSON", async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl = "";
  let requestInit: RequestInit | undefined;

  globalThis.fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    requestUrl = String(input);
    requestInit = init;
    return new Response(
      JSON.stringify({
        choices: [
          {
            finish_reason: "stop",
            message: { role: "assistant", content: "ok" },
          },
        ],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  }) as typeof fetch;

  try {
    const response = await chatCompletion(
      [{ role: "user", content: "Hola" }],
      [
        {
          type: "function",
          function: { name: "test", description: "test", parameters: {} },
        },
      ],
    );

    assert.equal(requestUrl, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(requestInit?.method, "POST");
    assert.equal(requestInit?.headers instanceof Headers, false);
    assert.equal(response.choices[0]?.message.content, "ok");

    const body = JSON.parse(String(requestInit?.body));
    assert.equal(body.messages[0].content, "Hola");
    assert.equal(body.tool_choice, "auto");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("chatCompletion forwards a forced tool choice to the API", async () => {
  const originalFetch = globalThis.fetch;
  let requestInit: RequestInit | undefined;
  globalThis.fetch = (async (
    _input: string | URL | Request,
    init?: RequestInit,
  ) => {
    requestInit = init;
    return new Response(JSON.stringify({ choices: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  try {
    await chatCompletion(
      [{ role: "user", content: "¿Cuánto es 25 por 4?" }],
      undefined,
      undefined,
      { type: "function", function: { name: "calculate" } },
    );

    const body = JSON.parse(String(requestInit?.body));
    assert.deepEqual(body.tool_choice, {
      type: "function",
      function: { name: "calculate" },
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("chatCompletion includes the status and body for HTTP errors", async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = (async () => {
    requestCount++;
    return new Response("bad api key", { status: 401 });
  }) as typeof fetch;

  try {
    await assert.rejects(
      chatCompletion([{ role: "user", content: "Hola" }]),
      /Groq API error 401: bad api key/,
    );
    assert.equal(requestCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("chatCompletion retries 429 and succeeds when the rate limit clears", async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = (async () => {
    requestCount++;
    if (requestCount === 1) {
      return new Response("rate limit exceeded", {
        status: 429,
        headers: { "Retry-After": "0" },
      });
    }
    return new Response(
      JSON.stringify({
        choices: [
          {
            finish_reason: "stop",
            message: { role: "assistant", content: "ok" },
          },
        ],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  }) as typeof fetch;

  try {
    const response = await chatCompletion([{ role: "user", content: "Hola" }]);

    assert.equal(requestCount, 2);
    assert.equal(response.choices[0]?.message.content, "ok");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("chatCompletion retries network errors with a recognized code", async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  const networkError = new TypeError("fetch failed", {
    cause: Object.assign(new Error("socket reset"), { code: "ECONNRESET" }),
  });
  globalThis.fetch = (async () => {
    requestCount++;
    if (requestCount === 1) throw networkError;
    return new Response(
      JSON.stringify({
        choices: [
          {
            finish_reason: "stop",
            message: { role: "assistant", content: "ok" },
          },
        ],
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  }) as typeof fetch;

  try {
    const response = await chatCompletion([{ role: "user", content: "Hola" }]);

    assert.equal(requestCount, 2);
    assert.equal(response.choices[0]?.message.content, "ok");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("chatCompletion does not retry TypeErrors without a recognized network code", async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = (async () => {
    requestCount++;
    throw new TypeError("invalid request");
  }) as typeof fetch;

  try {
    await assert.rejects(
      chatCompletion([{ role: "user", content: "Hola" }]),
      /invalid request/,
    );
    assert.equal(requestCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
