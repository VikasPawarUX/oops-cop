import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/road.js';
import { PATTERNS, MECHANICS, uses } from '../src/patterns.js';
import { rng } from '../src/logic.js';
import { TOUR, COUNTRIES, planOf as tourPlan, firstOf } from '../src/tour.js';

const LEVELS = [...Array.from({ length: 60 }, (_, i) => i + 1), 75, 100, 125, 180, 250, 400, 500, 777, 1000, 2500, 10000, 123456];
const copy = (o) => JSON.parse(JSON.stringify(o));
// Drives a level through the real rules, tapping where told, each tap late or early by up to "off" seconds.
function drive(level, taps, off = 0, seed = 1) {
  const run = R.newRun(level), r = rng(seed); run.beam = null; const at = taps.map((d) => d + (r() * 2 - 1) * off * run.cfg.v); let i = 0;
  while (!run.over) { while (i < at.length && run.D >= at[i]) { R.tap(run); i++; } R.step(run, 1 / 120); } return run;
}

test('there are plenty of different patterns, and every one can be driven, both ways round, from its first level to the last', () => {
  assert.ok(PATTERNS.length >= 40 && PATTERNS.length <= 120, `${PATTERNS.length}`); assert.equal(new Set(PATTERNS.map((p) => p.id)).size, PATTERNS.length);
  for (const p of PATTERNS) for (const level of [p.from, p.from + 30, 100, 1000].filter((n) => n >= p.from)) for (const flip of [false, true]) {
    const cfg = R.configOf(level), list = R.build(p, cfg, 60, flip, rng(3), cfg.v), end = list.stop + 2;
    assert.ok(R.tidy(list, cfg.v), `${p.id} at ${level}: traffic drives through itself`);
    for (const lanes of [[true, false], [false, true]]) assert.ok(R.solve(list, 0, end, cfg.v, { lanes, pad: cfg.window * 0.36 }), `${p.id} at ${level}: no fair way through`);
    for (const e of list) if (!['ramp', 'boost'].includes(e.type) && !e.over && !e.nth) assert.ok(R.reaction(e, cfg.v * (e.r || !p.road.startsWith('!') ? 1 : R.BOOST)) >= 0.85, `${p.id} at ${level}: seen too late`);
  }
});
// The searchlight hunts live, so no fixed way through can shake it off: helicopter.test.js drives those levels.
test('every level can be won by driving it, with room for shaky timing', () => {
  for (const n of LEVELS) { const { way } = R.layout(n); for (const off of [0, 0.05]) { const run = drive(n, way, off, n); assert.equal(run.over, 'won', `level ${n}: ${run.over} at ${run.D.toFixed(0)}`); assert.equal(run.bumps, 0); } }
});
test('a level is the same for everybody, every time', () => {
  const first = LEVELS.map((n) => JSON.stringify(R.layout(n))); [...LEVELS].reverse().forEach((n) => R.layout(n)); LEVELS.forEach((n, i) => assert.equal(JSON.stringify(R.layout(n)), first[i]));
  R.newRun(12).list[0].m = 0; assert.notEqual(copy(R.layout(12)).list[0].m, 0); assert.notEqual(JSON.stringify(R.layout(8).list), JSON.stringify(R.layout(9).list));
});
test('levels stay short, get harder without jumps and never go faster than is comfortable', () => {
  let was = null; for (let n = 1; n <= 1200; n++) {
    const c = R.configOf(n), secs = c.goal / c.v, [lo, hi] = n <= 5 ? [20, 32] : n <= 15 ? [28, 42] : n <= 30 ? [35, 47] : n <= 50 ? [40, 52] : [45, 75]; assert.ok(secs >= lo && secs <= hi, `level ${n} takes ${secs}`); assert.ok(c.v <= R.TUNING.speed.fast);
    if (R.TUNING.intro[n]) continue; // a level that introduces something big is easier than its neighbours: helicopter.test.js checks it
    if (was) { assert.ok(c.window <= was.window && c.window > was.window - (n === 4 ? 0.14 : 0.085)); assert.ok(c.v >= was.v && c.v < was.v + (n === 4 ? 1.7 : 1.05)); assert.ok(c.goal >= was.goal && c.goal <= was.goal + 75); } was = c;
  }
});
test('new things arrive one at a time and stay', () => {
  const has = (n, k) => R.layout(n).used.some((id) => uses(PATTERNS.find((p) => p.id === id)).includes(k)); assert.deepEqual(uses({ road: R.layout(1).used.map((id) => PATTERNS.find((p) => p.id === id).road).join('') }), []);
  for (const [k, n] of [['trucks', 2], ['roadworks', 4], ['ramps', 5], ['brakers', 6], ['boosts', 7], ['changers', 8], ['mergers', 9], ['hidden', 10], ['cargo', 11]]) { assert.ok(!has(n - 1, k), `${k} too soon`); assert.ok(has(n, k), `${k} missing on ${n}`); for (const a of [25, 45, 90, 300]) assert.ok([0, 1, 2, 3, 4, 5, 6].some((q) => has(a + q, k)), `${k} forgotten around ${a}`); }
  for (const n of LEVELS) { const { used } = R.layout(n); used.forEach((id, i) => assert.ok(i === 0 || used[i - 1] !== id, `level ${n} repeats ${id}`)); }
});
test('the tour starts with the fifteen countries in order', () => {
  assert.equal(COUNTRIES.map((c) => c.id).join(), 'miami,tokyo,paris,alps,dubai,rome,london,sydney,singapore,mumbai,amsterdam,santorini,vancouver,rio,norway'); for (let n = 1; n <= TOUR; n++) assert.equal(tourPlan(firstOf(n)).place.id, COUNTRIES[n - 1].id);
});
test('doing nothing crashes, a scrape is survivable, and scraping again soon gets you caught', () => {
  assert.equal(drive(1, []).over, 'crash'); const run = R.newRun(12); run.list = [{ id: 0, type: 'car', lane: 1, m: 30, r: 0.45, l: 1.9, w: 0.88 }, { id: 1, type: 'car', lane: 1, m: 60, r: 0.45, l: 1.9, w: 0.88 }];
  const seen = []; while (!run.over && run.D < 90) { if (Math.abs(run.D - 30) < 0.12 && run.lane === 0 && !run.bumps || Math.abs(run.D - 60) < 0.12 && run.lane === 0 && run.bumps === 1) R.tap(run); const e = R.step(run, 1 / 120); if (e) seen.push(e.type); } assert.deepEqual(seen, ['bump', 'caught']);
});
test('close passes are noticed, chain together, and each car only counts once', () => {
  const run = R.newRun(1), car = (id, lane, m) => ({ id, type: 'car', lane, m, r: 0.45, l: 1.9, w: 0.88 }), v = run.cfg.v, seen = []; run.list = [car(0, 0, 40), car(1, 1, 70)];
  const edge = (m) => m - (1.9 + R.HERO.l) / 0.55 - v * (R.SWITCH * 0.42 + 0.1), taps = [edge(40), edge(70)]; while (!run.over && run.D < 90) { if (run.D >= taps[0]) { taps.shift(); R.tap(run); } const e = R.step(run, 1 / 120); if (e) seen.push([e.type, e.chain]); }
  assert.deepEqual(seen, [['close', 1], ['close', 2]]); assert.equal(run.bumps, 0);
});
test('the first levels are a gentle way in: slow, roomy, no chases, and a crash or two forgiven', () => {
  for (let n = 1; n <= 3; n++) { const c = R.configOf(n), l = R.layout(n); assert.ok(c.window >= 0.8 && c.v < 25.5, `level ${n}`); assert.equal(l.rams.length + l.drops.length, 0); assert.equal(R.newRun(n).beam, null); for (let i = 1; i < l.way.length; i++) assert.ok((l.way[i] - l.way[i - 1]) / c.v > 1.2, `level ${n}: too quick`); }
  // From level 4 the real game begins: police that ram, and something new on every level, met on its own first.
  for (let n = 4; n <= 11; n++) { const l = R.layout(n), now = R.configOf(n), was = R.configOf(n - 1), news = Object.keys(MECHANICS).filter((k) => MECHANICS[k].from === n); assert.ok(l.rams.length + l.drops.length > 0, `level ${n}: no attacks`); assert.equal(news.length, 1); assert.ok(l.used.some((id) => uses(PATTERNS.find((p) => p.id === id)).includes(news[0])), `level ${n}: nothing new`); assert.ok(now.v > was.v && now.window < was.window && now.aim >= was.aim, `level ${n} is no harder than the one before`); }
  const run = R.newRun(2); run.coins = []; run.list = [40, 90, 140, 190].map((m, id) => ({ id, type: 'car', lane: 0, m, r: 0, l: 1.9, w: 0.88 })); const seen = []; while (!run.over && run.D < 250) { const e = R.step(run, 1 / 120); if (e) seen.push(e.type); }
  assert.deepEqual(seen, ['saved', 'saved', 'saved', 'crash']); assert.equal(run.bumps, 3); assert.equal(R.newRun(12).saves, 0);
});
test('there is always something to do: no empty stretches, and lane changes keep coming', () => {
  for (const n of LEVELS) { const { list, way, drops } = R.layout(n), v = R.configOf(n).v, m = [...list, ...drops].map((e) => e.m).sort((a, b) => a - b); m.forEach((q, i) => assert.ok(q - (m[i - 1] ?? 0) < (2.6 + (R.TUNING.intro[n]?.quiet || 0) + 1.6 * R.easyAt(n) + (i ? 0 : R.TUNING.early.lead[n - 1] || 0)) * v, `level ${n} is empty at ${q}`)); const secs = R.configOf(n).goal / v; assert.ok(way.length / secs > 0.38 - 0.1 * R.easyAt(n), `level ${n}: ${way.length} changes in ${secs}`); }
});
test('the ramp is the way over a roadblock, and missing it ends the run', () => {
  const ramp = PATTERNS.find((p) => p.id === 'ramp'), base = R.newRun(12), go = (lane) => { const run = R.newRun(12); run.list = R.build(ramp, run.cfg, 40, false, rng(2)).map((e, id) => ({ ...e, id })); run.coins = []; const side = run.list[0].lane, seen = []; let high = 0; if (side !== (lane ? 1 : 0)) { /* stays put */ } while (!run.over && run.D < 150) { if (lane && run.lane !== side || !lane && run.lane === side) R.tap(run); const e = R.step(run, 1 / 120); if (e) seen.push(e.type); high = Math.max(high, run.y); } return { seen, high, over: run.over }; };
  const good = go(true), bad = go(false); assert.deepEqual(good.seen, ['jump', 'land']); assert.ok(good.high > 2); assert.equal(good.over, null); assert.equal(bad.over, 'crash'); assert.ok(base.list.length);
});
test('crates only count once they have fallen, and brakers really slow down', () => {
  const cfg = R.configOf(12), seen = new Set(); for (const n of [12, 30, 150]) for (let k = 1; k < 20; k++) {
    const cfg = R.configOf(n), v = cfg.v, all = R.build(PATTERNS.find((p) => p.id === 'cargo'), cfg, 200, false, rng(k)), crates = all.filter((e) => e.type === 'cargo'), truck = all[crates[0].truck], far = (D) => R.along(truck, D) - D; seen.add(`${n} ${crates.length}`); assert.equal(truck.type, 'big');
    crates.forEach((c, i) => { assert.equal(all[i + c.truck], truck); assert.ok(R.along(truck, c.drop) - truck.l > c.m + c.l + 0.8, 'the truck has left it behind'); assert.ok(c.m - c.drop > 0.12 * v, 'it lies still before anybody reaches it'); assert.ok(Math.abs(R.along(truck, c.off) - R.SPILL.bed[i] - (c.m - R.spillRun(v))) < 0.9, 'it starts out on the truck'); });
    const first = crates[0]; assert.ok(Math.abs(far(first.off) - R.SPILL.ahead) < 0.8 && far(first.off - v) < R.SIGHT, 'the truck is in full view for a second before it sheds its load'); assert.ok((first.m - first.off) / v > 1.1, 'time to see it fall and move over');
  } assert.ok(seen.has('12 1') && !seen.has('12 2') && seen.has('30 1') && seen.has('30 2'));
  const [e] = R.build(PATTERNS.find((p) => p.id === 'braker'), cfg, 60, false, rng(1)), pace = (D) => R.along(e, D + 1) - R.along(e, D); assert.ok(pace(e.db - 20) > 0.7 && pace(e.db + 10) < 0.4); assert.ok(R.along(e, e.db) - e.db > 25);
});
test('coins stay tidy: short straight rows in a lane, well apart, and never many at once', () => {
  for (const n of [1, 2, 5, 9, 14, 27, 40, 80, 200]) { const { coins } = R.layout(n), road = coins.filter((c) => !c.y); for (const c of road) assert.ok(Math.abs(Math.abs(c.x) - R.LANE) < 0.01, `level ${n}: between the lanes`); for (const c of coins) assert.ok(coins.filter((q) => q.m >= c.m && q.m < c.m + 38).length <= 8, `level ${n}: crowded at ${c.m.toFixed(0)}`); for (let i = 1; i < road.length; i++) assert.ok(road[i].m - road[i - 1].m > 2, `level ${n}: on top of each other`); }
});
test('coin trails can be collected, and never sit where nobody can drive', () => {
  for (const n of [1, 3, 8, 20, 60, 200]) { const run = drive(n, R.layout(n).way); assert.equal(run.over, 'won'); assert.ok(run.coins.length >= 15, `level ${n}: ${run.coins.length} coins`); assert.ok(run.got / run.coins.length > 0.5, `level ${n}: ${run.got} of ${run.coins.length}`); for (const c of run.coins) assert.ok(Math.abs(c.x) <= R.LANE + 0.01); }
});
test('neighbouring levels are made of different things', () => {
  for (let n = 10; n < 60; n += 7) { const a = R.layout(n).used, b = R.layout(n + 1).used; assert.ok(a.filter((x) => b.includes(x)).length < a.length * 0.75, `levels ${n} and ${n + 1}`); assert.ok(new Set(a).size > a.length * 0.6); }
});
test('the car pulls away from rest, gathers speed smoothly and is soon at full pace', () => {
  for (const n of [1, 30, 300]) { const run = R.newRun(n), v = run.cfg.v, speeds = []; const { way } = R.layout(n); let D = 0, k = 0; while (run.time < R.TUNING.launch + 0.1 && !run.over) { while (run.D >= way[k]) { R.tap(run); k++; } R.step(run, 1 / 120); speeds.push((run.D - D) * 120); D = run.D; } assert.equal(run.over, null); assert.ok(speeds[0] < v * 0.02); assert.ok(Math.abs(speeds.at(-1) - v * R.paceOf(run)) < 0.05); for (let i = 1; i < speeds.length; i++) { const up = speeds[i] - speeds[i - 1]; assert.ok(up > -1e-6 && up < v * 0.012, `level ${n}: jolt of ${up}`); } }
});
test('leaving it late is a close call, right up to the very last moment, and leaving plenty of room is not', () => {
  const share = (late) => { let close = 0, taps = 0; for (const n of [12, 14, 17, 20, 23, 31, 40]) { const run = R.newRun(n), { way } = R.layout(n); let i = 0; while (!run.over) { while (i < way.length && run.D >= way[i] + late * run.cfg.v) { R.tap(run); i++; } R.step(run, 1 / 120); } close += run.close; taps += i; } return close / taps; };
  assert.ok(share(0) < 0.1); assert.ok(share(0.2) > 0.7); assert.ok(share(0.25) > 0.8);
});
const follow = (n, late = 0, each = () => {}) => { const run = R.newRun(n), { way } = R.layout(n); run.beam = null; let i = 0; while (!run.over) { while (i < way.length && run.D >= way[i] + late * run.cfg.v) { R.tap(run); i++; } each(run, R.step(run, 1 / 120)); } return run; };
test('a run builds up, and going faster never closes the way through', () => {
  for (const n of [1, 2, 5, 10, 20, 40, 80, 200, 500]) { let mid = 0, end = 0, start = 0; const run = follow(n, 0.1, (r) => { const u = r.D / r.cfg.goal, q = R.paceOf(r) - R.TUNING.near.kick * r.kick; if (!start && u > 0.15) start = q; if (!mid && u > 0.5) mid = q; end = q; }); assert.equal(run.over, 'won', `level ${n}`); assert.ok(start < mid && mid < end && end > 1.1 && end < 1.22, `level ${n}: ${start} ${mid} ${end}`); }
});
test('close calls in a row multiply, up to a limit, and a scrape ends the streak', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 9].map(R.streak), [1, 1, 2, 3, 4, 4]); let paid = 0, top = 0; const run = follow(14, 0.15, (r, e) => { if (e?.type === 'close') { paid += e.pays; top = Math.max(top, e.pays); } }); assert.equal(top, 4 * R.TUNING.coins.close); assert.ok(run.closePay >= paid && run.closePay > run.close); assert.equal(R.rewards(run).close, run.closePay);
});
test('the final sprint brings the police close, but one scrape in it is never the end', () => {
  for (const n of [1, 3, 8, 20, 60, 200]) { let sprints = 0, least = 99; const run = follow(n, 0.1, (r, e) => { if (e?.type === 'sprint') sprints++; if (r.sprinting) least = Math.min(least, r.gap); }); assert.equal(sprints, 1); assert.ok(least > R.TUNING.gap.caught + run.cfg.bump + 1, `level ${n}: ${least}`); assert.ok(run.cfg.goal - R.sprintAt(run.cfg) <= 150); }
});
