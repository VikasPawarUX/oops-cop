// The road: level goals, traffic laid out from patterns, and the proof that every layout can be driven.
// Pure rules, no rendering. The same level number always gives the same road, for everybody.
import { rng } from './logic.js';
import * as W from './tour.js';
import { PATTERNS, MECHANICS, uses } from './patterns.js';
import * as C from './chase.js';

export const GEN = 4; // raise this only when layouts are meant to change: it is part of every level's seed
export const LANE = 2.1, SWITCH = 0.15; // lane centres either side of the middle, and seconds to cross between them
export const HERO = { l: 1.7, w: 0.85 }; // half length and width. The same for every car in the garage.
export const SIZE = { car: { l: 1.9, w: 0.88 }, small: { l: 1.5, w: 0.74 }, big: { l: 2.6, w: 1.12 }, works: { l: 2.55, w: 1.15 }, police: { l: 1.35, w: 1.6 }, cargo: { l: 0.8, w: 0.85 }, ramp: { l: 2.6, w: 1.2 } };
export const JUMP = { secs: 0.98, lip: 0.95, high: 2.3, gap: 13 }; // a stunt ramp: time in the air, height of its edge and of the jump, and how far beyond it the road is blocked
// A truck losing its load: how far ahead of the player it is when a crate goes, and where on its bed that crate stood, in metres; its speed until then and after, as shares of the player's; seconds a crate falls, and then bounces and slides before it lies still; seconds until a second one follows, how often there is one, and from which level.
export const SPILL = { ahead: 28.5, bed: [1.85, 0.42], quick: 0.7, slow: 0.45, fall: 0.42, slide: 0.52, next: 0.24, twice: 0.45, from: 14 };
export const spillRun = (v) => SPILL.quick * v * (SPILL.fall + SPILL.slide / 2); // metres a crate travels on its way: it still has the speed of the truck
export const spillGap = (v) => SPILL.next * SPILL.quick * v + SPILL.bed[0] - SPILL.bed[1]; // metres beyond the first that a second one ends up
export const BOOST = 1.2; // speed on a boost, as a share of normal
export const SIGHT = 39; // metres of road ahead that every screen shape shows

// ---------- Balance: every number that sets how hard a level is ----------
export const TUNING = {
  // The way in. Levels 1 to 3 are simple, each a little less so; from level 4 the real game begins, and by level 11 all help is gone.
  // ease: how gentle each level is, 1 the most. At full gentleness: metres a second slower, seconds more for a lane change and between patterns, how much less the police gain from a scrape. saves: head-on crashes forgiven, by level. lift: how much harder the traffic patterns are than they would otherwise be, by level, so that it does not get samey.
  early: { ease: [1, 0.88, 0.75, 0.54, 0.45, 0.38, 0.31, 0.24, 0.16, 0.08], speed: 6.5, window: 0.6, rest: 0.5, bump: 0.75, saves: [3, 3, 2, 1, 1, 1, 1, 1, 1, 1, 1], lift: [0, 0.1, 0.2, 0.9, 0.78, 0.65, 0.52, 0.4, 0.26, 0.13], lead: [0, 2] }, // lead: seconds of open road before the first thing in the way, on top of the usual
  // The first level with the searchlight is there to get to know it: shorter, slower and with far less traffic, and no police charging in. secs: how long it lasts; speed: metres a second slower; window, rest: seconds more; aim: how much easier the traffic patterns; quiet: seconds of open road as the helicopter arrives.
  intro: { 15: { secs: 28, speed: 2.5, window: 0.22, rest: 0.75, aim: -2.4, quiet: 0.7 } },
  launch: 2.6, // seconds from standing still to full speed
  seconds: [[1, 25], [5, 30], [15, 40], [30, 45], [50, 50], [100, 57], [250, 60], [500, 66]], // how long a level lasts, by level
  speed: { slow: 30, fast: 34.5, over: 30 },      // metres a second; never above fast
  window: { wide: 0.4, tight: 0.29, over: 40 },  // seconds in which a lane change works, between things in opposite lanes
  rest: { long: 0.05, short: 0, over: 14 },       // extra seconds between patterns: barely a breath, even at the start
  mix: { low: 0.04, high: 0.1, over: 20 },       // how much faster one lane may run than the other, as a share of the player's speed
  difficulty: { low: 1.2, high: 9.4, over: 46 }, // the pattern difficulty a level aims for
  gap: { start: [11, 9], most: 26, caught: 4.4, regain: [0.5, 0.3], bump: [4.6, 6], close: 0.9, over: 60 }, // the police, in metres behind
  coins: { level: 60, perLevel: 4, most: 300, close: 1 },
  coin: 2, // each coin picked up on the road
  trail: { row: [3, 5], apart: 4.6, rest: [2, 3.2] }, // coins on the road: how many in a row, metres between them, and seconds of clear road before the next row
  near: { ahead: 0.18, behind: 0.09, chain: 2.4, most: 4, kick: 0.06, fade: 1.1, hair: 0.025 }, // a close pass: seconds to spare, pulling out late or cutting in; how long a streak of them stays alive, the most it multiplies by, the push of speed it gives and how long that lasts; and what counts as a hair's breadth
  pace: { from: 0.92, to: [1.07, 1.15], over: 14, sprint: 0.05, last: 150, share: 0.22, surge: 1.6 }, // speed builds through a run, more so on later levels, as shares of the level's speed; the final sprint: extra speed, its length in metres and at most as a share of the level, and how much room the police leave beyond one scrape
};
const ease = (level, over) => 1 - Math.exp(-(level - 1) / over), mix = (a, b, t) => a + (b - a) * t;
function table(rows, n) { const i = rows.findIndex(([at]) => at >= n); if (i === 0) return rows[0][1]; if (i < 0) return rows.at(-1)[1]; const [a, p] = rows[i - 1], [b, q] = rows[i]; return mix(p, q, (n - a) / (b - a)); }
export const easyAt = (level) => TUNING.early.ease[level - 1] || 0;
const liftAt = (level) => TUNING.early.lift[level - 1] || 0; // 1 on the first level, 0 once the gentle start is over
export function configOf(level) {
  const t = TUNING, first = easyAt(level), intro = t.intro[level], v = mix(t.speed.slow, t.speed.fast, ease(level, t.speed.over)) - first * t.early.speed - (intro?.speed || 0), g = ease(level, t.gap.over);
  return { level, v, goal: Math.round(((intro?.secs || table(t.seconds, level)) * v) / 25) * 25, window: mix(t.window.wide, t.window.tight, ease(level, t.window.over)) + first * t.early.window + (intro?.window || 0), rest: mix(t.rest.long, t.rest.short, ease(level, t.rest.over)) + first * t.early.rest + (intro?.rest || 0), saves: t.early.saves[level - 1] || 0, mix: mix(t.mix.low, t.mix.high, ease(level, t.mix.over)), aim: mix(t.difficulty.low, t.difficulty.high, ease(level, t.difficulty.over)) + liftAt(level) + (intro?.aim || 0),
    gap: mix(...t.gap.start, g), regain: mix(...t.gap.regain, g), bump: mix(...t.gap.bump, g) * (1 - first * t.early.bump), coins: Math.min(t.coins.most, t.coins.level + t.coins.perLevel * (level - 1)) };
}
// Where a level is and what it asks for. The layout itself is made separately, when it is about to be driven.
export const planOf = (level) => ({ ...W.planOf(level, W.TOUR_SEED), ...configOf(level) });

