import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/road.js';
import * as C from '../src/chase.js';
import { rng } from '../src/logic.js';
import { planOf } from '../src/tour.js';
import { CHARACTERS } from '../src/characters.js';
import { CARS } from '../src/unlocks.js';

const LEVELS = [...Array.from({ length: 45 }, (_, i) => i + 1), 60, 63, 90, 99, 150, 252, 501];
// Follows the way through, a little early or late; "each" looks at every step.
function drive(level, { off = 0, until = () => false, each = () => {}, taps = R.layout(level).way } = {}) {
  const run = R.newRun(level), r = rng(level), at = taps.map((d) => d + (r() * 2 - 1) * off * run.cfg.v), seen = {}; let i = 0;
  while (!run.over && !until(run)) { while (i < at.length && run.D >= at[i]) { R.tap(run); i++; } const ev = R.step(run, 1 / 120); if (ev) seen[ev.type] = (seen[ev.type] || 0) + 1; each(run, ev); } return { run, seen };
}
test('every ram and every container can be dodged by driving well, even with shaky hands', () => {
  let rams = 0, drops = 0; for (const n of LEVELS) for (const off of [0, 0.05]) { if (C.finaleOf(n) === 'searchlight') continue; const { run } = drive(n, { off }); assert.equal(run.over, 'won', `level ${n}`); assert.equal(run.bumps, 0, `level ${n}: rammed`); rams += run.dodged; drops += run.drops.length; } assert.ok(rams > 100 && drops > 30, `${rams} ${drops}`);
});
test('rams start small, grow in number, and always hit traffic that is really there', () => {
  for (const n of LEVELS) { const { rams, list } = R.layout(n), v = R.configOf(n).v; if (n < C.CHASE.ram.from && C.finaleOf(n) !== 'truck') assert.equal(rams.length, 0); for (const q of rams) { const e = list[q.hit]; assert.ok(e.r > 0 && e.lane === q.lane && q.at <= q.end); assert.ok((q.end - q.at) / v <= C.CHASE.ram.lead + 1e-9); assert.ok(Math.abs(C.ramAt(q, q.end, v)) < 0.3); } for (let i = 1; i < rams.length; i++) assert.ok(rams[i].end - rams[i - 1].end > 4 * v); }
  const mean = (a, b) => { let k = 0; for (let n = a; n <= b; n++) k += R.layout(n).rams.length; return k / (b - a + 1); }; assert.ok(mean(40, 50) > mean(4, 12));
});
test('staying put when a ram comes costs the clean run, but is never the end on its own', () => {
  const n = LEVELS.find((q) => R.layout(q).rams.some((r) => r.end - r.at > 3)), ram = R.layout(n).rams.find((r) => r.end - r.at > 3), { way } = R.layout(n), late = way.map((t) => (Math.abs(t - ram.end) < 45 && t < ram.end && t === way.filter((q) => q < ram.end).at(-1) ? ram.at + 0.3 : t)); let hit = null; drive(n, { taps: late, until: (r) => r.D > ram.end + 2, each: (r, ev) => { if (ev?.type === 'rammed') hit = { bumps: r.bumps, over: r.over }; } }); assert.deepEqual(hit, { bumps: 1, over: null });
});
test('a ram damages the car, a second one wrecks it, and swerving into one counts', () => {
  const n = LEVELS.find((q) => R.layout(q).rams.length > 1), fresh = () => { const run = R.newRun(n); run.list = run.list.map((e) => ({ ...e, m: e.m + 1e6 })); run.gap = 26; return run; }, v = R.configOf(n).v;
  const until = (run, D) => { let last = null; while (!run.over && run.D < D) { const ev = R.step(run, 1 / 120); if (ev?.ram) last = ev.type; } return last; }, put = (run, m) => Object.assign(run.rams[0], { lane: 0, at: m, end: m + 0.28 * v, hit: 0 });
  const stay = fresh(); stay.rams.length = 2; put(stay, 150); Object.assign(stay.rams[1], { lane: 0, at: 400, end: 400 + 0.28 * v, hit: 1 }); assert.equal(until(stay, 300), 'rammed'); assert.equal(stay.damage, 1); assert.equal(stay.over, null); assert.equal(until(stay, 500), 'wrecked'); assert.equal(stay.over, 'wrecked');
  const swerve = fresh(); swerve.rams.length = 1; put(swerve, 150); swerve.rams[0].end = 150 + v; until(swerve, 150 - 0.5 * v); R.tap(swerve); until(swerve, 151); assert.equal(swerve.damage, 0); R.tap(swerve); assert.equal(until(swerve, 148 + v), 'rammed');
});
test('a dodge is only a dodge when the player made it, and the later the better', () => {
  const n = LEVELS.find((q) => R.layout(q).rams.length > 1), v = R.configOf(n).v, end = 150 + 0.28 * v, go = (tapAt) => { const run = R.newRun(n); run.list = run.list.map((e) => ({ ...e, m: e.m + 1e6 })); run.coins = []; run.rams.length = 1; Object.assign(run.rams[0], { lane: 0, at: 150, end, hit: 0 }); let ev = null, done = false; while (!run.over && run.D < 220) { if (!done && run.D >= tapAt) { R.tap(run); done = true; } const x = R.step(run, 1 / 120); if (x?.ram) ev = x; } return { run, ev }; };
  const idle = go(0); assert.equal(idle.ev, null); assert.equal(idle.run.dodged, 0); assert.equal(idle.run.fever, 0); assert.equal(idle.run.list[0].hit, false); // already safe: left alone, no praise
  const soon = go(end - 1.5 * v), nice = go(end - 0.9 * v), late = go(end - 0.4 * v); assert.deepEqual([soon, nice, late].map((q) => [q.ev.type, q.ev.grade, q.run.damage]), [['dodge', 0, 0], ['dodge', 1, 0], ['dodge', 2, 0]]); assert.ok(late.run.fever > nice.run.fever && nice.run.fever > soon.run.fever);
});
test('every country ends in a big chase, they come round often on the way, and all four kinds take turns', () => {
  let since = 0, was = null; for (let n = 1; n <= 1500; n++) { if (n <= C.CALM) { assert.equal(C.finaleOf(n), null); continue; } const p = planOf(n), f = C.finaleOf(n); if (p.last) assert.ok(f, `level ${n}`); if (p.part === 1) assert.ok(!f, `level ${n}: a chase on arrival`); if (f) { if (was) assert.equal(f, C.FINALES[(C.FINALES.indexOf(was) + 1) % 4], `level ${n}`); was = f; since = 0; } else assert.ok(++since < 4, `no chase around ${n}`); }
  const of = (kind) => Array.from({ length: 60 }, (_, i) => i + 1).filter((n) => C.finaleOf(n) === kind);
  for (const n of of('airdrop')) assert.ok(R.layout(n).drops.length >= 3, `level ${n}`); for (const n of of('truck')) assert.ok(R.layout(n).rams.length >= 2, `level ${n}: ${R.layout(n).rams.length} rams`); for (const n of of('roadblock')) { const { list } = R.layout(n), { goal, v } = R.configOf(n); assert.ok(list.filter((e) => e.cop).length >= 3, `level ${n}`); assert.ok(list.some((e) => e.type === 'ramp' && e.m > goal - 9 * v), `level ${n}: no last jump`); }
});
test('Fever comes at least once a level, breaks through everything, pays double and lets go only where it is safe', () => {
  for (const n of LEVELS) { const { run, seen } = drive(n); assert.ok(run.fevers >= 1, `level ${n}: no Fever`); assert.ok(seen.fever <= 4); }
  for (const n of [2, 7, 14, 22, 31, 48, 90]) {
    const { run } = drive(n, { until: (r) => r.hot > 0 }), before = run.extra + run.got; if (run.over) continue; let steps = 0; while (run.hot && !run.over) { R.step(run, 1 / 120); steps++; } assert.ok(!['crash', 'caught'].includes(run.over), `level ${n}: crashed in Fever`); if (run.over) continue; assert.ok(steps >= C.CHASE.fever.secs * 120 - 2, 'too short'); assert.ok(steps < 15 * 120, `level ${n}: ${steps / 120} s`); assert.ok(run.smashed > 0 && run.extra + run.got > before);
    // From here there has to be a way on.
    const near = run.list.filter((e) => !e.hit); assert.ok(R.solve(near, run.D, Math.min(run.cfg.goal, run.D + 2.5 * run.cfg.v), run.cfg.v, { lanes: [!run.lane, !!run.lane] }), `level ${n}: dropped into a wall`);
  }
});
test('Fever never lets go between a missed ramp and its roadblock', () => {
  const run = R.newRun(12), ramp = R.layout(12).list.find((e) => e.type === 'ramp'); for (const lane of [0, 1]) for (let D = ramp.m - ramp.l + 1; D < ramp.m + ramp.l + ramp.fly; D += 2) { Object.assign(run, { D, lane, p: lane, x: R.xOf(lane), air: null }); assert.equal(C.clearAhead(run), false, `${(D - ramp.m).toFixed(0)} m past it`); }
});
// Two ways of driving that each go for one star: taking every car as late as it can be taken, and hitting everything in sight during Fever.
function showOff(n, kind) {
  const run = R.newRun(n), v = run.cfg.v; let k = 0, plan = [];
  while (!run.over) {
    if (++k % 4 === 0 && run.p === run.lane && !run.air) {
      if (kind === 'smash' && run.hot > 0.9) { plan = []; const next = (lane) => Math.min(...run.list.filter((e) => !e.hit && !e.over && e.type !== 'boost' && e.type !== 'ramp' && (e.to ?? e.lane) === lane).map((e) => R.along(e, run.D)).filter((m) => m > run.D + (lane === run.lane ? 0 : R.SWITCH * v))); if (next(1 - run.lane) < next(run.lane) - 4) R.tap(run); }
      else { const near = [...run.list.filter((e) => !e.hit && e.m > run.D - 60 && e.m < run.D + 5.5 * v), ...run.rams.filter((q) => !q.done).map(C.ramWall), ...run.drops.filter((q) => !q.done && q.lane !== null).map((q) => C.dropWall(q))], to = Math.min(run.cfg.goal, run.D + 3.2 * v); plan = to - run.D < 3 ? [] : (R.solve(near, run.D, to, v, { lanes: [run.lane === 0, run.lane === 1], pad: run.cfg.window * 0.12 }) || R.solve(near, run.D, to, v, { lanes: [run.lane === 0, run.lane === 1] }))?.taps || []; }
    }
    if (plan.length && run.D >= plan[0] - 0.01 * v) { R.tap(run); plan = []; } R.step(run, 1 / 120);
  } return run;
}
test('the second star changes from level to level, and can really be had on every one', () => {
  const kinds = {}; for (let n = 1; n <= 60; n++) { const { kind, need } = C.task(R.newRun(n)); (kinds[kind] ||= []).push(n); assert.ok(need > 0); if (n <= C.CHASE.stars.plain) assert.equal(kind, 'coins'); }
  assert.deepEqual(Object.values(kinds).map((q) => q.length > 15), [true, true, true]); const short = [];
  for (const kind of ['close', 'smash']) for (const n of [...kinds[kind], ...[90, 151, 300, 1000].map((m) => [m, m + 1, m + 2].find((q) => C.taskOf(q) === kind))]) { if (C.finaleOf(n) === 'searchlight') continue; const run = showOff(n, kind), had = C.taskDone(run, kind), { need } = C.task(run); if (had < need) short.push(`${kind} ${n}: ${had} of ${need} ${run.over}`); }
  assert.deepEqual(short, []); const free = { ...R.newRun(1), cfg: { ...R.configOf(5), goal: Infinity } }; assert.equal(C.task(free).kind, 'coins');
});
test('three stars: finishing, most of the coins, and no hits, each on its own', () => {
  const won = { cfg: R.configOf(1), over: 'won', got: 100, coins: { length: 100 }, bumps: 0 }; assert.equal(C.starsOf(won), 7); assert.equal(C.starsOf({ ...won, bumps: 1 }), 3); assert.equal(C.starsOf({ ...won, got: 10 }), 5); assert.equal(C.starsOf({ ...won, over: 'crash' }), 0); assert.equal(C.countStars(5), 2);
  const run = R.newRun(4); run.got = 10; assert.equal(R.rewards(run, { first: false }).total, 10); assert.equal(R.rewards(run, { fresh: 2 }).total, R.configOf(4).coins + 10 + 2 * C.CHASE.stars.pay);
});
test('every car has a horn, a trail and a Fever of its own', () => {
  assert.deepEqual(Object.keys(CHARACTERS), Object.keys(CARS)); const all = Object.values(CHARACTERS); for (const k of ['horn', 'trail', 'fever']) assert.equal(new Set(all.map((c) => JSON.stringify(c[k]))).size, all.length);
});
