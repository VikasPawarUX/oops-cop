import test from 'node:test';
import assert from 'node:assert/strict';
import { newFlight, fly, letGo, FLIGHT } from '../src/flight.js';

const LANES = 2.94, go = (opt, secs = 2.5, dt = 1 / 60, x = 0, to = LANES) => { const f = newFlight(x), at = []; for (let t = 0; t < secs; t += dt) { fly(f, to, dt, opt); at.push({ ...f }); } return at; };
test('the helicopter gathers speed and eases off instead of jumping across', () => {
  for (const keen of [false, true]) { const at = go({ keen }); let was = { x: 0, v: 0 }; for (const f of at) { assert.ok(Math.abs(f.x - was.x) < 0.25, 'a jump'); assert.ok(Math.abs(f.v - was.v) <= FLIGHT.push / 60 + 1e-9, 'a jolt'); was = f; }
    const top = at.reduce((m, f) => Math.max(m, f.v), 0), when = at.findIndex((f) => f.v === top); assert.ok(when > 3 && at[0].v < top / 3, 'it has to build up'); assert.ok(Math.max(...at.map((f) => f.x)) < LANES * 1.06, 'it hardly overshoots'); assert.ok(Math.abs(at.at(-1).x - LANES) < 0.05); }
});
test('it is over its lane before it lets go', () => { const at = go({ keen: true }, 0.65); assert.ok(at.at(-1).x > LANES * 0.8, `${at.at(-1).x}`); });
test('it leans into the move, then back the other way to stop, and ends up level', () => {
  const at = go({ keen: true }, 4), left = go({ keen: true }, 4, 1 / 60, 0, -LANES); assert.ok(at[8].bank < -0.04); assert.ok(at.some((f) => f.bank > 0.004)); assert.ok(Math.abs(at.at(-1).bank) < 0.01); at.forEach((f, i) => { assert.ok(Math.abs(f.bank) <= FLIGHT.bank.most); assert.ok(Math.abs(f.bank + left[i].bank) < 1e-9); });
});
test('the container trails behind, swings past, and settles', () => {
  const at = go({ keen: true }, 6), low = Math.min(...at.map((f) => f.swing)), high = Math.max(...at.map((f) => f.swing)); assert.ok(low < -0.08 && high > 0.08, `${low} ${high}`); assert.ok(Math.max(-low, high) < FLIGHT.swing.most); assert.ok(at.findIndex((f) => f.swing === low) < at.findIndex((f) => f.swing === high)); assert.ok(Math.abs(at.at(-1).swing) < 0.01);
});
test('a slow phone sees the same flight, and letting go makes it bob', () => {
  const a = go({ keen: true }, 1, 1 / 120).at(-1), b = go({ keen: true }, 1, 1 / 20).at(-1); assert.ok(Math.abs(a.x - b.x) < 0.1); const f = newFlight(); letGo(f); let top = 0; for (let i = 0; i < 180; i++) { fly(f, 0, 1 / 60); top = Math.max(top, f.lift); } assert.ok(top > 0.2 && top < 0.8, `${top}`); assert.ok(Math.abs(f.lift) < 0.02);
});
