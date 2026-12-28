import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECIPES, RATE } from '../src/foley.js';

const code = readFileSync(new URL('../src/audio.js', import.meta.url), 'utf8');
test('every recording is clean, loud enough and ends in silence, or loops without a click', () => {
  const loops = new Set([...code.matchAll(/loop\('([a-z0-9]+)'/g)].map((m) => m[1])); assert.ok(loops.size >= 7);
  for (const n in RECIPES) {
    const y = RECIPES[n](); let top = 0, step = 0, bad = 0; for (let i = 0; i < y.length; i++) { if (!Number.isFinite(y[i])) bad++; top = Math.max(top, Math.abs(y[i])); if (i) step = Math.max(step, Math.abs(y[i] - y[i - 1])); }
    assert.equal(bad, 0, n); assert.ok(top > 0.98 && top < 1.02, `${n} peaks at ${top}`); if (loops.has(n)) assert.ok(Math.abs(y[0] - y[y.length - 1]) <= step, `${n} clicks as it goes round`); else assert.ok(Math.abs(y[y.length - 1]) < 0.01, `${n} is cut off`);
  }
});
test('every recording asked for exists, and none is left over', () => {
  const asked = new Set([...code.matchAll(/(?:shot|loop)\('([a-z0-9]+)'/g)].map((m) => m[1])); for (const m of code.matchAll(/any\('([a-z]+)', (\d)/g)) for (let i = 0; i < +m[2]; i++) asked.add(m[1] + i);
  assert.deepEqual([...asked].sort(), Object.keys(RECIPES).sort()); assert.equal(RATE, 44100);
});
