// Driving physics, bays and scoring. No rendering, so it all runs in Node tests.
// s = distance along the road, x = across it (+ right). yaw 0 faces up the road, + turns right.
export const SECTION = 30;   // each parking attempt gets a fresh 30 m stretch of road
export const EDGE = 9.15;    // guard rail, measured from the middle
export const CAR = { l: 1.9, w: 0.9 };
export const HARD = 4;      // sideways impact (m/s) that counts as a crash

// The whole game is one button. Hold: the tail swings and the car slides.
// Let go: the tyres bite and it stops within a couple of metres.
// Numbers are for a car arriving at 14 m/s; faster cars play the same slide in less time.
export const TUNE = {
  pace: 14,
  spin: 3.5, wind: 6,     // how fast the tail comes round, and how quickly that builds
  carve: 3.1, scrub: 4,   // while sliding: pull towards the nose, and speed lost
  settle: 24, hook: 8,    // after letting go: how fast the spin dies and the grip returns
  stop: 26,              // slowdown once the tyres bite
};

export function rng(seed) {
  let a = (seed * 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const newCar = (x, s, v, side = 1) => ({ x, s, side, v0: v, phase: 'cruise', yaw: 0, vx: 0, vs: v, w: 0, slip: 0, speed: v, drift: 0, held: 0 });

export function stepCar(c, held, dt, T = TUNE) {
  if (c.phase === 'cruise' && held) c.phase = 'drift'; else if (c.phase === 'drift' && !held) c.phase = 'bite';
  if (c.phase === 'cruise') { c.s += c.vs * dt; return; }
  if (c.phase === 'rejoin') { rejoin(c, dt); return; }
  const k = c.v0 / T.pace, t = dt * k, sliding = c.phase === 'drift';
  let v = c.speed / k, dir = Math.atan2(c.vx, c.vs);
  if (sliding) { c.w += (c.side * T.spin * Math.min(1, v / 3) - c.w) * (1 - Math.exp(-T.wind * t)); c.held += dt; } else c.w *= Math.exp(-T.settle * t);
  c.yaw += c.w * t;
  const off = Math.atan2(Math.sin(c.yaw - dir), Math.cos(c.yaw - dir));
  dir += off * (1 - Math.exp(-(sliding ? T.carve : T.hook) * t));
  v = Math.max(0, v - (sliding ? T.scrub : T.stop) * t);
  c.speed = v * k; c.vx = Math.sin(dir) * c.speed; c.vs = Math.cos(dir) * c.speed;
  c.x += c.vx * dt; c.s += c.vs * dt; c.slip = v > 1 ? Math.abs(off) : 0; c.drift += c.slip * v * t;
}

// After a missed bay the car swings back to the middle of the road and carries on.
function rejoin(c, dt) {
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), k = c.v0 / TUNE.pace, turn = wrap(Math.atan2(-c.x * 0.45, 1.6) - c.yaw);
  c.speed = Math.min(c.v0, c.speed + (Math.abs(turn) > 0.7 && c.speed > 6 * k ? 0 : (c.fresh ? 40 : 16) * k * dt)); const most = c.fresh ? 4.4 : 4.6;
  // Turning needs some speed, so the car never pivots on the spot.
  c.w = clamp(turn * (c.fresh ? 6 : 7), -most, most) * Math.min(1, 0.12 + c.speed / (4.5 * k)) * k; c.yaw += c.w * dt; c.slip = 0;
  c.vx = Math.sin(c.yaw) * c.speed; c.vs = Math.cos(c.yaw) * c.speed; c.x += c.vx * dt; c.s += c.vs * dt;
  if (Math.abs(c.x) < 0.12 && Math.abs(wrap(c.yaw)) < 0.06) Object.assign(c, { phase: 'cruise', x: 0, yaw: 0, vx: 0, vs: c.v0, speed: c.v0, w: 0, drift: 0, held: 0, fresh: false });
}

// Runs a drift from the origin: where does pressing now and holding for `hold` end up?
export function slide(v, side, hold) {
  const c = newCar(0, 0, v, side), dt = 1 / 480; let t = 0;
  while (t < 6) { stepCar(c, t < hold, dt); t += dt; if (c.speed < 0.01) break; }
  return c;
}

export function corners(c, l = CAR.l, w = CAR.w) {
  const fx = Math.sin(c.yaw), fs = Math.cos(c.yaw);
  return [[l, w], [l, -w], [-l, w], [-l, -w]].map(([a, b]) => [c.x + fx * a + fs * b, c.s + fs * a - fx * b]);
}

// Keeps the car on the deck. Returns the hit wall and how hard, or null.
export function collide(c, minS, maxS) {
  let l = 0, r = 0, n = 0, f = 0;
  for (const [x, s] of corners(c)) { l = Math.max(l, -EDGE - x); r = Math.max(r, x - EDGE); n = Math.max(n, minS - s); f = Math.max(f, s - maxS); }
  if (!l && !r && !n && !f) return null;
  c.x += l - r; c.s += n - f;
  let hit = null;
  const bounce = (axis, sign, wall) => { // sign: direction pointing into the wall
    const v = c[axis] * sign; if (v <= 0) return;
    c[axis] = -sign * v * 0.35; c.speed = Math.hypot(c.vx, c.vs); c.w *= 0.6; if (!hit || v > hit.impact) hit = { wall, impact: v };
  };
  if (l) bounce('vx', -1, 'left'); if (r) bounce('vx', 1, 'right'); if (n) bounce('vs', -1, 'back'); if (f) bounce('vs', 1, 'gate');
  return hit;
}

// Difficulty climbs a little with every level, quicker at first and never quite levelling off.
// 0 on level 1, about a quarter by level 6, half by 12, three quarters by 23.
export const rampOf = (level) => 1 - Math.exp(-(level - 1) / 16), ramp = rampOf;
const easeIn = (level, start, over) => clamp((level - start + 1) / over, 0, 1); // something new, eased in from a given level

export const paceOf = (level) => 16.9 + 8.1 * ramp(level);
// From level 5 no two cars drive alike: some come in quicker, some slower, so the hold changes too.
export const spreadOf = (level) => 0.13 * easeIn(level, 5, 14);
export const carPace = (level, id) => paceOf(level) * (1 + spreadOf(level) * (rng(id * 3571 + 29)() * 2 - 1));

// Every space takes the same half-turn: swing round and stop facing back down the road.
// Spaces sit exactly where a well-timed drift can end, so a perfect park always exists.
export const IDEAL = (() => {
  let lo = 0.05, hi = 1.7; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (slide(TUNE.pace, 1, m).yaw < Math.PI) lo = m; else hi = m; }
  const end = slide(TUNE.pace, 1, lo); return { hold: lo, x: end.x, s: end.s, speed: end.speed };
})();
export const holdFor = (speed) => (IDEAL.hold * TUNE.pace) / speed;

