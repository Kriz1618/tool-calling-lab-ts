export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string; // string JSON, no objeto
  };
}

const calculateSchema = {
  type: 'object',
  properties: {
    a: { type: 'number', description: 'Primer operando' },
    b: { type: 'number', description: 'Segundo operando' },
    op: {
      type: 'string',
      enum: ['+', '-', '*', '/'],
      description: 'Operación aritmética a realizar',
    },
  },
  required: ['a', 'b', 'op'],
} as const;

const weatherSchema = {
  type: 'object',
  properties: {
    city: {
      type: 'string',
      description: 'City name to get weather for (e.g., "London", "Tokyo")',
    },
    unit: {
      type: 'string',
      enum: ['celsius', 'fahrenheit'],
      description: 'Temperature unit. Defaults to celsius.',
    },
  },
  required: ['city'],
} as const;

export const TOOLS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'calculate',
      description:
        'Realiza operaciones aritméticas básicas entre dos números. No soporta expresiones complejas ni variables.',
      parameters: calculateSchema,
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description:
        'Gets current weather for a city. Only supports major cities. Returns temperature and conditions.',
      parameters: weatherSchema,
    },
  },
];

function calculate(args: { a: number; b: number; op: string }): string {
  const { a, b, op } = args;
  switch (op) {
    case '+': return String(a + b);
    case '-': return String(a - b);
    case '*': return String(a * b);
    case '/':
      if (b === 0) throw new Error('División por cero no permitida');
      return String(a / b);
    default:
      throw new Error(`Operación no soportada: ${op}`);
  }
}

function getWeather(args: { city: string; unit?: string }): string {
  const { city, unit = 'celsius' } = args;
  // Mock data—no real API needed for learning the protocol
  const mockWeather: Record<string, { temp: number; condition: string }> = {
    london: { temp: 15, condition: 'cloudy' },
    tokyo: { temp: 22, condition: 'sunny' },
    'new york': { temp: 18, condition: 'rainy' },
  };

  const data = mockWeather[city.toLowerCase()];
  if (!data) {
    return `Weather data not available for "${city}". Supported: London, Tokyo, New York.`;
  }

  const temp =
    unit === 'fahrenheit'
      ? Math.round((data.temp * 9) / 5 + 32)
      : data.temp;

  return `${city}: ${temp}°${unit === 'fahrenheit' ? 'F' : 'C'}, ${data.condition}`;
}

const REGISTRY: Record<string, (args: any) => string> = {
  calculate,
  get_weather: getWeather,
};

export function executeTool(name: string, rawArgs: string): string {
  const fn = REGISTRY[name];
  if (!fn) throw new Error(`Tool desconocida: ${name}`);
  const args = JSON.parse(rawArgs);
  return fn(args);
}
