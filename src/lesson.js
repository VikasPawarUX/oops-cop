import { block, solve } from './road.js';
import { boxedIn, ramWall } from './chase.js';

// The first lesson: level 1 starts in slow motion until the player has changed lane once. Pure rules, no rendering.
export const LESSON = {
  level: 1, again: 2, within: 0.35, // the level with the lesson, and the one that opens with a single reminder, no later than this share of the way
  slow: 0.3,      // how fast time runs while waiting for the player
  settle: 0.7,    // seconds it takes to slow down
  back: 1.5,      // seconds it takes to get back to full speed
  holds: 2, soon: 1.4, sooner: 1.9, room: 0.32, // how many times the game slows down and waits for the tap; how many seconds before the car in front the pointer turns up, then and once the game no longer waits; how many are always left when it waits
  stop: 23, brake: 10, // the car never gets past this many metres on its own, and eases off over this many before it
};
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => x * x * (3 - 2 * x);
export const newLesson = (lane, stop = LESSON.stop, k = 1) => ({ from: lane, stop, k, t: 0, up: 0, base: k, done: false }); // k: how fast time runs as it begins
// How fast time runs this frame. lane: the one the car is heading for. Being on the way over starts the way back to full speed.
export function pace(l, run, dt) {
  l.t += dt; const held = l.k + (LESSON.slow - l.k) * ease(clamp(l.t / LESSON.settle));
  if (run.lane === l.from && !l.done) { l.up = 0; return (l.base = held * clamp((l.stop - run.D) / LESSON.brake)); }
  l.up += dt; return l.base + (1 - l.base) * (1 - (1 - clamp(l.up / LESSON.back)) ** 2.4); // quickest at first, so the press is felt at once
}
export const switched = (l, run) => run.lane !== l.from && run.p === run.lane;
export const over = (l) => l.done && l.up >= LESSON.back;
// The car in front in this lane, if it is close: how far off its back is, in metres.
const ahead = (run) => Math.min(...run.list.filter((e) => !e.hit && !e.over && (e.to ?? e.lane) === run.lane).map((e) => e.m - block(e)).filter((m) => m > run.D + LESSON.room * 0.5 * run.cfg.v)) - run.D;
// Whether it is time to change lane: something close ahead in this one, and the other one free.
export const due = (run, soon = LESSON.sooner) => run.p === run.lane && !boxedIn(run) && ahead(run) < soon * run.cfg.v;

// Level 1 is driven by following a pointer that taps on the screen, once for every lane change it takes.
// The first two times the game also slows right down and waits for the tap. After that the pointer only shows when, at full speed, so that nobody learns to wait for slow motion.
// once: level 2, where it shows for the first change only, and the game never slows down.
export const newGuide = (once = false) => ({ once, lesson: null, count: 0, k: 1, to: null }); // to: the lane to change to, or null while there is nothing to do
export function guide(g, run, dt) {
  if (g.once) { if (g.to !== null) { if (run.lane === g.to || run.hot || !due(run)) g.to = null; } else if (!g.count && !run.hot && run.D < run.cfg.goal * LESSON.within && due(run)) { g.to = 1 - run.lane; g.count = 1; } return 1; }
  let l = g.lesson; const first = g.count === 0;
  if ((!l || l.done) && g.to === null && !run.hot && (first || due(run, g.count < LESSON.holds ? LESSON.soon : LESSON.sooner))) { g.to = 1 - run.lane; if (g.count++ < LESSON.holds) l = g.lesson = newLesson(run.lane, first ? LESSON.stop : run.D + ahead(run) - LESSON.room * run.cfg.v, g.k); }
  if (l && !l.done) g.to = run.lane === l.from ? 1 - l.from : null; else if (g.to !== null && (run.lane === g.to || run.hot || !due(run))) g.to = null;
  g.k = 1; if (l) { g.k = pace(l, run, dt); if (!l.done && switched(l, run)) l.done = true; if (over(l)) g.lesson = null; } return g.k;
}