// ---------- The car park ----------
// Both sides are a run of marked slots, made up fresh for every run in stretches of twelve.
// Any empty slot is fair game. What is around it sets how risky it is, and so what it pays.
export const SLOT = 6.4, WIDE = 4.3, STRETCH = 12;
export const TRUCK = { l: 2.6, w: 1.12 }, SMALL = { l: 1.5, w: 0.74 }, WORKS = { l: 2.6, w: 1.2 };
export const COMPACT = { len: 5.3, wid: 3.7 }; // a smaller painted space, with less room to be off in
const solid = (slot) => slot && ['car', 'truck', 'works'].includes(slot.type);

// A car waiting to leave. The two slots ahead of it are hatched off so it can pull out.
export function pullOut(slot, speed) {
  return Object.assign(newCar(slot.x, slot.s, speed, 1), { phase: 'rejoin', speed: 0, vs: 0, fresh: true });
}

// Kinds of opening, how likely each is, and the level it first turns up on.
const KINDS = [
  { name: 'wide', size: 3, first: 1, early: 5, late: 1 },    // a run of empties: easy money, little of it
  { name: 'pair', size: 2, first: 1, early: 4, late: 2 },
  { name: 'gap', size: 1, first: 1, early: 2, late: 4 },     // one space between two cars
  { name: 'hidden', size: 1, first: 2, early: 2, late: 4 },  // tucked in behind a big truck
  { name: 'squeeze', size: 1, first: 3, early: 1, late: 4 }, // neighbours parked right up to the lines
  { name: 'narrow', size: 1, first: 4, early: 1, late: 4 },  // barriers leave only a narrow way in
  { name: 'blind', size: 1, first: 10, early: 0, late: 3 },  // both at once: behind a truck and between barriers
];
export const APART = 5; // openings on opposite sides are at least this many slots apart, so only one side is on offer at a time
export function makeStretch(level, id, start, seed = 1, quietTo = -1e9, before = null, scale = 1) {
  const last = before ? before.slots.filter((c) => c.type === 'open').sort((a, b) => a.s - b.s) : [];
  const r = rng(seed * 7919 + id * 104729 + 13), hard = ramp(level), messy = easeIn(level, 8, 16), tight = 0.55 * easeIn(level, 6, 20), any = (n) => Math.floor(r() * n);
  const rows = [-1, 1].map((side) => Array.from({ length: STRETCH }, (_, i) => ({ side, i, x: side * IDEAL.x, s: start + (i + 0.5) * SLOT, yaw: side * Math.PI, len: SLOT, wid: WIDE, type: null })));
  const pick = (easy) => {
    const list = KINDS.filter((k) => level >= k.first && (!easy || k.size > 1)), odds = list.map((k) => k.early + (k.late - k.early) * hard); let t = r() * odds.reduce((a, b) => a + b); return list.find((k, i) => (t -= odds[i]) <= 0) || list[0];
  };
  // Sides take turns: the first opening is across the road from the last one passed, the second is back on the other side.
  const turn = last.length && last.at(-1).side < 0 ? 1 : last.length ? 0 : any(2);
  const place = (kind, n) => {
    for (let go = 0; go < 90; go++) {
      const set = n < 2 && go < 60, q = set ? (n ? 1 - turn : turn) : any(2), row = rows[q], other = rows[1 - q], i = set ? (n ? Math.min(STRETCH - 1 - kind.size, STRETCH - 5 + any(3)) : 1 + any(3)) : 1 + any(STRETCH - 1 - kind.size), run = row.slice(i, i + kind.size), back = row[i - 1], front = row[i + kind.size];
      // While one side has openings the other has none, so there is never a left-or-right muddle.
      if ([...last, ...other].some((c) => c.type === 'open' && c.side === other[0].side && run.some((o) => Math.abs(o.s - c.s) < (APART - 0.5) * SLOT))) continue;
      if (run.some((c) => c.type || c.s < quietTo) || back.type === 'open' || front.type === 'open') continue;
      if (kind.size === 1 && kind.name !== 'gap' && (back.type || front.type)) continue;
      // The next car waits across the road just ahead of the opening, with two hatched slots to pull out through.
      const end = i + kind.size - 1, here = [1, 2, 3].map((n) => end + n), free = (w) => w + 2 < STRETCH && !other[w].type && [1, 2].every((n) => !other[w + n].type);
      if (!here.some((w) => other[w] && other[w].type === 'wait')) {
        const w = here.find(free); if (w === undefined) continue;
        Object.assign(other[w], { type: 'wait', id: id * STRETCH + w }); other[w + 1].type = other[w + 2].type = 'clear';
      }
      run.forEach((c) => { c.type = 'open'; c.kind = kind.name; });
      if (kind.name === 'hidden' || kind.name === 'blind') back.type = 'truck'; else if (kind.name === 'squeeze' || kind.name === 'narrow') back.type = 'car';
      if (kind.size === 1 && kind.name !== 'gap') front.type = 'car';
      if (kind.name === 'squeeze') { const d = 0.35 + 0.3 * hard; back.near = d; front.near = -d; run[0].squeeze = d; }
      if (kind.size === 1 && r() < tight) Object.assign(run[0], COMPACT, { compact: true });
      if (kind.name === 'narrow' || kind.name === 'blind') run[0].posts = [{ x: run[0].side * 4.4, s: run[0].s - 2.35, yaw: 0, l: 0.85, w: 0.2 }, { x: run[0].side * 4.4, s: run[0].s + 4.85, yaw: 0, l: 0.7, w: 0.2 }];
      return;
    }
  };
  const count = 4 + any(3) - (r() < hard ? 1 : 0); for (let n = 0; n < count; n++) place(pick(n === 0 && r() > hard * 0.6), n);
  for (const row of rows) for (const c of row) {
    if (!c.type) { const t = r(); c.type = c.s < quietTo ? 'car' : t < 0.1 ? 'works' : t < 0.18 + 0.06 * hard ? 'truck' : 'car'; }
    const beside = [row[c.i - 1], row[c.i + 1]].some((n) => n && n.type === 'open'), loose = beside ? 0.25 : 1;
    const small = c.type === 'car' && !c.near && r() < 0.16;
    if (c.type === 'car' || c.type === 'truck') c.car = { x: c.x + (r() - 0.5) * 0.24 - (beside || c.type === 'truck' ? 0 : c.side * r() * 0.4 * messy), s: c.s + (c.near || (r() - 0.5) * (c.type === 'truck' ? 0.2 : 0.6) * loose), yaw: (r() < 0.6 ? Math.PI : 0) + (r() - 0.5) * (0.07 + 0.1 * messy) * loose, kind: c.type === 'truck' ? 4 : small ? 5 : any(4), paint: any(12), ...(c.type === 'truck' ? TRUCK : small ? SMALL : CAR) };
    if (c.type === 'works') c.block = { x: c.x, s: c.s, yaw: 0, ...WORKS };
  }
  for (const row of rows) for (const c of row) if (c.type === 'open') { c.press = c.s - IDEAL.s; c.value = valueOf(c, row[c.i - 1], row[c.i + 1]); c.pay = Math.max(5, Math.round((c.value * scale) / 5) * 5); c.gold = false; c.used = false; }
  // Every fourth stretch from level 3 has one jackpot, always on a space worth working for but never on the very hardest.
  if (level >= 3 && id % 4 === 2) { const best = rows.flat().filter((c) => c.type === 'open' && c.value >= 35 && c.value <= 60).sort((a, b) => b.value - a.value)[0]; if (best) best.gold = true; }
  return { id, start, end: start + STRETCH * SLOT, slots: rows.flat() };
}
// Coins on offer, built from what sloppy timing was measured to cost in each layout.
function valueOf(c, back, front) {
  const b = solid(back) ? (back.type === 'car' ? 10 : 15) : 0, f = solid(front) ? (front.type === 'car' ? 20 : 30) : 0;
  return 15 + b + f + (c.squeeze ? Math.round((10 + c.squeeze * 30) / 5) * 5 : 0) + (c.posts ? 45 : 0) + (c.compact ? 10 : 0);
}
export const tierOf = (slot) => (slot.gold ? 'gold' : slot.value <= 35 ? 'easy' : slot.value <= 55 ? 'mid' : 'hard');
export const worth = (slot, ride = {}) => Math.round((slot.pay ?? slot.value) * (ride.mult || 1) * (slot.gold ? ride.gold || 3 : 1));

