import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSteady, chaseTo } from '../src/steady.js';
const near = (a, b, d) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);

test('times rounded to whole milliseconds are evened out, and no time is lost', () => {
  for (const hz of [60, 75, 90, 120, 144]) {
    const even = makeSteady(); let real = 0, was = 0, sum = 0, last = 0, worst = 0; for (let i = 1; i <= 600; i++) { real = Math.round(i * 1000 / hz); const got = even(real - was); was = real; sum += got; if (i > 60) worst = Math.max(worst, Math.abs(got - last) * hz / 1000); last = got; }
    near(sum, real, 3); assert.ok(worst < 0.03, `${hz}: jumps by ${worst}`);
  }
});
test('a late picture counts in full, and a new pace is learnt', () => {
  const even = makeSteady(); for (let i = 0; i < 60; i++) even(16.7); near(even(50), 50, 0.1); near(even(16.7), 16.7, 0.1); let sum = 0; for (let i = 0; i < 100; i++) sum += even(33.3); near(sum, 3330, 1);
});
test('following something ends in the same place at any number of pictures', () => {
  const go = (n) => { let x = 0, a = 0; for (let i = 1; i <= n; i++) { const b = 30 * i / n; x = chaseTo(x, a, b, 29 / n); a = b; } return x; }; for (const n of [30, 75, 144]) near(go(n), go(60), 1e-9); assert.equal(chaseTo(5, 1, 1, 0), 5);
});
