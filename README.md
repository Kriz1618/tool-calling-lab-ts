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

Run a default question:

```bash
npm start
```

Run custom input:

```bash
npm start -- "How much is 25 times 4?"
npm start -- "What is the weather in Tokyo?"
npm start -- "What is the weather in Madrid?"
```

The text after `--` is joined to form the message.

To log requests and responses during the flow:

```bash
npm start -- --debug "How much is 25 times 4?"
```

For development, use:

```bash
npm run dev
```

Compare the model response with the deterministic version using the same question:

```bash
npm start -- "How much is 25 times 4?"
npm run deterministic -- "How much is 25 times 4?"
```

The deterministic version routes weather or calculation questions to a tool using local rules and forces that tool in the LLM call. The model generates the tool arguments and writes the final response, but does not choose which tool to use.

## Structure

- `src/main.ts`: orchestration loop, iteration limit, and CLI entry point.
- `src/deterministic.ts`: local tool selection and forced tool selection for comparison with the LLM-based version.
- `src/llm.ts`: Groq HTTP calls, types, and retries for network, HTTP 429, and 5xx errors.
- `src/tools.ts`: tool catalog and local execution.
- `test/`: unit tests for the different flows.

## Tests

The tests use `node:test` and do not make real calls to Groq.

```bash
npm test
npm run typecheck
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