// Do two cars touch? Returns the push direction from a to b and how deep, or null.
export function touch(a, b) {
  const A = corners(a), B = corners(b, b.l, b.w); let best = null;
  for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
    let nx = Math.sin(yaw), ns = Math.cos(yaw); if ((b.x - a.x) * nx + (b.s - a.s) * ns < 0) { nx = -nx; ns = -ns; }
    const depth = Math.max(...A.map(([x, s]) => x * nx + s * ns)) - Math.min(...B.map(([x, s]) => x * nx + s * ns));
    if (depth <= 0) return null; if (!best || depth < best.depth) best = { nx, ns, depth };
  }
  return best;
}
export const BUMP = 1; // m/s. Gentler than this and the cars just rest against each other.

export function fit(c, bay) {
  const fx = Math.sin(bay.yaw), fs = Math.cos(bay.yaw);
  const local = (x, s) => [(x - bay.x) * fx + (s - bay.s) * fs, (x - bay.x) * fs - (s - bay.s) * fx];
  // How much of the car is over the bay, from a grid of points across its floor.
  let cover = 0; for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { const u = i * CAR.l / 3, w = j * CAR.w / 2, [a, b] = local(c.x + Math.sin(c.yaw) * u + Math.cos(c.yaw) * w, c.s + Math.cos(c.yaw) * u - Math.sin(c.yaw) * w); if (Math.abs(a) <= bay.len / 2 && Math.abs(b) <= bay.wid / 2) cover += 1 / 35; }
  const inside = corners(c).every(([x, s]) => { const [a, b] = local(x, s); return Math.abs(a) <= bay.len / 2 + 0.12 && Math.abs(b) <= bay.wid / 2 + 0.12; });
  // Over the line at either end means it is taking up two spaces.
  const astride = corners(c).some(([x, s]) => Math.abs(local(x, s)[0]) > bay.len / 2 + 0.3);
  const ang = Math.abs(c.yaw - bay.yaw); // nose in only: holding too long spins you past it
  const off = Math.hypot(c.x - bay.x, c.s - bay.s);
  return { inside: inside && ang < 0.6, cover: inside ? 1 : cover, astride, off, ang, accuracy: clamp(1 - 0.55 * Math.min(1, off / 1.2) - 0.45 * Math.min(1, ang / 0.4), 0, 1) };
}

