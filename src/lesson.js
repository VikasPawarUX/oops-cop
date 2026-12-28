// The first lesson: level 1 starts in slow motion until the player has changed lane once. Pure rules, no rendering.
export const LESSON = {
  level: 1,
  slow: 0.3,      // how fast time runs while waiting for the player
  settle: 0.7,    // seconds it takes to slow down
  back: 1.5,      // seconds it takes to get back to full speed
  stop: 23, brake: 10, // the car never gets past this many metres on its own, and eases off over this many before it
};
const clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => x * x * (3 - 2 * x);
export const newLesson = (lane) => ({ from: lane, t: 0, up: 0, base: 1, done: false });
// How fast time runs this frame. lane: the one the car is heading for. Being on the way over starts the way back to full speed.
export function pace(l, run, dt) {
  l.t += dt; const held = 1 + (LESSON.slow - 1) * ease(clamp(l.t / LESSON.settle));
  if (run.lane === l.from && !l.done) { l.up = 0; return (l.base = Math.min(held, LESSON.slow + 1) * clamp((LESSON.stop - run.D) / LESSON.brake)); }
  l.up += dt; return l.base + (1 - l.base) * (1 - (1 - clamp(l.up / LESSON.back)) ** 2.4); // quickest at first, so the press is felt at once
}
export const switched = (l, run) => run.lane !== l.from && run.p === run.lane;
export const over = (l) => l.done && l.up >= LESSON.back;