// ---------- Where things are ----------
// Traffic is tied to how far the player has driven, not to the clock, so a level plays out the same way every time.
// m: where the player draws level with it. r: its speed as a share of the player's.
// Some vehicles change speed: until "db" they do r0 instead (brakers, and cars pulling out from the kerb, which start from rest).
const easeIn = (x) => (x <= -3 ? x : x >= 3 ? 0 : -((3 - x) ** 2) / 12);
export const along = (e, D) => e.m + e.r * (D - e.m) + (e.r0 === undefined ? 0 : (e.r0 - e.r) * easeIn(D - e.db));
export const CROSS = { signal: 3.4, start: 2.1, end: 1.25 }; // seconds before meeting: a lane changer signals, moves, and is across
export const KERB = 6.95; // where parked cars stand
const smooth = (u) => u * u * (3 - 2 * u), clamp = (n) => Math.max(0, Math.min(1, n));
export const xOf = (lane) => (lane ? LANE : -LANE);
// Side to side. sg, cs, ce: how far the player has driven when it signals, starts to move over, and is across. It leans a little towards the new lane first.
export function across(e, D) {
  if (e.cs === undefined) return xOf(e.lane); const from = e.kerb ? Math.sign(xOf(e.lane)) * KERB : xOf(e.lane), to = xOf(e.to ?? e.lane), lean = Math.sign(to - from) * (e.kerb ? 0.3 : 0.22) * smooth(clamp((D - e.sg) / (e.cs - e.sg)));
  return mix(from + lean, to, smooth(clamp((D - e.cs) / (e.ce - e.cs))));
}
export const heroX = (p) => mix(-LANE, LANE, 0.7 * p + 0.3 * smooth(p)); // moves the instant it is told to, and settles gently. // p: 0 in the left lane, 1 in the right
export const block = (e) => (e.l + HERO.l) / (1 - e.r); // metres of the player's road, either side of m, that it takes up

const soft = (e) => e.type === 'ramp' || e.type === 'boost'; // things to drive over, not into
// Where the player is boosted, if they take it.
const zones = (list) => list.filter((e) => e.type === 'boost').map((e) => [e.m, e.m + e.len]);

