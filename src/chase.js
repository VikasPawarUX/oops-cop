// What makes a run exciting: Fever, police that ram, the big chase at the end of each country, and stars.
// Pure rules, no rendering. Everything is laid out per level, so a level plays the same way every time.
import { solve, xOf, block, along, across, HERO, SWITCH } from './road.js';
import { rng } from './logic.js';
import { planOf } from './tour.js';

// ---------- Balance ----------
export const CHASE = {
  fever: { close: 0.08, coins: 1.6, dodge: 0.2, secs: 5, times: 2, smash: 2 }, // how much of the meter a close call, all of a level's coins together and a dodged ram fill; how long it lasts; what coins are worth in it; coins for each thing smashed
  ram: { from: 4, more: 16, every: 8, most: 6, start: 0.3, apart: 4.5, lead: 0.28, slack: 0.26, closing: 12, wide: 1.3, hits: 2, look: 1.9, commit: 0.9, nice: 1.2, perfect: 0.45 }, // first level with rams, first with a second one, levels per extra ram after that, most in one level; how far in the first may come; seconds between two; how early they strike; seconds always left to dodge; metres a second they gain; how wide they are; hits the car can take before it is a wreck; seconds before it strikes that it starts to look for the player, and has to have made up its mind; how late a dodge has to be, in seconds before the smash, to be a nice one or a perfect one
  light: { from: 0.1, wide: 1.6, react: 0.36, speed: 8, fill: [1.7, 1.3], boxed: 0.35, cap: 0.65, room: 0.8, over: 30, drain: 1.9, alarm: 0.6, bored: 0.3, rest: 2.4, come: 0.9, soft: { 15: 1, 27: 0.5, 39: 0.2 }, ease: { fill: 1.4, react: 0.3, speed: -2.5, drain: -0.7, rest: 1.4 } }, // the searchlight: how far into the level it arrives; how near its middle counts as seen; seconds before it follows a lane change, and metres a second it then moves; seconds in the light until the end, early and late in the game; how fast it fills instead while traffic leaves nowhere to go, how full that can ever make it, and seconds of open road in the other lane that count as somewhere; seconds in the dark to clear a full meter; how full it is when the alarm goes; how full it must have been for an escape to count; seconds the helicopter then stays away; seconds it takes to arrive; how gentle it is the first times it is met, by level; and what full gentleness adds to those numbers
  drop: { from: 0.14, every: [4.6, 3.2], over: 30, lock: 1.15, react: 0.42, gap: 1.3, land: 0.74, l: 2.2, wide: 1.8, nice: 0.75, perfect: 0.36, pay: 3 }, // containers: how far in the first may fall; seconds between two, early and late in the game; seconds before it lands that it fixes on a lane; seconds of that the player may spend noticing; seconds of road kept free of traffic around it, and where in that it lands; half its length; how near its middle is a hit; how late an escape has to be, in seconds, to be nice or perfect; coins for a late one
  crowd: [0, 0.34, 0.68],   // how far into a level each police car joins
  stars: { coins: 0.85, close: [0.16, 0.36], smash: [2, 5], over: 60, plain: 3, pay: 25 }, // what the second star takes: a share of the level's coins, close calls for every second of the level, or things smashed in Fever, the last two early and late in the game; how many levels ask only for coins at first; and coins for each new star after the first
};
export const FINALES = ['searchlight', 'truck', 'airdrop', 'roadblock'];
export const CALM = 3; // the first levels have no big chase at all
export function finaleOf(level) { const n = level > CALM && planOf(level).chase; return n ? FINALES[(n - 1) % FINALES.length] : null; } // they take turns, so two in a row are never alike
export const ramsIn = (level, finale) => (CHASE.light.soft[level] === 1 ? 0 : Math.max(finale === 'truck' ? 3 : 0, level < CHASE.ram.from ? 0 : Math.min(CHASE.ram.most, 1 + Math.max(0, 1 + Math.floor((level - CHASE.ram.more) / CHASE.ram.every))) + (finale === 'truck' ? 2 : 0)));