export const grade = (accuracy) => (accuracy >= 0.78 ? 'perfect' : accuracy >= 0.55 ? 'good' : 'wonky');

// The car stays where it stopped. A clean park pays the full amount painted on the space, a crooked one less.
export const IN = 0.5; // at least this much of the car in the space counts as a park
export function payout(f, slot, streak, ride = {}) {
  const ease = ride.ease || (ride.window ? 1.35 : 1), cover = f.astride || f.cover < 0.15 ? 0 : f.cover;
  const quality = cover * (0.6 * clamp(1.12 - f.off / (3 * ease), 0, 1) + 0.4 * clamp(1.12 - f.ang / (0.6 * ease), 0, 1));
  const combo = 1 + (ride.combo || 0.25) * clamp(streak - 1, 0, 4);
  return { quality, combo, total: Math.round(worth(slot, ride) * quality * combo) };
}

// Upgrades. Each part lifts one of the four things that set cars apart, and belongs to the car it was fitted to.
export const PARTS = [
  { id: 'engine', name: 'Engine', stat: 'Earnings', adds: 0.1, costs: [100, 200, 350, 550, 800], text: 'Every park pays more.' },
  { id: 'turbo', name: 'Turbo', stat: 'Streak bonus', adds: 0.05, costs: [80, 160, 280, 440, 650], text: 'Perfect parks in a row pay more.' },
  { id: 'tyres', name: 'Tyres', stat: 'Perfect zone', adds: 0.07, costs: [120, 240, 400, 600, 900], text: 'Perfect is easier to hit.' },
  { id: 'bumper', name: 'Bumper', stat: 'Spare crashes', adds: 1, costs: [300, 900], text: 'Rail and roadworks hits are forgiven.' },
];
const tidy = (n) => Math.round(n * 100) / 100, level = (fitted, id) => clamp(Math.floor(Number(fitted?.[id]) || 0), 0, PARTS.find((p) => p.id === id).costs.length);
// The car as it drives with its parts on.
export function tuned(car, fitted) {
  const plus = Object.fromEntries(PARTS.map((p) => [p.id, p.adds * level(fitted, p.id)]));
  return { ...car, mult: tidy(car.mult + plus.engine), combo: tidy((car.combo || 0.25) + plus.turbo), ease: tidy((car.window ? 1.35 : 1) + plus.tyres), floats: car.floats || 0, tough: (car.tough || 0) + plus.bumper };
}
// Its four numbers, with how full each bar is. Order matches PARTS.
export function statsOf(car) {
  const c = car.ease ? car : tuned(car), spare = c.floats + c.tough;
  return [[c.mult / 3.5, `x${c.mult}`], [c.combo / 0.85, `+${Math.round(c.combo * 100)}%`], [(c.ease - 0.6) / 1.1, `x${c.ease}`], [spare / 5, `${spare}`]].map(([part, text], i) => ({ name: PARTS[i].stat, part: Math.min(1, part), text }));
}
// Where one part stands on a car: its level, the most it can reach and what the next step costs (null when full).
export function partState(id, fitted) { const p = PARTS.find((q) => q.id === id), at = level(fitted, id); return { part: p, at, most: p.costs.length, cost: p.costs[at] ?? null }; }
// Buys the next step for the car being driven. Returns what it cost, or 0 if it could not be bought.
export function fitPart(save, id) {
  const fitted = save.parts[save.ride], { at, cost } = partState(id, fitted); if (cost === null || save.shells < cost) return 0;
  save.shells -= cost; save.parts[save.ride] = { ...fitted, [id]: at + 1 }; return cost;
}

