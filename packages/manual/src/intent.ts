// src/intent.ts
export type ToolName = "calculate" | "get_weather";

const PATTERNS = {
  weather: /\b(?:weather|clima|tiempo|temperatura|temperature)\b/i,
  calculation:
    /\b(?:calculate|calculation|calcula(?:r)?|cu[aá]nto\s+es|suma|sum|resta|subtract|multiplica(?:r)?|multiply|divide|dividir)\b/i,
  arithmetic:
    /-?\d+(?:[.,]\d+)?\s*(?:\+|-|\*|\/|×|÷|más|mas|menos|plus|minus|times|por|entre|dividido\s+por|divided\s+by|multiplicado\s+por|multiplied\s+by)\s*-?\d+/i,
};

export function selectTool(input: string): ToolName {
  const wantsWeather = PATTERNS.weather.test(input);
  const wantsCalculation =
    PATTERNS.calculation.test(input) || PATTERNS.arithmetic.test(input);

  if (wantsWeather && wantsCalculation) {
    throw new Error("Cannot deterministically select a single tool");
  }
  if (wantsWeather) return "get_weather";
  if (wantsCalculation) return "calculate";
  throw new Error("No deterministic tool route matches this input");
}