// ---------- Can it be driven? ----------
const GRID = 0.5;
// Searches every way of driving from one point to another. lanes: which lanes the player might start in.
// Returns the lanes that can be reached at the end, and one set of lane changes that gets there. null if there is no way through.
// A ramp closes the other lane from its foot to the landing, so a way through always takes it, and what it jumps over does not count.
export function solve(list, from, to, v, { lanes = [true, true], pad = 0 } = {}) {
  const quick = zones(list), vAt = (D) => (quick.some(([a, b]) => D >= a - 2 && D < b) ? v * BOOST : v), most = Math.ceil((SWITCH * v * BOOST) / GRID), n = Math.ceil((to - from) / GRID), reach = [new Int32Array(n + most + 2).fill(-2), new Int32Array(n + most + 2).fill(-2)]; // -2: no way; -1: from the start or straight on; else: the point it changed lane from
  const near = list.filter((e) => e.type !== 'boost' && !e.over && e.m + block(e) + 50 > from && e.m - block(e) - 20 < to), at = (i) => from + i * GRID, here = Array.from({ length: n + most + 1 }, () => []); lanes.forEach((on, l) => { if (on) reach[l][0] = -1; });
  for (const e of near) for (let i = 0; i < here.length; i++) { const D = at(i), speed = vAt(D);
    if (e.type === 'ramp') { if (D > e.m - e.l - 2 - pad * speed && D < e.m + e.l + e.fly) here[i].push([1.75, xOf(1 - e.lane)]); }
    else if (e.type === 'ram') { if (D > e.from - pad * speed && D < e.to) here[i].push([e.wide ?? C.CHASE.ram.wide, xOf(e.lane)]); }
    else if (Math.abs(along(e, D) - D) < e.l + HERO.l + pad * speed * (1 - e.r)) here[i].push([e.w + HERO.w, across(e, D)]); } // what is alongside at each point
  const blocked = (i, x) => { for (const [w, q] of here[i]) if (Math.abs(q - x) < w) return true; return false; };
  for (let i = 0; i < n; i++) for (const l of [0, 1]) {
    if (reach[l][i] === -2) continue; if (blocked(i, xOf(l))) { reach[l][i] = -2; continue; }
    reach[l][i + 1] = -1; // staying put is always preferred to weaving about
    const turn = Math.max(1, Math.ceil((SWITCH * vAt(at(i))) / GRID)); let free = true; for (let k = 0; k <= turn && free; k++) free = !blocked(i + k, heroX(l ? 1 - k / turn : k / turn)); if (free && reach[1 - l][i + turn] === -2) reach[1 - l][i + turn] = i;
  }
  const end = [0, 1].map((l) => reach[l][n] !== -2 && !blocked(n, xOf(l))); if (!end[0] && !end[1]) return null;
  const taps = []; let l = end[0] ? 0 : 1, i = n; while (i > 0) { if (reach[l][i] >= 0) { i = reach[l][i]; l = 1 - l; taps.unshift(at(i)); } else i--; } return { lanes: end, taps, start: l };
}
// No two things on the road may drive through each other while the player can see them.
export function tidy(list) {
  const solid = list.filter((e) => e.type !== 'boost'), seen = (e, D) => { if (D < e.drop) return false; const g = along(e, D) - D; return g < 58 && g > -20; };
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
    const a = solid[i], b = solid[j]; if (!a.r && !b.r) continue;
    for (let D = Math.min(a.m, b.m) - 180; D < Math.max(a.m, b.m) + 40; D += 2) if (seen(a, D) && seen(b, D) && Math.abs(along(a, D) - along(b, D)) < a.l + b.l + 0.8 && Math.abs(across(a, D) - across(b, D)) < a.w + b.w + 0.1) return false;
  }
  return true;
}
// Seconds between something coming into view and the last moment to move out of its way.
export const reaction = (e, v) => (Math.min(SIGHT, e.off === undefined ? SIGHT : e.m - e.off) - e.l - HERO.l) / (v * (1 - e.r)) - SWITCH;

