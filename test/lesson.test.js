import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/road.js';
import { rng } from '../src/logic.js';
import { PATTERNS } from '../src/patterns.js';
import { LESSON, newLesson, pace, switched, over, newGuide, guide, COACH, newCoach, coach } from '../src/lesson.js';

const DT = 1 / 60; // plays level 1 as the game does; taps(seconds, run) says when the player presses
function play(taps, secs) {
  const run = R.newRun(1), l = newLesson(run.lane); let bank = 0, t = 0, on = true, k = 1; const seen = [];
  while (t < secs && !run.over) { t += DT; if (taps(t, run)) R.tap(run); if (on) { k = pace(l, run, DT); if (switched(l, run)) l.done = true; if (over(l)) on = false; } else k = 1; bank += k * DT; while (bank >= 1 / 120) { R.step(run, 1 / 120); bank -= 1 / 120; } seen.push(k); }
  return { run, l, seen, on };
}
test('a player who does nothing is never caught out', () => { const { run, on } = play(() => false, 120); assert.equal(run.over, null); assert.ok(on); assert.ok(run.D <= LESSON.stop + 0.3, `${run.D}`); });
test('whenever the player presses, the change works, time comes back smoothly, and there is time to go on', () => {
  for (const at of [0.02, 0.2, 0.5, 1, 1.5, 2, 3, 5, 8, 15, 60]) {
    let done = false; const way = R.layout(1).way.slice(1), { run, seen, on } = play((t, r) => { if (!done && t >= at) return (done = true); if (done && way.length && r.D >= way[0]) { way.shift(); return true; } return false; }, at + 6);
    assert.equal(run.over, null, `pressed at ${at} s: ${run.over} at ${run.D.toFixed(0)} m`); assert.equal(on, false); assert.equal(seen.at(-1), 1); for (let i = 1; i < seen.length; i++) assert.ok(Math.abs(seen[i] - seen[i - 1]) < 0.06, `no jump: ${seen[i - 1]} to ${seen[i]}`);
  }
});
test('changing back at once keeps the lesson going', () => { let n = 0; const { run, on } = play((t) => (n < 2 && t > 0.5 + n * 0.05 ? ++n : false), 20); assert.equal(run.over, null); assert.ok(on); });
test('level 1 can be driven by doing nothing but following the pointer, however slowly', () => {
  for (const wait of [0.15, 0.4, 0.8, 1.5, 4, 20]) {
    const run = R.newRun(1), g = newGuide(), seen = []; let bank = 0, t = 0, shown = 0, taps = 0, was = null, k = 1, last = 1; // reacts "wait" seconds after the pointer appears; once the game no longer waits, half a second at the most
    while (!run.over && t < 400) {
      t += DT; last = k; k = guide(g, run, DT); seen.push(Math.abs(k - last)); if (g.to !== null && was === null) shown = t; was = g.to;
      if (g.to !== null && t - shown >= (g.lesson ? wait : Math.min(wait, 0.5))) { R.tap(run); taps++; }
      bank += k * DT; while (bank >= 1 / 120) { R.step(run, 1 / 120); bank -= 1 / 120; }
    }
    assert.equal(run.over, 'won', `wait ${wait}: ${run.over} at ${run.D.toFixed(0)}`); assert.equal(run.bumps, 0, `wait ${wait}`); assert.ok(taps >= 4 && g.count === taps, `${taps} taps, ${g.count} prompts`); assert.ok(Math.max(...seen) < 0.12, `wait ${wait}: jumps by ${Math.max(...seen)}`);
  }
});
test('while the pointer waits, nothing can go wrong', () => { const run = R.newRun(1), g = newGuide(); let bank = 0, tapped = 0; for (let t = 0; t < 90; t += DT) { bank += guide(g, run, DT) * DT; if (g.to !== null && g.count < LESSON.holds && t > tapped + 1) { R.tap(run); tapped = t; } while (bank >= 1 / 120) { R.step(run, 1 / 120); bank -= 1 / 120; } } assert.equal(run.over, null); assert.equal(run.bumps, 0); assert.equal(g.count, LESSON.holds); });
test('after the first two taps the pointer still shows, but the game never slows down again, and there is time to follow it', () => {
  for (const wait of [0.3, 0.6, 0.8]) { const run = R.newRun(1), g = newGuide(); let bank = 0, shown = 0, was = null, full = 0, t = 0; while (!run.over) { t += DT; const k = guide(g, run, DT); if (g.count > LESSON.holds) { assert.ok(k === 1 || g.lesson?.done, `slowed to ${k}`); if (g.to !== null && was === null) full++; } if (g.to !== null && was === null) shown = t; was = g.to; if (g.to !== null && t - shown >= wait) R.tap(run); bank += k * DT; while (bank >= 1 / 120) { R.step(run, 1 / 120); bank -= 1 / 120; } } assert.equal(run.over, 'won'); assert.equal(run.bumps, 0, `wait ${wait}`); assert.ok(full >= 3, `${full}`); }
});
test('level 2 opens with plenty of road before the first thing in the way', () => { const run = R.newRun(2); while (!run.over && !run.bumps) R.step(run, DT); assert.ok(run.time > 3.5, `${run.time}`); });
test('level 2 only reminds: one pointer near the start, no slowing down, and it goes away once followed', () => {
  for (const wait of [0.2, 0.8, 9]) { const run = R.newRun(2), g = newGuide(true); let shown = null, times = 0, was = null; while (!run.over) { assert.equal(guide(g, run, DT), 1); if (g.to !== null && was === null) { times++; shown = run.time; assert.ok(run.D < run.cfg.goal * LESSON.within); } was = g.to; if (g.to !== null && run.time - shown >= wait) R.tap(run); R.step(run, DT); if (times && g.to === null && run.time > shown + 3) break; } assert.equal(times, 1); assert.equal(g.to, null); if (wait < 1) assert.equal(run.over, null); }
});
// Drives with the pointer alone during a lesson, "wait" seconds after it shows, and finds its own way through in between.
function coached(n, wait, known) {
  const run = R.newRun(n), c = newCoach(known), met = [], hurt = []; let bank = 0, t = 0, shown = 0, was = null, k = 1, jolt = 0, frame = 0;
  while (!run.over && t < 400) {
    t += DT; const on = c.on, k0 = k; k = coach(c, run, DT); jolt = Math.max(jolt, Math.abs(k - k0)); if (c.on && !on) met.push(c.on); if (c.to !== null && was === null) shown = t; was = c.to;
    if (c.on) { if (c.to !== null && t - shown >= wait) { R.tap(run); was = null; } }
    else if (++frame % 4 === 0 && run.p === run.lane && !run.air && k > 0.5) { let w = null; for (const pad of [0.1, 0.05, 0]) if ((w = R.solve(run.list.filter((e) => !e.hit), run.D, Math.min(run.cfg.goal, run.D + 3.2 * run.cfg.v), run.cfg.v, { lanes: [run.lane === 0, run.lane === 1], pad }))) break; if (w?.taps.length && w.taps[0] < run.D + 0.8) R.tap(run); }
    bank += k * DT; while (bank >= 1 / 120) { const e = R.step(run, 1 / 120); if (c.on && ['rammed', 'bump', 'saved', 'crash'].includes(e?.type)) hurt.push(e.type); bank -= 1 / 120; }
  } return { run, c, met, hurt, jolt };
}
test('the first police from behind: following the pointer always works, however slowly, and time never jolts', () => {
  for (const n of [4, 5, 6, 7, 8, 10, 11]) for (const wait of [0.2, 0.8, 12]) { const { run, met, hurt, jolt } = coached(n, wait); assert.ok(met.length, `level ${n}: no lesson`); assert.deepEqual(hurt, [], `level ${n}, ${wait} s`); assert.equal(run.over, 'won', `level ${n}, ${wait} s: ${run.over}`); assert.ok(jolt < 0.09, `level ${n}: ${jolt}`); }
  assert.equal(coached(7, 0.5).met.filter((q) => q === 'ram').length, 2); // level 7 has three of them: only the first two are slowed down
  assert.deepEqual(coached(6, 0.5, COACH).met, []); // once they are known, nothing slows down
});
test('the first ramp: from either lane the player is led onto it, and time is back to normal by the time it is reached', () => {
  for (const lane of [0, 1]) for (const flip of [false, true]) for (const wait of [0.2, 1, 9]) {
    const run = R.newRun(5), c = newCoach(); Object.assign(run, { list: R.build(PATTERNS.find((p) => p.id === 'ramp'), run.cfg, 90, flip, rng(3)).map((e, id) => ({ ...e, id })), rams: [], coins: [], lane, p: lane, x: R.xOf(lane), time: 9 }); let bank = 0, t = 0, shown = null, k = 1, low = 1, jumped = false, at = 0;
    while (!run.over && !jumped && t < 100) { t += DT; k = coach(c, run, DT); low = Math.min(low, k); if (c.to === null) shown = null; else if ((shown ??= t) + wait <= t) { R.tap(run); shown = null; } bank += k * DT; while (bank >= 1 / 120) { if (R.step(run, 1 / 120)?.type === 'jump') { jumped = true; at = k; } bank -= 1 / 120; } }
    assert.ok(jumped, `lane ${lane}: ${run.over}`); assert.ok(low < 0.6, `never slowed down: ${low}`); assert.ok(at > 0.85, `still slow on the ramp: ${at}`); assert.equal(c.ramp, 1);
  }
});
