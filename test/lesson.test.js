import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/road.js';
import { LESSON, newLesson, pace, switched, over } from '../src/lesson.js';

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
