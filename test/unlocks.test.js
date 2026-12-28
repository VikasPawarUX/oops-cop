import test from 'node:test';
import assert from 'node:assert/strict';
import { configOf } from '../src/road.js';
import { CARS, target, advance, buy, isOpen, catchUp } from '../src/unlocks.js';

const fresh = (o) => ({ owned: ['pip'], shells: 0, progress: {}, ...o });
const IDS = Object.keys(CARS).slice(1), finish = (s, n) => { let last; for (let i = 0; i < n; i++) last = advance(s); return last; };
test('the first car comes after two levels, and each later one takes longer and costs more', () => {
  assert.equal(CARS[IDS[0]].levels, 2); assert.equal(CARS.pip.price, 0); IDS.forEach((id, i) => { if (i) assert.ok(CARS[id].levels > CARS[IDS[i - 1]].levels && CARS[id].price > CARS[IDS[i - 1]].price); });
  assert.ok(IDS.reduce((n, id) => n + CARS[id].levels, 0) <= 75);
});
test('a car fills up in exactly its levels, goes on sale without being given away, and the next one takes its place', () => {
  const s = fresh(); assert.deepEqual(advance(s), { id: 'scoop', from: 0, to: 50, won: false }); assert.deepEqual(advance(s), { id: 'scoop', from: 50, to: 100, won: true }); assert.deepEqual(s.owned, ['pip']); assert.ok(isOpen(s, 'scoop') && !isOpen(s, 'loaf')); assert.deepEqual(target(s), { id: 'loaf', part: 0 });
  for (const id of IDS.slice(1)) for (let k = 1; k <= CARS[id].levels; k++) { const g = advance(s); assert.equal(g.id, id); assert.ok(g.to > g.from); assert.equal(g.won, k === CARS[id].levels); } assert.deepEqual(s.owned, ['pip']); assert.deepEqual(s.open, IDS); assert.equal(advance(s), null);
});
test('someone who misses a good share of the coins can still buy each car soon after it comes out', () => {
  let out = 0, cost = 0, level = 0, coins = 0; for (const id of IDS) { out += CARS[id].levels; cost += CARS[id].price; while (coins < cost) coins += configOf(++level).coins + 75; assert.ok(level <= out * 1.4 + 1, `${id}: out at level ${out}, bought at ${level}`); }
});
test('only a car on sale can be bought, for its full price and only once', () => {
  const s = fresh({ shells: CARS.scoop.price + 40 }); assert.ok(!buy(s, 'scoop')); assert.equal(s.shells, CARS.scoop.price + 40); finish(s, 2); assert.ok(buy(s, 'scoop')); assert.equal(s.shells, 40); assert.deepEqual(s.owned, ['pip', 'scoop']); assert.deepEqual(s.open, []); assert.ok(!buy(s, 'scoop'));
  finish(s, 4); assert.ok(isOpen(s, 'loaf')); assert.ok(!buy(s, 'loaf')); assert.equal(s.shells, 40); s.shells = CARS.loaf.price; assert.deepEqual(target(s), { id: 'posy', part: 25 }); assert.ok(buy(s, 'loaf')); assert.equal(s.shells, 0); assert.deepEqual(target(s), { id: 'posy', part: 25 });
});
test('an older, slower save is brought up to date, and a new one is left alone', () => {
  const old = fresh({ level: 21, open: ['scoop'], progress: { loaf: 70 } }); catchUp(old); assert.deepEqual(old.open, ['scoop', 'loaf', 'posy', 'nook', 'tubby']); assert.deepEqual(old.owned, ['pip']); assert.deepEqual(target(old), { id: 'clod', part: 0 });
  const s = fresh({ level: 1 }); for (let i = 0; i < 40; i++) { advance(s); s.level++; const was = JSON.stringify(s); catchUp(s); assert.equal(JSON.stringify(s), was, `level ${s.level}`); }
});
test('cars bought before this rule are kept, and are not offered again', () => { const s = fresh({ owned: ['pip', 'scoop', 'zip'] }); assert.equal(target(s).id, 'loaf'); assert.ok(!buy(s, 'zip')); });
test('a damaged save does no harm', () => { for (const progress of [undefined, null, { scoop: 'x' }, { scoop: -5 }, { scoop: 400 }]) { const s = fresh({ progress }); const g = advance(s); assert.ok(g.to >= 5 && g.to <= 100); } });
