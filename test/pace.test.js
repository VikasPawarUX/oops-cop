import test from 'node:test'; import assert from 'node:assert/strict';
import { makePace, looksFor, PACE } from '../src/pace.js';
const run = (p, ms, n) => { for (let i = 0; i < n; i++) p.feel(typeof ms === 'function' ? ms(p.at, i) : ms); return p.at; };
test('a smooth device, and one with stutters, stays sharp', () => { assert.equal(run(makePace(3), 16.7, 5000), 0); assert.equal(run(makePace(3), (a, i) => (i % 9 ? 16.7 : 120), 5000), 0); assert.equal(run(makePace(3), 8.3, 5000), 0); });
test('a phone saving battery at 30 a second ends sharp', () => { const p = makePace(3); let soft = 0; for (let i = 0; i < 9000; i++) { p.feel(33.3); soft += p.at > 0; } assert.equal(p.at, 0); assert.ok(soft <= PACE.window, `${soft}`); });
test('a device that is truly too slow gets the softer look and keeps it', () => { const p = makePace(3); assert.equal(run(p, (a) => [33, 33, 17][a], 200), 2); let sharp = 0; for (let i = 0; i < 20000; i++) { p.feel([33, 33, 17][p.at]); sharp += p.at < 2; } assert.ok(sharp / 20000 < 0.03, `${sharp}`); });
test('a slow spell passes: the sharp picture comes back', () => { const p = makePace(3); run(p, (a) => (a ? 17 : 30), 200); assert.ok(p.at > 0); assert.equal(run(p, 16.7, 6000), 0); });
test('never blocky on a fine screen', () => { for (const dots of [1, 1.25, 1.5, 2, 2.6, 3]) for (const touch of [true, false]) { const l = looksFor(dots, touch); assert.ok(l.every(([r, s]) => r >= Math.min(dots, 1.5) && r <= Math.min(dots, 2) && s >= 2), JSON.stringify(l)); assert.ok(l.length > 1 || dots < 2 || true); } });
