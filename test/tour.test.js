import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';
import * as W from '../src/tour.js';
import * as C from '../src/chase.js';
import { attempt, things } from './helpers.js';

const road = (p, count) => { const out = []; let at = -25.6; for (let id = 0; id < count; id++) { const q = L.makeStretch(p.level, id, at, p.seed, 12, out.at(-1), p.scale); out.push(q); at = q.end; } return out; };

const CITIES = ['Miami', 'Tokyo', 'Paris', 'Alpine Village', 'Dubai', 'Rome', 'London', 'Sydney', 'Singapore', 'Mumbai', 'Amsterdam', 'Santorini', 'Vancouver', 'Rio de Janeiro', 'Fjord Village'];
const RANGES = [[1, 3], [4, 7], [8, 12], [13, 18], [19, 25], [26, 33], [34, 42], [43, 52], [53, 63], [64, 75], [76, 88], [89, 102], [103, 117], [118, 133], [134, 150]];
test('three levels in the first country, one more in each after it, 150 in all', () => {
  RANGES.forEach(([a, b], i) => { for (let n = a; n <= b; n++) { const p = W.planOf(n); assert.equal(p.place.city, CITIES[i], `level ${n}`); assert.deepEqual([p.level, p.stop, p.part, p.size, p.last, p.lap], [n, i + 1, n - a + 1, i + 3, n === b, 1]); } });
  assert.equal(W.TOUR_LEVELS, 150);
});
test('from level 151 the World Tour stays 5 to 10 levels everywhere, for ever', () => {
  const sizes = new Set(); let at = 151; for (let stop = 16; stop <= 1500; stop++) { const size = W.sizeOf(stop); assert.ok(size >= 5 && size <= 10); sizes.add(size); assert.equal(W.firstOf(stop), at); assert.equal(W.stopOf(at), stop); assert.equal(W.stopOf(at + size - 1), stop); assert.notEqual(W.planOf(at).place.id, W.planOf(at - 1).place.id); at += size; } assert.equal(sizes.size, 6); assert.ok(at > 10000);
});
test('two levels in a row never look the same or ask for the same second star', () => {
  for (let n = 2; n <= 3000; n++) { const a = W.planOf(n - 1), b = W.planOf(n); assert.notEqual(`${a.place.id} ${a.time} ${a.weather}`, `${b.place.id} ${b.time} ${b.weather}`, `level ${n}`); if (n > C.CHASE.stars.plain + 1) assert.notEqual(C.taskOf(n), C.taskOf(n - 1)); }
});
test('the first targets rise evenly', () => {
  for (let i = 0; i < 15; i++) assert.equal(W.planOf(i + 1).target, 50 + 25 * i);
});
test('after that the tour never repeats a country soon, and leaves nobody out for long', () => {
  for (const seed of [W.TOUR_SEED, 1, 99]) { const seen = {}, count = {}; let gap = 0, soon = 1e9; for (let n = 1; n <= 1500; n++) { const { place } = W.planOf(W.firstOf(n), seed), l = seen[place.id]; if (l) { soon = Math.min(soon, n - l); gap = Math.max(gap, n - l); } seen[place.id] = n; count[place.id] = (count[place.id] || 0) + 1; }
    assert.ok(soon > W.RULES.rest); assert.ok(gap <= 45, `gap ${gap}`); const c = Object.values(count); assert.equal(c.length, 15); assert.ok(Math.min(...c) > 85); if (seed === W.TOUR_SEED) console.log('soonest return', soon, 'longest away', gap); }
});
test('a level is the same every time, and a return visit is not', () => {
  const key = (n) => JSON.stringify(road(W.planOf(n), 4)), visits = {};
  for (let n = 1; n <= 80; n++) { const p = W.planOf(n); assert.equal(key(n), key(n)); const v = (visits[p.place.id] ||= []); assert.ok(!v.some((q) => q.k === key(n))); if (v.length) assert.notEqual(`${p.time} ${p.weather}`, v.at(-1).look); v.push({ k: key(n), look: `${p.time} ${p.weather}` }); }
});
test('targets always rise, never jump, and never take too many parks', () => {
  for (let n = 2; n <= 3000; n++) { const a = W.targetOf(n - 1), b = W.targetOf(n); assert.ok(b >= a && b - a <= 25, `level ${n}`); assert.ok(W.parksOf(n) <= W.RULES.parks.most); }
  assert.ok(W.targetOf(60) > W.targetOf(30)); assert.ok(W.targetOf(500) > W.targetOf(100));
});
// A made-up driver, a little early or late every time, plays each level until the target is reached.
test('every level can be won in a sensible time, and gets harder as the number goes up', () => {
  const rows = []; for (const n of [1, 2, 3, 5, 8, 10, 12, 15, 16, 20, 32, 50, 100, 400]) {
    const p = W.planOf(n), st = road(p, 20), sol = things(st), v = L.paceOf(n), open = st.flatMap((q) => q.slots).filter((c) => c.type === 'open').sort((a, b) => a.s - b.s), wait = st.flatMap((q) => q.slots).filter((c) => c.type === 'wait').sort((a, b) => a.s - b.s);
    let parks = 0, slips = 0, wins = 0, metres = 0; const plays = 24; for (let go = 0; go < plays; go++) { const r = L.rng(n * 100 + go); let at = 0, cash = 0, good = 0, bad = false; while (cash < p.target) {
      const c = open.find((q) => q.press > at + 4 && r() < 0.75); assert.ok(c, `level ${n} ran out of spaces`); const wob = () => (r() + r() - 1) * 0.07, a = attempt(c, v, wob(), wob(), sol);
      if (a.crash || a.bang > L.HARD || a.cover < L.IN || a.astride || a.ang > 0.9) { bad = true; slips++; } else { good++; cash += L.payout(a, c, 1).total; } at = (wait.find((w) => w.s > c.s + 3) || c).s + 6; }
      parks += good; metres += at; if (!bad) wins++; }
    rows.push({ level: n, place: p.place.city, target: p.target, 'x pay': +p.scale.toFixed(2), 'good parks': +(parks / plays).toFixed(1), 'slip %': Math.round((slips / (slips + parks)) * 100), 'seconds': Math.round(metres / plays / v + (parks / plays) * 1.4) }); }
  console.table(rows); for (const q of rows) { assert.ok(q['good parks'] >= 1.4 && q['good parks'] <= 12, `level ${q.level}: ${q['good parks']}`); assert.ok(q.seconds < 75); }
  const slip = (a, b) => rows.filter((q) => q.level >= a && q.level <= b).reduce((x, q) => x + q['slip %'], 0) / rows.filter((q) => q.level >= a && q.level <= b).length; assert.ok(slip(1, 3) < slip(10, 16) && slip(10, 16) < slip(32, 400));
});
