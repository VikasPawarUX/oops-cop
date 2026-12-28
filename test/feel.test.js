import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/road.js';
import * as C from '../src/chase.js';
import { PATTERNS, uses } from '../src/patterns.js';
import { rng } from '../src/logic.js';
import { TOUR, COUNTRIES, planOf as tourPlan } from '../src/tour.js';

const LEVELS = [...Array.from({ length: 60 }, (_, i) => i + 1), 75, 100, 125, 180, 250, 400, 500, 777, 1000, 2500, 10000, 123456];
const copy = (o) => JSON.parse(JSON.stringify(o));
// Drives a level through the real rules, tapping where told, each tap late or early by up to "off" seconds.
function drive(level, taps, off = 0, seed = 1) {
  const run = R.newRun(level), r = rng(seed), at = taps.map((d) => d + (r() * 2 - 1) * off * run.cfg.v); let i = 0;
  while (!run.over) { while (i < at.length && run.D >= at[i]) { R.tap(run); i++; } R.step(run, 1 / 120); } return run;
}
// A person: sees what blocks the lane ahead, and moves over some seconds before reaching it, if the other lane is clear.
function person(level, { early, wobble, slips }, seed) {
  const run = R.newRun(level), v = run.cfg.v, r = rng(seed * 97 + level); let plan = new Map(); if (early < 0) early = run.cfg.window * -early; // a practised player pulls out part way through the gap
  while (!run.over) {
    const mid = run.p > 0 && run.p < 1, ahead = run.list.filter((e) => { const g = R.along(e, run.D) - run.D; return g > -3 && g < R.SIGHT && !e.hit && !e.over && e.type !== 'boost' && !(run.D < e.drop); }), ramp = !run.air && ahead.find((e) => e.type === 'ramp' && R.along(e, run.D) + e.l > run.D && e.m - run.D < 30 + v * 0.1); if (ramp) { if (run.lane !== ramp.lane && !ahead.some((o) => o.type !== 'ramp' && (o.to ?? o.lane) === ramp.lane && Math.abs(R.along(o, run.D) - run.D) < o.l + R.HERO.l + 0.5)) R.tap(run); if (run.lane === ramp.lane) { R.step(run, 1 / 120); continue; } }
    // The helicopter: out from under a container after a moment to notice, and out of the light once it gets warm.
    const under = run.drops.find((q) => !q.done && q.lane !== null && run.D > q.lock + (0.3 + wobble) * v), clear = () => run.hot > 0.3 || !ahead.some((o) => o.type !== 'ramp' && (o.to ?? o.lane) !== run.lane && Math.abs(R.along(o, run.D) - run.D) < o.l + R.HERO.l + 1.5);
    if (!mid && under && under.lane === run.lane && run.D < under.m && clear()) R.tap(run); if (!mid && run.lit && run.beam.meter > 0.3 + wobble && run.p === run.lane && !C.boxedIn(run) && clear()) R.tap(run);
    if (!mid && run.p === run.lane) for (const e of ahead) { if (e.type === 'ramp') continue;
      if (under && run.D < under.m + 4.5 && under.lane !== run.lane) break; const lane = e.to ?? e.lane, left = (R.along(e, run.D) - run.D - e.l - R.HERO.l) / (v * R.paceOf(run) * (1 - e.r)); if (lane !== run.lane || left < 0) continue;
      if (!plan.has(e.id)) plan.set(e.id, early + (r() * 2 - 1) * wobble - (r() < slips ? 0.5 : 0)); if (left > plan.get(e.id) + R.SWITCH) continue;
      const side = ahead.some((o) => (o.to ?? o.lane) !== lane && Math.abs(R.along(o, run.D) - run.D) < o.l + R.HERO.l - 0.3); if (!side || left < 0.12) R.tap(run); break;
    }
    R.step(run, 1 / 120);
  }
  return run;
}

test('it gets harder for real people, a little at a time', () => {
  const bands = [[1, 5], [6, 15], [16, 30], [31, 50], [80, 100], [240, 260]], rate = (who) => bands.map(([a, b]) => { let won = 0, all = 0; for (let n = a; n <= b; n++) for (let k = 0; k < 6; k++) { all++; if (person(n, who, k).over === 'won') won++; } return Math.round((won / all) * 100); });
  const good = rate({ early: -0.45, wobble: 0.07, slips: 0.002 }), new1 = rate({ early: -0.5, wobble: 0.24, slips: 0.02 }); console.log('levels', bands.map((b) => b.join('-')).join('  '), '\nwins per 100 tries: practised', good.join(' '), '| newcomer', new1.join(' ')); assert.ok(new1[0] >= 60, 'the first levels are too hard for a newcomer'); assert.ok(good[2] >= 60); assert.ok(new1[4] < new1[0]);
});
test('facts and figures', () => { console.log(Object.fromEntries([1, 2, 5, 15, 30, 50, 100, 500].map((n) => { const c = R.configOf(n), l = R.layout(n); return [n, `${c.goal} m, ${(c.goal / c.v).toFixed(0)} s, ${c.v.toFixed(1)} m/s, window ${c.window.toFixed(2)} s, ${l.list.length} obstacles, ${l.way.length} lane changes, ${c.coins} coins: ${l.used.slice(0, 5).join(', ')}`]; }))); const t = performance.now(); for (let n = 2000; n < 2020; n++) R.layout(n); console.log('ms to make a level', ((performance.now() - t) / 20).toFixed(0)); });