// ---------- Laying out a level ----------
const KIND = { a: 'car', b: 'car', c: 'car', d: 'car', e: 'car', f: 'car', m: 'car', n: 'car', A: 'big', B: 'big', u: 'big', t: 'big', x: 'works', y: 'works', h: 'works', i: 'works', r: 'ramp', s: 'ramp' };
const FIRST = /[aAxcehrmu]/; // letters for the first lane; the rest are for the second
export const leads = (p) => FIRST.test(p.road.replace(/[^a-z]/gi, '')[0]);
// Turns one pattern into things on the road, the first of them "room" metres after "from".
// The list comes back with "stop", where the road is clear again, and "held", the lane that was closed last.
// shut: where each lane was last closed. Traffic not far past that is still picking up speed.
export function build(pattern, cfg, from, flip, r, room = 0, shut = [-1e9, -1e9]) {
  shut = [...shut]; const calmed = 0.8 + r() * 0.2, quick = cfg.level % 2, apart = cfg.mix * (0.6 + 0.4 * r()), coat = pattern.convoy ? [Math.floor(r() * 4), Math.floor(r() * 12)] : null; // the lanes run at different speeds
  const out = []; let at = from + room, last = null, extra = 0, v = cfg.v, pad = null;
  for (const q of pattern.road) {
    if (q === '.') { extra += 0.15; continue; }
    if (q === '!') { pad = { type: 'boost', lane: -1, kind: -1, r: 0, l: 2.4, w: 1.5, paint: 0, m: (last ? last.end : at) + 0.2 * v, len: 0 }; out.push(pad); v = cfg.v * BOOST; if (last) last.end += 0.35 * v; else at += 0.35 * v; continue; }
    const type = KIND[q], lane = FIRST.test(q) === flip ? 1 : 0, other = 1 - lane, moves = q === 'c' || q === 'd', ends = moves ? other : lane, same = last && ends === last.ends; let start = last ? last.end + ((same ? 0.02 : cfg.window) + extra * cfg.window) * v : at; extra = 0; if (pad?.lane === -1) pad.lane = 1 - ends;
    const thing = (t, o) => { const e = { type: t, lane, kind: -1, r: 0, ...SIZE[t], paint: 0, ...o }; out.push(e); return e; };
    if (type === 'ramp') { // both lanes are blocked, and the ramp in one of them is the way over
      start += 0.75 * v; const m = start + 2.6, fly = JUMP.secs * cfg.v, B = m + 2.6 + JUMP.gap, wall = pattern.barrier ? 'works' : 'police'; thing('ramp', { m, fly }); thing(wall, { m: B, over: true }); thing(wall, { lane: other, m: B }); shut[0] = shut[1] = B; last = { ends: other, end: m + 2.6 + fly + 0.35 * v }; continue;
    }
    if (q === 'h' || q === 'i') { // roadworks behind a car that moves out of the way only just in time
      const W = start + SIZE.works.l + HERO.l, pace = 0.5, e = { type: 'car', lane, to: other, kind: Math.floor(r() * 3), r: pace, ...SIZE.car, paint: Math.floor(r() * 12) }; e.m = W + SIZE.works.l + HERO.l + cfg.window * v + block(e); const gap = ((e.m - W) * (1 - pace)) / pace; e.ce = W - gap - 7 / pace; e.cs = e.ce - 0.5 * v; e.sg = e.cs - 0.9 * v;
      thing('works', { m: W }); out.push(e); shut[lane] = W; last = { ends: other, end: e.m + block(e) }; continue;
    }
    if (q === 'u' || q === 't') { // a truck that loses a crate or two off the back, close enough to be watched and far enough to be dodged
      const p = SPILL, C = start + SIZE.cargo.l + HERO.l, off = C - (p.ahead - p.bed[0] + spillRun(v)), n = cfg.level >= p.from && r() < p.twice ? 2 : 1, e = { type: 'big', lane, kind: 6, r: p.slow, r0: p.quick, ...SIZE.big, paint: Math.floor(r() * 12) };
      e.db = off + ((n - 1) * p.next + p.fall + p.slide) * v; e.m = off + (p.ahead + (e.r0 - e.r) * (e.db - off)) / (1 - e.r); // it keeps up with the player until its load is on the road, then brakes
      // truck: how much further on in the list the truck is
      for (let i = 0; i < n; i++) { const at = off + i * p.next * v; thing('cargo', { m: C + i * spillGap(v), off: at, drop: at + (p.fall + p.slide) * v, nth: i, truck: n - i }); } out.push(e); last = { ends: lane, end: e.m + block(e) }; continue;
    }
    const kind = type === 'big' ? 4 : type === 'works' ? -1 : coat ? coat[0] : r() < 0.14 ? 5 : Math.floor(r() * 4), size = SIZE[kind === 5 ? 'small' : type], e = { type, lane, kind, r: type === 'works' ? 0 : pattern.pace + (lane === quick ? apart : -apart) / 2 + (r() - 0.5) * 0.012, l: size.l, w: size.w, paint: coat ? coat[1] : Math.floor(r() * 12) };
    if (moves) e.to = other; if (q === 'e' || q === 'f') { e.r = 0.38; e.r0 = 0.72; } if (q === 'm' || q === 'n') { e.r = 0.5; e.r0 = 0; e.kerb = true; }
    if (e.r && !moves && !e.kerb) { const past = start + (e.l + HERO.l) / 0.6 - shut[lane]; e.r = Math.min(e.r, Math.max(0.28, ((past - 7) / (past + 60)) * calmed)); } const half = block(e);
    e.m = start + half; if (type === 'works') shut[lane] = e.m; if (moves) { e.sg = e.m - CROSS.signal * v; e.cs = e.m - CROSS.start * v; e.ce = e.m - CROSS.end * v; }
    if (e.kerb) { e.sg = e.m - 3.4 * v; e.cs = e.db = e.m - 2.15 * v; e.ce = e.m - 1.2 * v; } else if (e.r0) e.db = e.m - 1.5 * v; last = { ends, end: e.m + half }; out.push(e);
  }
  if (pad) pad.len = Math.min(3.2 * v, last.end - pad.m); out.stop = last.end; out.held = last.ends; return out;
}
const byId = new Map(PATTERNS.map((p) => [p.id, p])), made = new Map();
export function layout(level) {
  if (made.has(level)) return made.get(level); const finale = C.finaleOf(level), leaps = PATTERNS.filter((p) => p.from <= level && !p.barrier && /[rs]/.test(p.road)).sort((a, b) => a.d - b.d).slice(0, 4); let climax = finale === 'roadblock' && leaps.length > 0;
  const cfg = configOf(level), v = cfg.v, r = rng(1 + (Math.imul(W.levelSeed(W.TOUR_SEED, level), 7919) + GEN * 104729) % 1e9), pad = cfg.window * 0.36, list = [], used = [], end = cfg.goal - v * 0.7;
  // theme: each level leans towards two of the situations met so far
  const allowed = PATTERNS.filter((p) => p.from <= level), news = Object.keys(MECHANICS).find((k) => MECHANICS[k].from === level), known = Object.keys(MECHANICS).filter((k) => MECHANICS[k].from <= level && MECHANICS[k].has), theme = [known[level % known.length], known[Math.floor(r() * known.length)]]; let at = v * (0.6 + (TUNING.early.lead[level - 1] || 0)), lanes = [true, false], seenTo = 0, spare = 0, held = 1, flow = 0, tapped = 0; const shut = [-1e9, -1e9]; // the player always starts in the left lane. held: the lane the last thing was in, so the next can close the other one
  const spots = [], drop = C.CHASE.drop; let fallen = cfg.goal * drop.from - C.dropEvery(level) * v; // where containers may fall
  let quiet = TUNING.intro[level]?.quiet || 0;
  while (at < end) {
    if (quiet && at > cfg.goal * C.CHASE.light.from) { at += quiet * v; quiet = 0; }
    if (finale === 'airdrop' && at > fallen + (C.dropEvery(level) - drop.land) * v && at > cfg.goal * drop.from && at < end - 2.6 * v) { fallen = at + drop.land * v; spots.push({ m: fallen, lock: fallen - drop.lock * v }); at += drop.gap * v; }
    // Each level breathes in: easier at the start, hardest in its last third.
    const u = at / cfg.goal, aim = cfg.aim + (u < 0.25 ? -1.2 : u > 0.68 ? 0.9 : 0), recent = used.slice(-Math.min(5, allowed.length - 2)); let done = false;
    for (let go = 0; go < 24 && !done; go++) {
      const lately = used.slice(-2).flatMap((id) => uses(byId.get(id))), odds = allowed.map((p) => { const has = uses(p); return (recent.includes(p.id) ? 0 : Math.exp(-(((p.d - aim) / 1.2) ** 2)) + (has.length ? 4e-3 : 1e-4)) * (news && has.includes(news) ? 5 : 1) * (has.some((k) => theme.includes(k)) ? 2.6 : 1) * (has.some((k) => lately.includes(k)) ? 0.25 : 1) * (has.includes('ramps') && used.filter((id) => uses(byId.get(id)).includes('ramps')).length >= 1 + Math.floor(level / 25) ? 0 : 1); }); let q = r() * odds.reduce((a, b) => a + b), pick = allowed[Math.max(0, odds.findIndex((o) => (q -= o) < 0))];
      if (news && used.length === 1 && go < 6) pick = allowed.filter((p) => (MECHANICS[news].has ? uses(p).includes(news) : p.convoy)).sort((a, b) => a.d - b.d)[0]; // something new is met on its own, early on
      if (go > 14) pick = PATTERNS[used.at(-1) === PATTERNS[0].id ? 1 : 0]; // the fallback: a simple pattern at the speed of the traffic before it, with a little more room each time
      const big = climax && at > cfg.goal - v * 8 && go < 12; if (big) pick = leaps[go % leaps.length]; // the last roadblock is jumped
      const linked = level > 60 && r() < Math.min(0.6, (level - 60) / 400), room = (cfg.window + (linked ? 0 : cfg.rest * (0.7 + r() * 0.6)) + Math.max(0, go - 14) * 0.15) * v, side = r() < 0.88 ? 1 - held : held, add = build(go > 4 && flow && !/[^abAB.xy]/.test(pick.road) ? { ...pick, pace: flow } : pick, cfg, at, leads(pick) === (side === 1), r, room, shut), stop = add.stop; if (pick.id === used.at(-1) && !big) continue; if (climax && !big && at <= cfg.goal - v * 8 && stop > cfg.goal - v * 5) continue; /* leaves room for that jump */ if (stop > end) { spare++; if (spare > 12) break; continue; }
      const near = [...list.slice(-18), ...add]; if (!tidy(near, v) || add.some((e) => !soft(e) && !e.over && !e.nth /* a second crate lands right behind the first, in a lane already closed */ && reaction(e, v * (e.r ? 1 : add[0].type === 'boost' ? BOOST : 1)) < 0.85)) continue;
      const way = solve(near, seenTo, stop + 1, v, { lanes, pad }); if (!way) continue; const taps = way.taps.length ? way.taps : [tapped]; if (go < 12 && !/[rsut]/.test(pick.road) && stop - taps.at(-1) > (2.3 + 2 * easyAt(level) ** 3) * v) continue; // keep the thumb busy, from the second level on
      add.forEach((e) => { e.pattern = pick.id; }); list.push(...add); used.push(pick.id); if (big) climax = false; at = stop; seenTo = stop + 1; lanes = way.lanes; held = add.held; add.forEach((e) => { if (e.type === 'works' || e.type === 'police') shut[e.lane] = e.m; }); done = true; tapped = taps.at(-1); flow = add.findLast((e) => e.r)?.r ?? flow;
    }
    if (!done) { if (spare > 12) break; at += 12; }
  }
  list.forEach((e, i) => { e.id = i; }); const way = solve(list, 0, cfg.goal, v, { lanes: [true, false], pad: pad * 0.9 }); if (!way) throw new Error(`level ${level} has no way through`);
  // Containers: kept only where the player can get out from under them in either lane.
  const drops = [], lanes0 = { lanes: [true, false], pad: pad * 0.9 }, walls = () => drops.map((q) => C.dropWall(q)), holds = (t) => drops.every((q) => C.laneAt(t, q.lock) === q.lane && !t.some((d) => Math.abs(d - q.lock) < 1.5)); let taps = way.taps;
  const attempt = (m) => { const q = { m, lock: m - drop.lock * v }; if (!C.dropFair(q, list, v, cfg.goal, pad * 0.9)) return false; drops.push({ ...q, lane: C.laneAt(taps, q.lock) }); const again = solve([...list, ...walls()], 0, cfg.goal, v, lanes0); if (again && holds(again.taps)) { taps = again.taps; return true; } drops.pop(); return false; };
  for (const { m } of spots) [0, 0.1, -0.1, 0.2, -0.2, 0.3].some((k) => attempt(m + k * v)); // the gaps left for them first, then wherever else there is room
  if (finale === 'airdrop') { const every = C.dropEvery(level) * v * 0.85; for (let m = cfg.goal * drop.from; m < cfg.goal - 2.2 * v; m += 0.18 * v) { const by = drops.find((q) => Math.abs(q.m - m) < every); if (by) m = Math.max(m, by.m + every - 0.18 * v); else attempt(m); } drops.sort((a, b) => a.m - b.m); }
  // Then the police: who charges when, checked against the same rules as everything else.
  const rams = []; for (const q of C.ramsFor(level, cfg, list, taps, finale)) { if (drops.some((o) => q.end > o.m - 3 * v && q.at < o.m + 1.8 * v)) continue; const again = solve([...list, ...walls(), ...rams.map(C.ramWall), C.ramWall(q)], 0, cfg.goal, v, lanes0); if (again && holds(again.taps)) { rams.push(q); taps = again.taps; } }
  if (finale === 'roadblock') { let k = 0; for (const e of list) if (e.type === 'car' && e.kind !== 5 && e.r && !e.r0 && e.cs === undefined && e.m > cfg.goal * 0.4 && !rams.some((q) => q.hit === e.id) && k++ % 2 === 0) e.cop = true; } // police cars drive among the traffic
  const out = { level, gen: GEN, list, used, way: taps, finale, rams, drops: drops.map(({ m, lock }) => ({ m, lock })), coins: trails(level, cfg, list, taps) }; if (made.size > 4) made.delete(made.keys().next().value); made.set(level, out); return out;
}

