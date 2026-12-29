import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/road.js';
import * as C from '../src/chase.js';

const chases = (kind, up) => Array.from({ length: up }, (_, i) => i + 1).filter((n) => C.finaleOf(n) === kind), some = (kind, first, more) => { const all = chases(kind, 700); return [...all.slice(0, first), ...Array.from({ length: more }, (_, i) => all[Math.floor(first + ((all.length - first) * (i + 0.5)) / more)])]; };
const DROPS = some('airdrop', 10, 6), LIGHTS = some('searchlight', 8, 4), NIGHT = LIGHTS[4], t = C.CHASE.drop;
const empty = (n) => { const run = R.newRun(n); run.list = []; run.rams = []; run.coins = []; run.gap = 26; return run; };
// Someone who reads the traffic. hop: the meter level at which they get out of the light, when there is room.
function drive(n, hop) {
  const run = R.newRun(n), v = run.cfg.v, P = run.cfg.window * 0.3, goal = run.cfg.goal; let peak = 0, k = 0, plan = [], hops = 0, lost = 0;
  const look = (D, lane, pads) => { if (D > goal - 3 || run.hot > 0.3) return { taps: [] }; const near = [...run.list.filter((e) => !e.hit && e.m > D - 60 && e.m < D + 5.5 * v), ...run.rams.filter((q) => !q.done).map(C.ramWall)]; for (const pad of pads) { const w = R.solve(near, D, Math.min(goal, D + 3.4 * v), v, { lanes: [lane === 0, lane === 1], pad }); if (w) return w; } return null; };
  while (!run.over) {
    if (++k % 5 === 0 && run.p === run.lane && !run.air) { plan = look(run.D, run.lane, [P, P * 0.5, 0])?.taps || []; if (run.lit && run.beam.meter > hop && (!plan.length || plan[0] - run.D > 0.45 * v) && !C.boxedIn(run) && look(run.D + (R.SWITCH + 0.05) * v, 1 - run.lane, [P * 0.7])) { R.tap(run); hops++; plan = []; } }
    if (plan.length && run.D >= plan[0] - 0.02 * v) { R.tap(run); plan = []; } const ev = R.step(run, 1 / 120); if (ev?.type === 'lost') lost++; peak = Math.max(peak, run.beam.meter);
  } return { over: run.over, peak, hops, lost };
}
test('containers: from either lane there is always a way out, and time to see it', () => {
  let all = 0; for (const n of DROPS) { const { list, drops } = R.layout(n), { v, goal, window } = R.configOf(n); assert.ok(drops.length >= 3, `level ${n}`); all += drops.length;
    drops.forEach((q, i) => { assert.ok((q.m - q.lock) / v >= 1.1); assert.ok(C.dropFair(q, list, v, goal, window * 0.3), `level ${n} at ${q.m}`); if (i) assert.ok(q.m - drops[i - 1].m > 2.6 * v); assert.ok(q.m < goal - v); }); } assert.ok(all > 70, all);
});
test('containers: it comes down on whichever lane the player is in, and only moving helps', () => {
  const n = DROPS[0], go = (moves, first = 0) => { const run = empty(n), v = run.cfg.v; run.drops.length = 1; const q = run.drops[0]; if (first) R.tap(run); const at = moves.map((s) => q.m - s * v); let last = null; while (!run.over && run.D < q.m + 20) { while (at.length && run.D >= at[0]) { R.tap(run); at.shift(); } const ev = R.step(run, 1 / 120); if (ev?.drop && ev.type !== 'locked') last = ev; } return { over: run.over, lane: q.lane, last, run }; };
  for (const lane of [0, 1]) { const still = go([], lane); assert.equal(still.lane, lane); assert.equal(still.over, 'crushed'); assert.equal(go([0.9], lane).last.grade, 0); assert.equal(go([0.6], lane).last.grade, 1); const late = go([0.25], lane); assert.equal(late.last.grade, 2); assert.equal(late.last.pays, 2 * t.pay); assert.equal(late.over, null); }
  assert.equal(go([0.02]).over, 'crushed'); assert.equal(go([0.8, 0.3]).over, 'crushed'); // too late, and straight back under it
  const hot = empty(n); hot.drops.length = 1; hot.hot = 99; while (hot.D < hot.drops[0].m + 9) R.step(hot, 1 / 120); assert.equal(hot.over, null); assert.equal(hot.smashed, 1); // Fever goes through it
});
test('searchlight: it follows the player, fills when seen, drains in the dark, and a full meter is the end', () => {
  for (const n of [LIGHTS[0], NIGHT, LIGHTS.at(-1)]) { const still = empty(n); let lit = 0; while (!still.over) { R.step(still, 1 / 120); lit += still.lit / 120; } assert.equal(still.over, 'blasted'); assert.ok(lit > 1, `level ${n}: only ${lit} s`); }
  const run = empty(LIGHTS[3]); let ev; while (run.beam.meter < 0.5) R.step(run, 1 / 120); const full = run.beam.meter; R.tap(run); let dark = 0; for (let i = 0; i < 60; i++) { R.step(run, 1 / 120); dark += !run.lit; } assert.ok(dark > 40, 'a lane change should shake it off'); assert.ok(run.beam.meter < full); for (let i = 0; i < 90; i++) R.step(run, 1 / 120); assert.ok(run.lit, 'it has to find the player again');
  const free = empty(LIGHTS[0]); let next = 0, lost = 0; while (!free.over && !lost) { if (free.lit && free.beam.meter > 0.4 && free.time > next) { R.tap(free); next = free.time + 0.3; } ev = R.step(free, 1 / 120); lost += ev?.type === 'lost'; if (free.D > 0.9 * free.cfg.goal) break; } assert.equal(free.over, null, 'moving out of it has to be enough');
});
test('searchlight: Fever is no shelter, but moving out of the light still is', () => {
  for (const n of [LIGHTS[0], NIGHT]) { const still = empty(n); while (!still.over) { still.hot = 5; R.step(still, 1 / 120); } assert.equal(still.over, 'blasted', `level ${n}`); }
  const run = empty(LIGHTS[0]); run.list = [{ id: 0, type: 'car', lane: 1, r: 0.999, l: 2, w: 0.9, m: 0, kind: 0 }]; while (!run.over) { run.hot = 5; run.list[0].r = 0; run.list[0].m = run.D + 1; run.list[0].hit = false; R.step(run, 1 / 120); } assert.equal(run.over, 'blasted'); // traffic alongside is no excuse when it can be driven through
  const free = empty(NIGHT); let next = 0, peak = 0; while (!free.over) { free.hot = 5; if (free.lit && free.beam.meter > 0.4 && free.time > next) { R.tap(free); next = free.time + 0.3; } R.step(free, 1 / 120); peak = Math.max(peak, free.beam.meter); } assert.equal(free.over, 'won'); assert.ok(peak < 0.7, `${peak}`);
});
test('searchlight: with traffic alongside and nowhere to go, it can never finish the player off', () => {
  const run = empty(NIGHT); run.list = [{ id: 0, type: 'car', lane: 1, r: 0.999, l: 2, w: 0.9, m: 0, kind: 0 }]; const beside = () => { const e = run.list[0]; e.r = 0; e.m = run.D + 1; }; while (!run.over) { beside(); R.step(run, 1 / 120); assert.ok(run.beam.meter <= C.CHASE.light.cap + 1e-9); } assert.equal(run.over, 'won');
});
test('searchlight: whoever gets out when there is room is never destroyed, quick or slow', () => {
  let hops = 0, lost = 0; for (const n of LIGHTS) for (const at of [0.12, 0.4]) { const a = drive(n, at); assert.equal(a.over, 'won', `level ${n}, ${at}`); assert.ok(a.peak < 0.8, `level ${n}: ${a.peak}`); hops += a.hops; lost += a.lost; } assert.ok(hops > 20 && lost > 8, `${hops} ${lost}`);
});
test('searchlight: the first level with it is a gentle introduction, and it gets harder from there', () => {
  const first = LIGHTS[0], at = (n) => ({ ...R.configOf(n), ...C.newBeam(n), secs: R.configOf(n).goal / R.configOf(n).v, busy: R.layout(n).list.length / (R.configOf(n).goal / R.configOf(n).v), rams: R.layout(n).rams.length }), a = at(first), before = at(first - 1), after = at(first + 1); assert.equal(first, 15);
  for (const q of [before, after]) { assert.ok(a.goal < q.goal * 0.75 && a.v < q.v - 1.5 && a.window > q.window + 0.15); assert.ok(a.busy < q.busy * 0.72, `${a.busy} ${q.busy}`); } assert.equal(a.rams, 0);
  for (let i = 1; i < 4; i++) { const p = at(LIGHTS[i - 1]), q = at(LIGHTS[i]); assert.ok(q.fill < p.fill && q.react <= p.react && q.speed >= p.speed && q.away <= p.away, `level ${LIGHTS[i]}`); } assert.ok(a.fill > 2.8);
});
