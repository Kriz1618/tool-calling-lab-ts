# Tool Calling Lab (TypeScript)

A small laboratory for demonstrating the **tool calling** protocol between a TypeScript application and Groq's OpenAI-compatible API.

## What It Does

The script:

1. Reads the text supplied through the terminal.
2. Builds the initial message with the `user` role.
3. Sends the message and tool catalog to Groq.
4. If the response has `finish_reason: "stop"`, it returns the final text.
5. If it has `finish_reason: "tool_calls"`, it executes each requested tool and adds the results to the history as `tool` messages.
6. Calls Groq again with the updated history until it receives a final response.
7. Stops after five iterations or when it receives an unexpected `finish_reason`.

### Available Tools

- `calculate`: adds, subtracts, multiplies, or divides two numbers.
- `get_weather`: simulated weather information for `London`, `Tokyo`, and `New York`.

The weather service does not use an external API: the data is stored in memory so the focus stays on the calling protocol.

## Requirements

- Node.js 22 or later, because the project executes `.ts` files directly.
- A Groq API key.

## Installation

```bash
npm install
cp .env.example .env
```

Edit `.env` and replace the `GROQ_API_KEY` value:

```dotenv
GROQ_API_KEY=your_api_key
GROQ_MODEL=openai/gpt-oss-20b
```

`GROQ_MODEL` is optional.

## Usage

Run a default question with the fetch-based implementation:

```bash
npm run start:manual
```

Run custom input:

```bash
npm run start:manual -- "How much is 25 times 4?"
npm run start:manual -- "What is the weather in Tokyo?"
npm run start:manual -- "What is the weather in Madrid?"
```

The text after `--` is joined to form the message.

To log requests and responses during the flow:

```bash
npm run start:manual -- --debug "How much is 25 times 4?"
```

Compare the fetch-based implementation with the official SDK:

```bash
npm run start:manual -- "How much is 25 times 4?"
npm run start:sdk -- "How much is 25 times 4?"
```

Compare the model response with the deterministic version using the same question:

```bash
npm run start:manual -- "How much is 25 times 4?"
npm run deterministic -- "How much is 25 times 4?"
```

The deterministic version routes weather or calculation questions to a tool using local rules and forces that tool in the LLM call. The model generates the tool arguments and writes the final response, but does not choose which tool to use.

## Structure

- `packages/core/src/tools.ts`: shared tool catalog and local execution.
- `packages/core/src/types.ts`: shared message, tool, and API error types.
- `packages/manual/src/main.ts`: fetch-based orchestration loop and CLI entry point.
- `packages/manual/src/deterministic.ts` and `packages/manual/src/intent.ts`: forced tool selection and deterministic routing.
- `packages/manual/src/llm.ts`: Groq HTTP calls and retries for network, HTTP 429, and 5xx errors.
- `packages/manual/test/`: unit tests for the manual flows.
- `packages/sdk/src/main.ts`: orchestration using the official `groq-sdk`.

## Tests

The tests use `node:test` and do not make real calls to Groq.

```bash
npm run test
npm run typecheck
```

The fetch-based and SDK entry points can be run with:

```bash
npm run start:manual -- "How much is 25 times 4?"
npm run start:sdk -- "How much is 25 times 4?"
```

The cases cover:

- final responses without tools;
- one tool call followed by a final response;
- multiple tool calls in the same iteration;
- valid calculations and division by zero;
- weather in Celsius and Fahrenheit;
- unavailable cities;
- unknown tools or invalid JSON;
- Groq HTTP errors;
- unexpected `finish_reason` values;
- exhaustion of the iteration limit.