// ---------- Coin trails ----------
// They mark the way through, or lead over a jump. None is ever needed. Few and tidy: what matters on the road is the traffic.
export const height = (u) => JUMP.lip * (1 - u) + JUMP.high * 4 * u * (1 - u); // u: 0 at the edge of the ramp, 1 at the landing
function trails(level, cfg, list, taps) {
  const r = rng(level * 6007 + 11), v = cfg.v, turn = SWITCH * v, coins = [], ramps = list.filter((e) => e.type === 'ramp'), busy = (D) => ramps.some((e) => D > e.m - 34 && D < e.m + e.l + e.fly + 8);
  const xAt = (D) => { let lane = 0, x = -LANE; for (const t of taps) { if (t > D) break; const u = clamp((D - t) / turn); x = heroX(lane ? 1 - u : u); lane = 1 - lane; } return x; }, put = (m, x, y = 0) => coins.push({ m, x, y });
  // Short straight rows, each within one lane: never across a lane change, so that they never run between the lanes, and with a good rest after each.
  const t = TUNING.trail; for (let D = 45 + r() * 15; D < cfg.goal - 30;) {
    const last = taps.filter((q) => q <= D).at(-1) ?? -99, from = Math.max(D, last + turn + 3), to = Math.min(cfg.goal - 20, (taps.find((q) => q > D) ?? 1e9) - 2), n = Math.min(t.row[0] + Math.floor(r() * (t.row[1] - t.row[0] + 1)), 1 + Math.floor((to - from) / t.apart));
    if (n < t.row[0]) { D = to + 2.5; continue; } let put1 = 0; for (let i = 0; i < n; i++) if (!busy(from + i * t.apart)) { put(from + i * t.apart, xAt(from + i * t.apart)); put1++; } D = from + n * t.apart + (put1 ? v * (t.rest[0] + r() * (t.rest[1] - t.rest[0])) : 0);
  }
  for (const e of ramps) { for (let i = 0; i < 3; i++) put(e.m - e.l - 16 + i * t.apart, xOf(e.lane)); for (let i = 1; i < 5; i++) put(e.m + e.l + (e.fly * i) / 5, xOf(e.lane), height(i / 5)); } // up a ramp and over the jump
  return coins.sort((a, b) => a.m - b.m);
}