// ---------- Two short lessons later on ----------
// The first police cars that charge from behind, and the first ramps, are met in slow motion. If a lane change is needed the pointer shows when it is
// safe, and the game waits just before it would be too late. Nothing is slowed down when there is nothing to learn.
export const COACH = {
  ram: 2, ramp: 2,          // how many of each are met this way
  slow: 0.3, stroll: 0.45,  // how fast time runs while a lane change is wanted, and while already in the right lane
  sees: 36, near: 11,       // metres before a ramp that its lesson starts, and at which time runs normally again
  calls: 1.5,               // seconds before a police car can hit that its lesson starts, as it shows up behind
  down: 5, up: 4, soft: 2.6, most: 5, brake: 9, spare: 0.14, // how quickly time slows down, comes back after a tap, comes back before a ramp, and may change at the very most in a second; metres over which it comes to a halt; seconds of driving left when it does
};
export const newCoach = (known = {}) => ({ ram: known.ram || 0, ramp: known.ramp || 0, on: null, what: null, to: null, k: 1, plan: null, lane: -1, up: COACH.up });
const metUp = (run, q) => q.aimed && !q.off && !q.done && run.lane === q.lane && run.D > q.at - COACH.calls * run.cfg.v && run.D < q.at;
// From when to when a lane change works, in metres. null: nothing to do. false: no way of telling, so better not to interfere.
function chance(run, until) {
  const { v, goal } = run.cfg, end = Math.min(goal, until), things = [...run.list.filter((e) => !e.hit && e.m > run.D - 50 && e.m < end + 60), ...run.rams.filter((q) => !q.done && !q.off).map(ramWall)];
  const first = (D, pad) => solve(things, D, end, v, { lanes: [run.lane === 0, run.lane === 1], pad })?.taps[0]; for (const pad of [run.cfg.window * 0.15, 0]) {
    const way = solve(things, run.D, end, v, { lanes: [run.lane === 0, run.lane === 1], pad }); if (!way) continue; if (!way.taps.length) return null; const from = way.taps[0]; let last = from; while (last < end && first(last + 1, pad) <= last + 1.5) last++; return { from, stop: Math.max(from + 1.5, last - COACH.spare * v) };
  } return false;
}
// Called every frame. Returns how fast time runs; c.to is the lane to tap for, c.what the ramp to point out.
export function coach(c, run, dt) {
  const { v } = run.cfg, c0 = COACH; let want = 1;
  if (!c.on && !run.hot && !run.air && !run.over && run.p === run.lane) {
    const ram = c.ram < c0.ram && run.rams.find((q) => metUp(run, q)), ramp = c.ramp < c0.ramp && run.list.find((e) => e.type === 'ramp' && !e.done && run.D > e.m - e.l - c0.sees && run.D < e.m - e.l - c0.near), what = ram || ramp;
    if (what && what !== c.what && !run.drops.some((q) => !q.done && q.m > run.D && q.lock < run.D + 60)) { c.what = what; c.on = ram ? 'ram' : 'ramp'; c.lane = -1; }
  }
  if (c.on) {
    const q = c.what, foot = q.m - q.l; c.up = c0.up;
    if (run.p === run.lane && c.lane !== run.lane) { c.lane = run.lane; c.plan = chance(run, c.on === 'ram' ? q.end + 0.6 * v : q.m); }
    const need = run.lane === c.lane && c.plan, ends = run.hot || run.over || c.plan === false || (c.on === 'ram' ? run.lane !== q.lane || q.done || run.D >= q.at : run.D > foot - c0.near && run.lane === q.lane || run.D > foot);
    c.to = !ends && need && run.D >= need.from ? 1 - run.lane : null;
    if (ends) { if (c.on === 'ramp') c.up = c0.soft; if (c.plan !== false && !run.hot && !run.over) c[c.on]++; c.on = null; } else want = need && run.D > need.from - 3 ? c0.slow : c0.stroll; const was = c.k;
    c.k += (want - c.k) * (1 - Math.exp(-dt * (want < c.k ? c0.down : c.up))); if (!ends && need) c.k = Math.max(Math.min(c.k, Math.max(0, (need.stop - run.D) / c0.brake)), was - c0.most * dt); return c.k; // never a jolt
  }
  c.to = null; if (c.k < 1) { c.k += (1 - c.k) * (1 - Math.exp(-dt * c.up)); if (c.k > 0.995) c.k = 1; } return c.k;
}
