# AGENTS.md

## Project Goal

This repository is a TypeScript laboratory for testing tool calling with Groq.
Keep changes small, predictable, and easy to verify.

## Architecture and Responsibilities

- Keep responsibilities separate:
  - `src/intent.ts`: deterministic intent classification.
  - `src/llm.ts`: HTTP communication, message/response types, and retries.
  - `src/tools.ts`: tool definitions and local execution.
  - `src/main.ts`: general tool-calling flow orchestration.
  - `src/deterministic.ts`: deterministic flow with forced tool selection.
- Do not mix HTTP logic, intent selection, tool registration, and execution in the same module.
- Extract small functions with clear responsibilities when a function starts managing several steps.
- Keep CLI entry points separate from reusable logic.

## Dependencies and Testability

- Use dependency injection for external functions such as `chatCompletion` and `executeTool`.
- Test options must allow each dependency to be replaced without making real calls.
- Preserve compatibility with existing conventions when integrating new options.
- Tests must not depend on the network, API keys, or external services.

## TypeScript

- Respect `strict: true` and verify the project with `npm run typecheck`.
- Preserve the types defined in `src/llm.ts` and `src/tools.ts`; avoid `any`.
- If a value is external or unknown, validate its structure before accessing specific properties.
- Use `satisfies` and explicit types when they help preserve a response contract.
- Do not modify `tsconfig.json` or the module format without a demonstrated need.

## Error Handling

- Fail explicitly for invalid responses, tools, or states.
- Include the expected name and received value in errors when relevant.
- Use specific, stable messages because tests may match them with regular expressions.
- Do not swallow errors or use empty responses as fallbacks.
- Distinguish transient from permanent errors:
  - Retry HTTP 429 rate limits and HTTP 5xx errors.
  - Retry only network errors with recognized codes.
  - Do not retry generic `TypeError` instances or validation errors.

## Tool calling

- Keep `TOOLS` as the primary source for the schema exposed to the model.
- Tool arguments are serialized JSON as a `string`; do not pass them as objects.
- Validate unexpected calls against the forced tool name.
- After executing tools, continue the flow by adding `tool` role messages and their `tool_call_id`.
- Preserve the iteration limit and reject unsupported `finish_reason` values.

## Tests

- Use `node:test` and `node:assert/strict`.
- Add focused tests for every new or corrected behavior.
- Reproduce cases with local mocks without accessing Groq.
- Check the observable result and relevant details, such as the forced tool and call count.
- For contract changes, add both positive and negative tests.
- Always run at least:

```bash
npm test
npm run typecheck
```

## Change Workflow

- Read the implementation and related tests first.
- Fix the root cause, not only the failed assertion.
- Avoid changes unrelated to the requested problem.
- Preserve existing names, style, and patterns.
- Update the README or directly related documentation when public behavior changes.
