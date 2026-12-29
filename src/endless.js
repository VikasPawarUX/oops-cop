// Endless: no finish line. Sections of road are joined end to end while the player drives, each one harder than the last.
// Every section is a whole level, already proven fair, and every join is checked again. Pure rules, no rendering.
import { layout, configOf, blankRun, solve, tidy } from './road.js';
import { finaleOf, newBeam } from './chase.js';
import { rng } from './logic.js';

// ---------- Balance ----------
export const ENDLESS = {
  opens: 25,              // levels to finish before it can be played
  first: 4, climb: 7,     // how hard the first section is, as a level number, and how many levels harder each one after it
  most: 260, spread: 30,  // where it stops climbing, and how many levels further a section may be picked from, so that no two runs are alike
  order: ['', 'searchlight', '', 'airdrop', '', 'truck', '', 'roadblock'], // what chases the player, section after section
  gaps: [0.35, 0.5, 0.7, 0.9, 1.2, 1.6, 2.2], // seconds of open road tried between two sections, shortest first
  ahead: 25,              // seconds of road there should always be in front
  pace: { to: 1.2, over: 6000 }, // speed builds with distance: how fast it gets, as a share of the section's speed, and over how many metres
  crowd: 2600,            // metres over which more police cars join
  mark: 1000, bonus: 50,  // coins for every so many metres
};
const MOST = 90; // no section comes from beyond this many levels past the hardest, whatever the numbers above say

// Which level section k of a run is made from.
export function levelAt(seed, k) {
  const t = ENDLESS, want = t.order[k % t.order.length] || null, base = Math.min(t.most, t.first + t.climb * k), r = rng(seed * 7919 + k * 104729 + 1), fits = []; for (let n = base; n <= base + MOST && (n <= base + (k ? Math.min(t.spread, 6 + 2 * k) : 2) || !fits.length); n++) if (finaleOf(n) === want) fits.push(n);
  return fits[Math.floor(r() * fits.length)];
}
const FIELDS = ['m', 'sg', 'cs', 'ce', 'db', 'off', 'drop'];
const move = (e, by) => { const q = { ...e }; for (const f of FIELDS) if (q[f] !== undefined) q[f] += by; return q; };
// Joins a section to the end of the road. Whichever lane the player comes out of the last one in, there is a way into this one.
export function join(run, l) {
  const t = run.endless, cfg = configOf(l.level), v = cfg.v, was = t.parts.at(-1), pad = cfg.window * 0.3, head = l.list.filter((e) => e.m < 9 * v), tail = was ? run.list.filter((e) => e.m > was.to - 4 * v) : []; let from = 0;
  if (was) for (const gap of ENDLESS.gaps) {
    from = was.to + gap * v; const near = [...tail, ...head.map((e) => move(e, from))], start = was.to - 0.2 * v, end = from + 5 * v; if (gap !== ENDLESS.gaps.at(-1) && !tidy(near)) continue;
    if ([0, 1].every((lane) => { const lanes = [lane === 0, lane === 1]; return !solve(tail, start, was.to + 0.1 * v, v, { lanes }) || solve(near, start, end, v, { lanes, pad }); })) break;
  }
  const base = t.count; t.count += l.list.length;
  run.list.push(...l.list.map((e, i) => ({ ...move(e, from), id: base + i, was: false, inWay: false, hit: false, near: false, done: false })));
  run.coins.push(...l.coins.map((c) => ({ ...c, m: c.m + from, got: false }))); run.drops.push(...l.drops.map((q) => ({ ...q, m: q.m + from, lock: q.lock + from, lane: null, left: null, done: false, hit: false })));
  run.rams.push(...l.rams.map((q) => ({ ...q, at: q.at + from, end: q.end + from, hit: q.hit + base, done: false, struck: false, aimed: false, off: false, left: null })));
  t.parts.push({ level: l.level, finale: l.finale, from, to: from + cfg.goal, first: base, cfg: { ...cfg, goal: Infinity }, coins: l.coins.length, way: l.way.map((d) => d + from) });
}
// lay: makes the road of a level. In the game a worker does this ahead of time; this is only for the first section, and in case the worker is late.
export function newEndless(seed, lay = layout) {
  const first = levelAt(seed, 0), run = blankRun({ ...configOf(first), goal: Infinity }); run.endless = { seed, lay, made: 0, at: -1, count: 0, parts: [] }; run.turn = turn; run.pace = ENDLESS.pace; extend(run); turn(run); return run;
}
// The level needed next, or 0 while there is enough road ahead.
export const wanted = (run) => { const t = run.endless; return t.parts.at(-1).to - run.D < ENDLESS.ahead * run.cfg.v ? levelAt(t.seed, t.made) : 0; };
export function extend(run, made) { const t = run.endless, n = levelAt(t.seed, t.made); if (made && made.level !== n) return; join(run, made || t.lay(n)); t.made++; }
// Called with every step: carries on into the next section, and clears away the road far behind.
function turn(run) {
  const t = run.endless; if (t.parts.at(-1).to - run.D < 170) extend(run); // never let the road run out in sight
  const next = t.parts[t.at + 1]; if (!next || run.D < next.from) return null; t.at++;
  run.cfg = next.cfg; run.per = next.coins; run.finale = next.finale; run.part = next; run.damage = 0; /* dents are forgiven with every section */ run.beam = next.finale === 'searchlight' ? newBeam(next.level) : null; run.lit = false; if (run.beam) run.beam.from = next.from + 2.5 * next.cfg.v;
  if (t.at > 1) { const old = t.parts.shift(); t.at--; const keep = t.parts[0]; run.list.splice(0, keep.first - run.gone); run.gone = keep.first; const cut = run.coins.findIndex((c) => c.m >= old.to); run.coins.splice(0, cut < 0 ? 0 : cut); run.coinAt = Math.max(0, run.coinAt - Math.max(0, cut)); run.rams = run.rams.filter((q) => q.hit >= keep.first); run.drops = run.drops.filter((q) => q.m > keep.from); }
  return { type: 'section', part: next };
}
