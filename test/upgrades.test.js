import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';

const pip = { id: 'pip', mult: 1 }, full = { engine: 5, turbo: 5, tyres: 5, bumper: 2 };
const slot = { pay: 100, value: 100 }, near = { astride: false, cover: 1, off: 0.9, ang: 0.15 };

test('a car without parts drives exactly as before', () => {
  for (const car of [pip, { mult: 3, window: 0.4, tough: 1 }, { mult: 2, combo: 0.6 }]) for (const streak of [1, 3]) assert.equal(L.payout(near, slot, streak, L.tuned(car)).total, L.payout(near, slot, streak, car).total);
});
test('each part lifts its own number and nothing else', () => {
  const base = L.statsOf(L.tuned(pip));
  L.PARTS.forEach((p, i) => L.statsOf(L.tuned(pip, { [p.id]: 1 })).forEach((s, j) => (i === j ? assert.ok(s.part > base[j].part, p.id) : assert.deepEqual(s, base[j]))));
});
test('parts pay off in play', () => {
  const pay = (fitted, streak = 1) => L.payout(near, slot, streak, L.tuned(pip, fitted)).total;
  assert.ok(pay({ engine: 1 }) > pay()); assert.ok(pay({ turbo: 1 }, 3) > pay({}, 3)); assert.ok(pay({ tyres: 1 }) > pay()); assert.equal(L.tuned(pip, { bumper: 2 }).tough, 2);
});
test('buying takes the money, stops at the top and never goes into debt', () => {
  const save = { shells: 150, ride: 'pip', parts: {} };
  assert.equal(L.fitPart(save, 'engine'), 100); assert.deepEqual([save.shells, save.parts.pip.engine], [50, 1]);
  assert.equal(L.fitPart(save, 'engine'), 0); assert.deepEqual([save.shells, save.parts.pip.engine], [50, 1]);
  save.shells = 1e6; for (let i = 0; i < 9; i++) for (const p of L.PARTS) L.fitPart(save, p.id); assert.deepEqual(save.parts.pip, full); assert.equal(L.partState('engine', save.parts.pip).cost, null);
});
test('parts stay with their car, and a damaged save is harmless', () => {
  const save = { shells: 500, ride: 'pip', parts: {} }; L.fitPart(save, 'turbo'); save.ride = 'zip'; assert.equal(L.partState('turbo', save.parts.zip).at, 0);
  assert.deepEqual(L.tuned(pip, { engine: 'x', turbo: -3, tyres: 99 }), { ...L.tuned(pip, { tyres: 5 }) });
});