// The car to save up for: the best one you can already afford, or failing that the cheapest you cannot.
export function nextCar(cars, owned, coins) {
  const left = cars.filter((v) => !owned.includes(v.id)).sort((a, b) => a.price - b.price); if (!left.length) return null;
  const can = left.filter((v) => v.price <= coins), car = can.at(-1) || left[0]; return { car, ready: can.length > 0, part: Math.min(1, coins / car.price) };
}
// Daily bonus: seven days, growing, then round again. Missing a day never sets you back.
export const DAILY = [50, 75, 100, 150, 200, 300, 500];
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function dailyState(saved, date) {
  const count = saved?.count || 0, ready = !saved?.last || saved.last < date; // turning the clock back earns nothing
  return { ready, done: ready ? count % DAILY.length : ((count - 1) % DAILY.length) + 1 };
}

// The short shout for a finished slide. ok: it counted as a park. close: it stopped a hand's width from another car.
export function shout(c, slot, f, { ok, result, streak = 0, close = false }) {
  if (ok) {
    if (result === 'perfect') return { text: streak > 1 ? `Perfect x${streak}!` : 'Perfect!', mood: 'best' };
    if (close) return { text: 'Careful!', mood: 'warn' };
    return result === 'good' ? { text: 'Nice!', mood: 'good' } : { text: 'Not bad!', mood: 'fine' };
  }
  const text = !slot ? 'No space!' : f.ang >= 0.9 ? (Math.abs(c.yaw) < Math.abs(slot.yaw) ? 'Hold longer!' : 'Let go sooner!') : f.astride || Math.abs(c.s - slot.s) > slot.len * 0.3 ? (c.s < slot.s ? 'Too soon!' : 'Too late!') : 'Missed it!';
  return { text, mood: 'bad' };
}