// ---------- Rams ----------
// A police car charges up one lane just as something is about to close it. Out of the way in time, and it hits the traffic instead.
// It never asks for a lane change that was not needed anyway, only for a slightly prompter one.
export function ramsFor(level, cfg, list, taps, finale) {
  const want = ramsIn(level, finale), v = cfg.v, t = CHASE.ram, turn = SWITCH * v, ramps = list.filter((e) => e.type === 'ramp'), able = []; if (!want) return [];
  let lane = 0; for (const tap of taps) {
    const from = lane; lane = 1 - lane; if (tap < cfg.goal * t.start || tap > cfg.goal - 2.5 * v) continue;
    let e = null; for (const q of list) if (q.type !== 'boost' && q.type !== 'ramp' && !q.over && (q.to ?? q.lane) === from && q.m > tap && (!e || q.m - block(q) < e.m - block(e))) e = q;
    if (!e || !e.r || e.cs !== undefined || e.r0 !== undefined || (e.type !== 'car' && e.type !== 'big')) continue; const end = e.m - block(e); if (end - tap > 1.6 * v || ramps.some((r) => end > r.m - 2.5 * v && end < r.m + r.l + r.fly + 2 * v)) continue;
    let open = -1e9; for (const q of list) if (q.type !== 'boost' && q !== e && (q.lane !== from || q.to === 1 - from || q.kerb) && q.m < end + 0.2 * v) open = Math.max(open, q.m + block(q)); // when the other lane was last taken
    const slack = (end - open) / v, lead = Math.max(0, Math.min(t.lead, slack - t.slack - SWITCH * 0.5)); if (slack < 0.2) continue; // where it is tight they strike no earlier than the traffic itself
    able.push({ lane: from, at: end - lead * v, end, hit: e.id, slack: lead * 2 });
  }
  const r = rng(level * 3511 + 5), out = []; able.forEach((q) => { q.luck = q.slack + r() * 0.35 + (q.end / cfg.goal) * 0.3; }); // more of them later on
  for (const q of able.sort((a, b) => b.luck - a.luck)) { if (out.length >= want) break; if (out.every((o) => Math.abs(o.end - q.end) > t.apart * v)) out.push({ lane: q.lane, at: q.at, end: q.end, hit: q.hit }); }
  return out.sort((a, b) => a.end - b.end);
}
// As something the solver has to steer around.
export const ramWall = (q) => ({ type: 'ram', lane: q.lane, r: 0, l: 1, w: 0.45, m: (q.at + q.end) / 2, from: q.at, to: q.end });
// Where it is, measured from the player: level with them at the moment it hits what is in front.
export function ramAt(q, D, v) { const left = Math.max(0, q.end - D) / v, last = Math.max(0.1, (q.end - q.at) / v); return left < last ? -0.2 - (3.4 * left) / last : -3.6 - (left - last) * CHASE.ram.closing; }

// ---------- The helicopter's searchlight ----------
// It hunts the player all the way, but always a moment behind: a lane change leaves it shining on the wrong lane until it catches up.
// Being seen fills the meter, the dark drains it. Clear it and the helicopter loses the player for a while; let it fill and it fires.
// Fever is no shelter from it: the car goes through traffic then, but the light still sees it.
const grow = (level, [a, b], over) => a + (b - a) * (1 - Math.exp(-(level - 1) / over));
export const newBeam = (level) => { const c = CHASE.light, k = c.soft[level] || 0, now = (q) => c[q] + k * c.ease[q]; return { x: 0, lane: 0, wait: 0, ahead: 14, rest: 1e9, meter: 0, peak: 0, lit: false, alarm: false, fill: grow(level, c.fill, c.over) + k * c.ease.fill, react: now('react'), speed: now('speed'), drain: now('drain'), away: now('rest') }; };
// Whether traffic leaves the player nowhere to go right now. Being seen then hardly counts: the light only punishes staying when there was a way out.
export function boxedIn(run) {
  if (run.air) return true; if (run.hot) return false; /* in Fever nothing is in the way */ const v = run.cfg.v, x = xOf(1 - run.lane); for (const e of run.list) {
    if (e.hit || e.over || e.type === 'boost' || Math.abs(e.m - run.D) > 5 * v) continue; if (e.type === 'ramp') { if (run.D > e.m - e.l - 1.2 * v && run.D < e.m + e.l + e.fly) return true; continue; }
    for (let t = 0; t <= CHASE.light.room; t += 0.11) { const D = run.D + t * v; if (Math.abs(along(e, D) - D) < e.l + HERO.l + 0.4 && Math.abs(across(e, D) - x) < e.w + HERO.w) return true; }
  }
  return run.rams.some((q) => !q.done && q.lane !== run.lane && run.D > q.at - 1.2 * v);
}
// Whether the other lane really leads somewhere, not just into the back of something. Looked up a few times a second, and only for the last stretch of the meter.
function wayOut(run, b) {
  if (run.hot) return true; const v = run.cfg.v, from = run.D + (SWITCH + 0.05) * v, to = Math.min(run.cfg.goal, run.D + 3.4 * v); if (to - from < v) return true; if (b.asked !== undefined && run.D - b.asked < 0.08 * v && b.askedLane === run.lane) return b.open;
  b.asked = run.D; b.askedLane = run.lane; const near = run.list.filter((e) => !e.hit && e.m > run.D - 60 && e.m < run.D + 5.5 * v); return (b.open = !!solve([...near, ...run.rams.filter((q) => !q.done).map(ramWall)], from, to, v, { lanes: [run.lane === 1, run.lane === 0], pad: run.cfg.window * 0.25 }));
}
// t: seconds at the level's own speed, so that the hunt goes by distance like everything else. Returns what happened, if anything: found, alarm, lost or blast.
export function stepBeam(b, run, t) {
  const c = CHASE.light; b.lit = false; if (b.rest > 1e6 && run.D >= (b.from ?? run.cfg.goal * c.from)) b.rest = 0.01;
  if (b.rest > 0) { b.rest -= t; b.ahead = Math.min(14, b.ahead + 30 * t); b.x += (Math.sin(run.D / 17) * 5 - b.x) * Math.min(1, 4 * t); if (b.rest > 0) return null; b.rest = 0; b.lane = run.lane; b.wait = 0; return 'found'; }
  b.ahead = Math.max(0, b.ahead - (14 / c.come) * t); if (run.lane !== b.lane) { b.wait += t; if (b.wait >= b.react) { b.lane = run.lane; b.wait = 0; } } else b.wait = Math.max(0, b.wait - t); // flicking back and forth does not fool it for long
  const to = xOf(b.lane), go = b.speed * t; b.x += Math.max(-go, Math.min(go, to - b.x)); b.lit = b.ahead < 1.5 && Math.abs(run.x - b.x) < c.wide;
  if (!b.lit) b.meter = Math.max(0, b.meter - t / b.drain); else if (!boxedIn(run) && (b.meter < c.cap || wayOut(run, b))) b.meter += t / b.fill; else if (b.meter < c.cap) b.meter = Math.min(c.cap, b.meter + (t / b.fill) * c.boxed); // it can only finish off someone who could have moved
  b.peak = Math.max(b.peak, b.meter); if (b.meter >= 1) return 'blast';
  if (!b.meter && !b.lit && b.peak > c.bored) { b.rest = b.away; b.peak = 0; b.alarm = false; return 'lost'; }
  if (b.meter > c.alarm && !b.alarm) { b.alarm = true; return 'alarm'; } if (b.meter < c.alarm * 0.7) b.alarm = false; return null;
}

