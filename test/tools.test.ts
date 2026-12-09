import assert from 'node:assert/strict';
import test from 'node:test';
import { executeTool, TOOLS } from '../src/tools.ts';

test('expone calculate y get_weather con schemas válidos', () => {
  assert.deepEqual(TOOLS.map((tool) => tool.function.name), ['calculate', 'get_weather']);
});

test('calculate ejecuta las operaciones soportadas', () => {
  assert.equal(executeTool('calculate', '{"a":25,"b":4,"op":"*"}'), '100');
  assert.equal(executeTool('calculate', '{"a":10,"b":3,"op":"+"}'), '13');
  assert.equal(executeTool('calculate', '{"a":10,"b":3,"op":"-"}'), '7');
  assert.equal(executeTool('calculate', '{"a":10,"b":4,"op":"/"}'), '2.5');
});

test('calculate rechaza división por cero y operaciones desconocidas', () => {
  assert.throws(
    () => executeTool('calculate', '{"a":1,"b":0,"op":"/"}'),
    /División por cero/,
  );
  assert.throws(
    () => executeTool('calculate', '{"a":1,"b":2,"op":"%"}'),
    /Operación no soportada/,
  );
});

test('get_weather devuelve Celsius por defecto', () => {
  assert.equal(
    executeTool('get_weather', '{"city":"Tokyo"}'),
    'Tokyo: 22°C, sunny',
  );
});

test('get_weather convierte a Fahrenheit', () => {
  assert.equal(
    executeTool('get_weather', '{"city":"London","unit":"fahrenheit"}'),
    'London: 59°F, cloudy',
  );
});

test('get_weather responde cuando la ciudad no está disponible', () => {
  assert.equal(
    executeTool('get_weather', '{"city":"Madrid"}'),
    'Weather data not available for "Madrid". Supported: London, Tokyo, New York.',
  );
});

test('executeTool rechaza herramientas y JSON desconocidos', () => {
  assert.throws(
    () => executeTool('unknown', '{}'),
    /Tool desconocida/,
  );
  assert.throws(
    () => executeTool('calculate', '{'),
    SyntaxError,
  );
});
