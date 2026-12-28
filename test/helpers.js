import * as L from '../src/logic.js';

export const slotAt = (side = 1, more = {}) => ({ side, x: side * L.IDEAL.x, s: 0, yaw: side * Math.PI, len: L.SLOT, wid: L.WIDE, press: -L.IDEAL.s, value: 20, ...more });
export const things = (st) => st.flatMap((q) => q.slots).flatMap((c) => [c.car, c.block, ...(c.posts || []), c.type === 'wait' && { x: c.x, s: c.s, yaw: 0, ...L.CAR }].filter(Boolean));
export const world = (n, seed, count = 4) => { const out = []; let at = -25.6; for (let id = 0; id < count; id++) { const q = L.makeStretch(n, id, at, seed, 12, out.at(-1)); out.push(q); at = q.end; } return out; };
// One drift at a slot, against whatever solid things are around.
export function attempt(slot, v, late = 0, extra = 0, solids = []) {
  const c = L.newCar(0, slot.press - 9, v, slot.side), dt = 1 / 120, on = 9 / v + late, off = on + L.holdFor(v) + extra, close = solids.filter((o) => Math.abs(o.s - slot.s) < 16); let bang = 0, crash = false;
  for (let t = 0; t < 4; t += dt) { L.stepCar(c, t >= on && t < off, dt); const h = L.collide(c, -1e9, 1e9); if (h) bang = Math.max(bang, h.impact); if (c.phase !== 'cruise') { if (close.some((o) => L.touch(c, o))) { crash = true; break; } if (c.speed < 0.01) break; } }
  return { c, bang, crash, ...L.fit(c, slot) };
}
export const risk = (slot, v, solids) => { let good = 0, crash = 0, n = 0; for (let p = -0.2; p <= 0.201; p += 0.05) for (let e = -0.2; e <= 0.201; e += 0.05) { const r = attempt(slot, v, p, e, solids); n++; if (r.crash || r.bang > L.HARD) crash++; else if (r.inside) good++; } return { good: good / n, crash: crash / n }; };