// ---------- Driving ----------
// A run with an empty road.
export const blankRun = (cfg) => ({ cfg, finale: null, beam: null, lit: false, drops: [], rams: [], list: [], coins: [], sprint: 0, sprinting: false, surge: 0, kick: 0, closePay: 0, fever: 0, hot: 0, hotTime: 0, fevers: 0, extra: 0, smashed: 0, dodged: 0, gone: 0, per: 0, coinAt: 0, got: 0, y: 0, air: null, boostTo: -1, rush: 0, saves: cfg.saves, D: 0, p: 0, lane: 0, x: -LANE, side: 0, slow: 0, gap: cfg.gap, bumps: 0, damage: 0, close: 0, chain: 0, chainAt: -9, time: 0, over: null });
export function newRun(level) {
  const cfg = configOf(level), { list, coins, rams, drops, finale } = layout(level); return { ...blankRun(cfg), finale, beam: finale === 'searchlight' ? C.newBeam(level) : null, drops: drops.map((q) => ({ ...q, lane: null, left: null, done: false, hit: false })), rams: rams.map((q) => ({ ...q, done: false, struck: false, aimed: false, off: false, left: null })), list: list.map((e) => ({ ...e, was: false, inWay: false, hit: false, near: false, done: false })), coins: coins.map((c) => ({ ...c, got: false })) };
}
// The one control: go to the other lane. Tapping again part way across turns straight back.
export const tap = (run) => { if (!run.over) run.lane = 1 - run.lane; };
// How much of its speed the car has: it pulls away from rest, strongly at first, then eases into full speed.
export const launch = (time) => (time >= TUNING.launch ? 1 : Math.sin((Math.max(0, time) / TUNING.launch) * Math.PI / 2) ** 1.25);
// The run builds: it starts a little under the level's speed and ends well over it. Everything on the road goes by distance,
// and steering keeps up with the speed, so going faster never closes a way through. It only leaves less time to think.
export const sprintAt = (cfg) => cfg.goal - Math.min(TUNING.pace.last, cfg.goal * TUNING.pace.share);
export function paceOf(run) { const t = TUNING.pace, p = run.pace, to = p ? p.to : mix(...t.to, ease(run.cfg.level, t.over)); return mix(t.from, to, clamp(run.D / (p ? p.over : run.cfg.goal))) + t.sprint * run.sprint + TUNING.near.kick * run.kick; }
export const streak = (chain) => Math.max(1, Math.min(TUNING.near.most, chain));
export const speedOf = (run) => run.cfg.v * paceOf(run) * launch(run.time) * (1 - 0.3 * run.slow) * (1 + (BOOST - 1) * run.rush);
// One small step. Returns what happened, if anything: close, bump, crash, caught or won, and with what.
export function step(run, dt) {
  if (run.over) return null; run.turn?.(run); /* endless: on into the next section */ const { cfg } = run, g = TUNING.gap, was = run.x; run.time += dt; run.slow = Math.max(0, run.slow - dt * 1.4); run.kick = Math.max(0, run.kick - dt / TUNING.near.fade); const pace = paceOf(run);
  const D0 = run.D; run.rush = clamp(run.rush + (run.D < run.boostTo || run.hot > 0.6 ? 5 : -2) * dt); run.D += speedOf(run) * dt; run.p = clamp(run.p + ((run.lane ? dt : -dt) / SWITCH) * pace * Math.max(0.12, launch(run.time))); /* steering needs speed, so a lane change always takes the same stretch of road */ run.x = heroX(run.p); run.side = (run.x - was) / dt; run.gap = Math.min(g.most, run.gap + cfg.regain * dt); let event = null; run.y = 0;
  // The final sprint: everything faster, and the police come right up behind, but never so close that one scrape is the end.
  if (!run.sprinting && run.D >= sprintAt(cfg)) { run.sprinting = true; run.surge = 1; event = { type: 'sprint' }; }
  if (run.sprinting) run.sprint = Math.min(1, run.sprint + dt / 0.7); if (run.surge > 0) { run.surge -= dt; const near = g.caught + cfg.bump + TUNING.pace.surge; if (run.gap > near) run.gap = Math.max(near, run.gap - 26 * dt); }
  if (run.air) { const u = (run.D - run.air.from) / (run.air.to - run.air.from); if (u >= 1) { run.air = null; event = { type: 'land' }; } else run.y = height(Math.max(0, u)); }
  for (const e of run.list) if (soft(e) && !e.done && Math.abs(e.m - run.D) < 12 && Math.abs(xOf(e.lane) - run.x) < (e.type === 'ramp' ? 1.4 : 1.8)) {
    if (e.type === 'boost') { if (D0 < e.m && run.D >= e.m) { e.done = true; run.boostTo = e.m + e.len; event ||= { type: 'boost', e }; } continue; }
    const lip = e.m + e.l, foot = e.m - e.l; if (run.D >= foot && run.D < lip) run.y = (JUMP.lip * (run.D - foot)) / (lip - foot); if (D0 < lip && run.D >= lip) { e.done = true; run.air = { from: lip, to: lip + e.fly }; run.y = JUMP.lip; event = { type: 'jump', e }; }
  }
  while (run.coinAt < run.coins.length && run.coins[run.coinAt].m < run.D - 2) run.coinAt++;
  for (let i = run.coinAt; i < run.coins.length && run.coins[i].m < run.D + 2; i++) { const c = run.coins[i]; if (!c.got && Math.abs(c.x - run.x) < 1.25 && Math.abs(c.y - run.y) < 1.5) { c.got = true; run.got++; run.extra += TUNING.coin * (run.hot ? C.CHASE.fever.times : 1) - 1; if (!run.hot) run.fever += (C.CHASE.fever.coins * (1 + 0.5 * easyAt(cfg.level))) / (run.per || run.coins.length); } }
  if (!run.air) for (const e of run.list) {
    if (e.hit || soft(e) || run.D < e.drop || Math.abs(e.m - run.D) > 40) continue; const s = along(e, run.D), x = across(e, run.D), os = e.l + HERO.l - Math.abs(s - run.D), ox = e.w + HERO.w - Math.abs(x - run.x);
    if (os > 0 && ox > 0) {
      if (run.hot) { e.hit = true; e.flung = 'smash'; run.smashed++; run.extra += C.CHASE.fever.smash; event ||= { type: 'smash', e }; continue; } // Fever: straight through
      if (!e.was && ox > 0.35 && run.saves > 0) { run.saves--; e.hit = true; e.flung = 'smash'; run.slow = 1; run.bumps++; run.chain = 0; run.gap -= cfg.bump; event = { type: 'saved', e }; continue; } // the first levels forgive a crash or two: what was in the way is knocked aside
      if (!e.was && ox > 0.35) { run.over = 'crash'; return { type: 'crash', e }; }
      // Caught it from the side: a scrape. The player is shoved back the way they came and the police gain.
      e.hit = true; run.lane = run.x > x ? 1 : 0; run.slow = 1; run.bumps++; run.chain = 0; run.gap -= cfg.bump; if (run.gap <= g.caught) { run.over = 'caught'; return { type: 'caught', e }; } event = { type: 'bump', e };
    }
    // A close pass: out of its way at the very last moment, or into the gap right in front of it.
    const pass = cfg.v * (1 - e.r), n = TUNING.near;
    if (!e.near && !e.hit && (s > run.D ? e.inWay && ox <= 0 && -os < n.ahead * pass : os < 0 && !e.inWay && ox > 0 && -os < n.behind * pass)) { // the closest shave of all, already level with its bumper, counts too
      e.near = true; run.close++; run.chain = run.time - run.chainAt < n.chain ? run.chain + 1 : 1; run.chainAt = run.time; run.kick = Math.min(1, 0.4 + 0.15 * run.chain); const pays = TUNING.coins.close * streak(run.chain), hair = s > run.D && -os < n.hair * pass; run.closePay += pays; run.gap = Math.min(g.most, run.gap + g.close); if (!run.hot) run.fever += C.CHASE.fever.close; event ||= { type: 'close', e, chain: run.chain, pays, hair };
    }
    e.inWay = ox > 0; e.was = os > 0;
  }
  // Police charging up from behind.
  for (const q of run.rams) {
    // It only comes when the player is there to be hit. Someone already safe in the other lane is left alone, and gets no praise for it.
    const t = C.CHASE.ram, mine = run.lane === q.lane; if (q.done || run.D < q.at - t.look * cfg.v) continue;
    if (!q.aimed) { if (mine && run.D <= q.at - t.commit * cfg.v) q.aimed = true; else { if (run.D > q.at - t.commit * cfg.v) q.done = q.off = true; continue; } }
    if (mine) q.left = null; else q.left ??= run.D;
    if (run.D < q.at) continue; const e = run.list[q.hit - run.gone], inLane = !run.air && Math.abs(run.x - xOf(q.lane)) < C.CHASE.ram.wide;
    if (inLane) { q.struck = true; if (run.hot) { q.done = true; run.smashed++; run.extra += C.CHASE.fever.smash; event ||= { type: 'smash', ram: q }; continue; } run.bumps++; run.damage++; run.chain = 0; run.slow = Math.max(run.slow, 0.7); run.gap -= cfg.bump; q.done = true; if (run.damage >= C.CHASE.ram.hits) { run.over = 'wrecked'; return { type: 'wrecked', ram: q }; } if (run.gap <= g.caught) { run.over = 'caught'; return { type: 'caught', ram: q }; } event = { type: 'rammed', ram: q }; continue; }
    if (run.D >= q.end) { q.done = true; run.dodged++; if (!e.hit) { e.hit = true; e.flung = 'ram'; } // the later the jump, the better it pays
      const late = q.left === null ? 0 : (q.end - q.left) / cfg.v, grade = late <= t.perfect ? 2 : late <= t.nice ? 1 : 0; if (!run.hot) run.fever += C.CHASE.fever.dodge * [0.25, 0.75, 1.25][grade]; run.gap = Math.min(g.most, run.gap + g.close * [0, 2, 3][grade]); event ||= { type: 'dodge', e, ram: q, grade }; }
  }
  // A container: it fixes on the lane the player is in, and comes down where they are about to be.
  for (const q of run.drops) {
    if (q.done || run.D < q.lock) continue; const t = C.CHASE.drop; if (q.lane === null) { q.lane = run.lane; event ||= { type: 'locked', drop: q }; }
    if (run.lane === q.lane) q.left = null; else q.left ??= run.D; if (run.D < q.m) continue;
    if (!run.air && Math.abs(run.x - xOf(q.lane)) < t.wide) { if (!run.hot) { run.over = 'crushed'; return { type: 'crushed', drop: q }; } q.done = q.hit = true; run.smashed++; run.extra += C.CHASE.fever.smash; event ||= { type: 'smash', drop: q }; continue; }
    if (run.D < q.m + t.l + HERO.l) continue; q.done = true; run.dodged++; const late = q.left === null ? 9 : (q.m - q.left) / cfg.v, grade = late <= t.perfect ? 2 : late <= t.nice ? 1 : 0, pays = grade * t.pay; run.closePay += pays;
    if (!run.hot) run.fever += C.CHASE.fever.dodge * [0.4, 0.75, 1.25][grade]; run.gap = Math.min(g.most, run.gap + g.close * [1, 2, 3][grade]); event ||= { type: 'missed', drop: q, grade, pays };
  }
  // The searchlight: being seen fills its meter.
  if (run.beam) { const what = C.stepBeam(run.beam, run, (run.D - D0) / cfg.v / (run.hot ? 1 + (BOOST - 1) * run.rush : 1)); /* the speed Fever adds does not make the light any quicker */ run.lit = run.beam.lit; if (what === 'blast') { run.over = 'blasted'; return { type: 'blasted' }; } if (what) event ||= { type: what }; }
  if (run.D >= cfg.goal) { run.over = 'won'; return { type: 'won' }; }
  if (run.hot) { run.hot = Math.max(0.001, run.hot - dt); run.hotTime += dt; if (run.hot <= 0.001 && !event && Math.floor(run.time * 12) !== Math.floor((run.time - dt) * 12) && C.clearAhead(run)) { run.hot = run.fever = 0; event = { type: 'cool' }; } } else if (run.fever >= 1 && !event) { run.hot = C.CHASE.fever.secs; run.fevers++; event = { type: 'fever' }; }
  return event;
}
// first: this level had never been finished before; replays pay what is picked up on the road. fresh: how many stars were won for the first time.
export const rewards = (run, { first = true, fresh = 0 } = {}) => { const level = first ? run.cfg.coins : 0, close = run.closePay, stars = fresh * C.CHASE.stars.pay, got = run.got + run.extra; return { level, close, stars, got, total: level + close + stars + got }; };