// ---------- Containers from the helicopter ----------
export const dropEvery = (level) => grow(level, CHASE.drop.every, CHASE.drop.over);
// As something the solver has to steer around, once it has fixed on a lane.
export const dropWall = (q, lane = q.lane) => ({ type: 'ram', lane, r: 0, l: 1, w: 0.45, wide: CHASE.drop.wide + 0.15, m: q.m, from: q.m - 1.5, to: q.m + CHASE.drop.l + 3.6 });
// It lands on bare road: no traffic under it, and none driving into it while it can still be seen.
export function landsClear(q, list, lane) {
  const t = CHASE.drop, x = xOf(lane); for (const e of list) { if (e.type === 'boost' || Math.abs(e.m - q.m) > 90) continue; for (let D = q.m; D <= q.m + 10; D += 2) if (!(D < e.drop) && Math.abs(along(e, D) - q.m) < e.l + t.l && Math.abs(across(e, D) - x) < e.w + 1.25) return false; } return true;
}
// Whichever lane the player is in when it fixes on them, there has to be a way out, with time to notice it first.
export function dropFair(q, list, v, goal, pad) {
  const to = Math.min(goal, q.m + 2.5 * v); return [0, 1].every((lane) => { const lanes = [lane === 0, lane === 1]; return !solve(list, q.lock, to, v, { lanes }) || landsClear(q, list, lane) && solve([...list, dropWall(q, lane)], q.lock + CHASE.drop.react * v, to, v, { lanes, pad }); });
}
export const laneAt = (taps, D) => taps.filter((t) => t < D).length % 2;

// ---------- Fever ----------
// It only ends once there is a fair way on from wherever the player is: nobody is dropped into the back of a truck.
export function clearAhead(run) {
  if (run.air || (run.p > 0 && run.p < 1)) return false; if (run.list.some((e) => e.type === 'ramp' && run.D > e.m - e.l && run.D < e.m + e.l + e.fly)) return false; /* past the foot of a ramp without having taken it: the roadblock behind it is still ahead */ const v = run.cfg.v, near = run.list.filter((e) => !e.hit && e.m > run.D - 60 && e.m < run.D + 5 * v);
  return !!solve([...near, ...run.rams.filter((q) => !q.done).map(ramWall), ...run.drops.filter((q) => !q.done && q.lane !== null).map((q) => dropWall(q))], run.D, Math.min(run.cfg.goal, run.D + 2.8 * v), v, { lanes: [run.lane === 0, run.lane === 1], pad: run.cfg.window * 0.3 });
}

// ---------- Stars ----------
// Three separate goals, kept once won: 1 finish, 2 something that changes from level to level, 4 not a scratch.
// The second: most of the coins, a number of close calls, or a number of things smashed in Fever.
const TASKS = ['coins', 'close', 'smash'], DONE = { coins: 'got', close: 'close', smash: 'smashed' };
export const taskOf = (level) => (level <= CHASE.stars.plain ? 'coins' : TASKS[level % TASKS.length]);
export function task(run) {
  const t = CHASE.stars, { level, goal, v } = run.cfg, kind = Number.isFinite(goal) ? taskOf(level) : 'coins';
  return { kind, need: kind === 'coins' ? Math.ceil(run.coins.length * t.coins) : kind === 'close' ? Math.max(4, Math.round((goal / v) * grow(level, t.close, t.over))) : Math.round(grow(level, t.smash, t.over)) };
}
export const taskDone = (run, kind) => run[DONE[kind]];
export const starsOf = (run) => (run.over === 'won' ? 1 + (taskDone(run, task(run).kind) >= task(run).need ? 2 : 0) + (run.bumps ? 0 : 4) : 0);
export const countStars = (mask) => [1, 2, 4].filter((b) => mask & b).length;
