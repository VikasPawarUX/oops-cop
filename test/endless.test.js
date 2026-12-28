import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/road.js';
import * as C from '../src/chase.js';
import * as E from '../src/endless.js';

const kept = new Map(), lay = (n) => { if (!kept.has(n)) kept.set(n, R.layout(n)); return kept.get(n); }; // many runs share their sections
// Somebody who looks ahead and drives by the rules, with nothing told to them about how the road was made.
function drive(seed, metres, each = () => {}) {
  const run = E.newEndless(seed, lay); let plan = [], k = 0;
  const things = () => [...run.list.filter((e) => !e.hit && e.m > run.D - 60 && e.m < run.D + 6 * run.cfg.v), ...run.rams.filter((q) => !q.done).map(C.ramWall), ...run.drops.filter((q) => !q.done && q.lane !== null).map((q) => C.dropWall(q))];
  const look = (D, lane, pads, secs = 4) => { if (run.hot > 0.3) return { taps: [] }; for (const pad of pads) { const w = R.solve(things(), D, D + secs * run.cfg.v, run.cfg.v, { lanes: [lane === 0, lane === 1], pad }); if (w) return w; } return null; };
  while (!run.over && run.D < metres) {
    if (++k % 6 === 0 && run.p === run.lane && !run.air) { plan = look(run.D, run.lane, [0.1, 0.05, 0])?.taps || []; if (run.lit && run.beam.meter > 0.2 && (!plan.length || plan[0] - run.D > 0.45 * run.cfg.v) && !C.boxedIn(run) && look(run.D + (R.SWITCH + 0.05) * run.cfg.v, 1 - run.lane, [0.08])) { R.tap(run); plan = []; } }
    if (plan.length && run.D >= plan[0] - 0.02 * run.cfg.v) { R.tap(run); plan = []; } each(run, R.step(run, 1 / 120));
  } return run;
}
test('endless can be driven on and on, across every join', () => {
  for (const seed of [1, 2, 3, 4]) { let sections = 0, part = null, most = 0, kinds = new Set(); const run = drive(seed, 14000, (r) => { if (r.part !== part) { part = r.part; sections++; if (part.finale) kinds.add(part.finale); } most = Math.max(most, r.list.length); }); assert.equal(run.over, null, `run ${seed}: ${run.over} at ${run.D.toFixed(0)} m, section ${sections} (level ${run.part.level}, from ${run.part.from.toFixed(0)} to ${run.part.to.toFixed(0)})`); assert.ok(sections >= 8); assert.equal(kinds.size, 4, 'every kind of chase'); assert.ok(most < 420, `the road behind has to be cleared: ${most}`); }
});
test('whichever lane the player leaves a section in, the next one can be entered', () => {
  for (const seed of [5, 6, 7, 8, 9, 10]) { const run = E.newEndless(seed, lay); while (run.endless.made < 12) E.extend(run); const { parts } = run.endless; for (let i = 1; i < parts.length; i++) { const p = parts[i], v = p.cfg.v, gap = (p.from - parts[i - 1].to) / v; assert.ok(gap < 2.3); const near = run.list.filter((e) => e.m > p.from - 5 * v && e.m < p.from + 10 * v); for (const lane of [0, 1]) { const lanes = [lane === 0, lane === 1], start = parts[i - 1].to - 0.2 * v; if (R.solve(near.filter((e) => e.id < p.first), start, start + 0.3 * v, v, { lanes })) assert.ok(R.solve(near, start, p.from + 5 * v, v, { lanes, pad: 0.03 }), `run ${seed}, join ${i}, lane ${lane}`); } } }
});
test('it gets harder, is never twice the same, and speeds up as it goes', () => {
  const a = Array.from({ length: 12 }, (_, k) => E.levelAt(1, k)), b = Array.from({ length: 12 }, (_, k) => E.levelAt(2, k)); assert.notDeepEqual(a, b); assert.deepEqual(a, Array.from({ length: 12 }, (_, k) => E.levelAt(1, k))); assert.ok(a[11] > a[5] && a[5] > a[0]); a.forEach((n, k) => assert.equal(C.finaleOf(n) || '', E.ENDLESS.order[k % 8])); for (let k = 0; k < 200; k++) assert.ok(E.levelAt(3, k) > 0);
  const run = E.newEndless(1, lay), slow = R.paceOf(run); run.D = 9000; assert.ok(R.paceOf(run) > slow + 0.2);
});
