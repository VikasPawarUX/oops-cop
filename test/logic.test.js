import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';
import { slotAt, things, world, attempt, risk } from './helpers.js';

test('the layout is varied, never the same twice, and never guides you to one side', () => {
  const seen = new Set(), kinds = {}, types = {}; let left = 0, all = 0, gaps = [];
  for (let seed = 1; seed <= 60; seed++) { const st = world(10, seed), open = st.flatMap((q) => q.slots).filter((c) => c.type === 'open').sort((a, b) => a.s - b.s); seen.add(open.map((c) => c.side + ':' + c.s.toFixed(0)).join()); st.flatMap((q) => q.slots).forEach((c) => { types[c.type] = (types[c.type] || 0) + 1; });
    open.forEach((c, i) => { kinds[c.kind] = (kinds[c.kind] || 0) + 1; all++; if (c.side < 0) left++; if (i) gaps.push(c.s - open[i - 1].s); }); for (const a of open) for (const b of open) if (a.side !== b.side) assert.ok(Math.abs(a.s - b.s) > L.SLOT * (L.APART - 0.6), 'both sides open at once'); }
  console.log('kinds', JSON.stringify(kinds), 'slots', JSON.stringify(types), 'left', (left / all).toFixed(2), 'gap between openings', Math.min(...gaps).toFixed(0), 'to', Math.max(...gaps).toFixed(0), 'm');
  assert.equal(seen.size, 60); assert.equal(Object.keys(kinds).length, 7); assert.ok(left / all > 0.4 && left / all < 0.6); assert.ok(types.works > 30 && types.truck > 30); assert.ok(Math.max(...gaps) < 70);
});
test('later levels offer fewer easy spaces, but level 1 starts gently', () => {
  const easy = (n) => { let e = 0, all = 0; for (let seed = 1; seed <= 60; seed++) for (const c of world(n, seed).flatMap((q) => q.slots)) if (c.type === 'open') { all++; if (c.value <= 35) e++; } return e / all; };
  const row = [1, 5, 10, 20, 40].map(easy); console.log('share of easy spaces, levels 1 5 10 20 40:', row.map((q) => (q * 100).toFixed(0) + '%').join(' ')); assert.ok(row[0] > 0.6); assert.ok(row.every((q, i) => !i || q < row[i - 1] + 0.02)); assert.ok(row[4] > 0.15);
});
test('nothing overlaps, and every waiting car can pull out cleanly with a space still to come', () => {
  let far = 0; for (const lv of [1, 5, 10, 16, 25, 40]) for (let seed = 1; seed <= 10; seed++) { const st = world(lv, seed, 6), solids = things(st), slots = st.flatMap((q) => q.slots), open = slots.filter((c) => c.type === 'open');
    solids.forEach((a, i) => solids.slice(i + 1).forEach((b) => { if (Math.abs(a.s - b.s) < 6.5 && Math.abs(a.x - b.x) < 4 && !(a.l < 1 || b.l < 1)) assert.equal(L.touch({ ...a }, b), null); }));
    for (const w of slots.filter((c) => c.type === 'wait' && c.s < st[4].start)) { const c = L.pullOut(w, L.carPace(lv, w.id)), near = solids.filter((o) => Math.abs(o.s - w.s) < 45 && !(o.x === w.x && o.s === w.s)); let t = 0;
      for (; t < 6 && c.phase === 'rejoin'; t += 1 / 120) { L.stepCar(c, false, 1 / 120); assert.equal(L.collide(c, -1e9, 1e9), null); for (const o of near) assert.equal(L.touch(c, o), null, `level ${lv} seed ${seed} clips at +${(c.s - w.s).toFixed(1)} x ${c.x.toFixed(1)}`); }
      assert.equal(c.phase, 'cruise'); const next = open.filter((q) => q.press > c.s + 4).sort((a, b) => a.press - b.press)[0]; assert.ok(next); far = Math.max(far, next.press - c.s); } }
  console.log('furthest drive to the next open space', far.toFixed(0), 'm'); assert.ok(far < 95);
});
test('the next car is always waiting close by', () => {
  const all = []; let least = 9; for (const lv of [1, 5, 10, 20, 40]) for (let seed = 1; seed <= 25; seed++) { const st = world(lv, seed, 5); for (const q of st) least = Math.min(least, q.slots.filter((c) => c.type === 'open').length);
    const slots = st.flatMap((q) => q.slots), wait = slots.filter((c) => c.type === 'wait'); for (const o of slots.filter((c) => c.type === 'open')) { const n = wait.filter((w) => w.s > o.s + 4.5).sort((a, b) => a.s - b.s)[0]; assert.ok(n, 'none ahead'); all.push(n.s - o.s); } }
  all.sort((a, b) => a - b); console.log('next car: usual', all[all.length >> 1].toFixed(0), 'm, furthest', all.at(-1).toFixed(0), 'm; fewest openings in a stretch', least); assert.ok(all.at(-1) <= 33);
});
test('holding far too long hits the rail, letting go early just stops short', () => {
  const v = L.paceOf(1), hold = L.holdFor(v), long = [0.2, 0.3, 0.45].map((e) => attempt(slotAt(), v, 0, e)), short = [0.45, 0.6, 0.75].map((k) => attempt(slotAt(), v, 0, hold * (k - 1)));
  assert.ok(long.some((o) => o.bang > L.HARD)); assert.ok(short.every((o) => o.bang < L.HARD && !o.inside));
});
test('the car stops at once when you let go, and the drift starts before the space', () => {
  for (const n of [1, 10, 20]) { const v = L.paceOf(n), hold = L.holdFor(v), c = L.newCar(0, 0, v, 1); let t = 0, at = null; assert.ok(L.IDEAL.s > L.SLOT / 2 + 1.5); while (t < 5) { L.stepCar(c, t < hold, 1 / 240); t += 1 / 240; if (t >= hold && !at) at = [c.x, c.s]; if (c.speed < 0.02) break; } assert.ok(t - hold < 0.45); assert.ok(Math.hypot(c.x - at[0], c.s - at[1]) < 2.2); }
});
test('it speeds up slowly, with no sudden jumps', () => { for (let n = 2; n < 60; n++) { const up = L.paceOf(n) / L.paceOf(n - 1); assert.ok(up > 1 && up < 1.035); } });
test('a missed car always gets back to the middle of the road and keeps going', () => {
  for (const side of [-1, 1]) for (const hold of [0.1, 0.4, 0.8, 1.2, 1.8]) {
    const c = L.newCar(0, 0, 14, side); let t = 0; for (; t < 6 && !(c.phase !== 'cruise' && c.speed < 0.3); t += 1 / 120) { L.stepCar(c, t < hold, 1 / 120); L.collide(c, -1e9, 1e9); }
    c.phase = 'rejoin'; c.speed = 0; let u = 0; for (; u < 8 && c.phase === 'rejoin'; u += 1 / 120) { L.stepCar(c, false, 1 / 120); L.collide(c, -1e9, 1e9); }
    assert.equal(c.phase, 'cruise', `hold ${hold} stuck at x ${c.x.toFixed(1)} yaw ${c.yaw.toFixed(1)}`); assert.ok(u < 3, `took ${u}`); assert.equal(c.x, 0);
  }
});
test('stopping across two spaces is invalid and pays nothing', () => {
  const b = slotAt(1, { value: 60 }), at = (ds, dx = 0) => { const f = L.fit({ x: b.x + dx, s: ds, yaw: b.yaw }, b); return [f.astride, L.payout(f, b, 1).total]; };
  assert.deepEqual(at(0), [false, 60]); assert.equal(at(1.2)[0], false); assert.ok(at(1.2)[1] > 0); for (const d of [1.8, 2.4, 3.2, -1.8, -3.2]) assert.deepEqual(at(d), [true, 0]); assert.equal(at(0, -1.4)[0], false);
});
test('shells follow how well the car sits in the space', () => {
  const b = slotAt(1, { value: 60 }), at = (dx, turn = 0) => { const c = { x: b.x + dx, s: b.s, yaw: b.yaw + turn }; return L.payout(L.fit(c, b), b, 1).total; };
  assert.equal(at(0), 60); assert.ok(at(0) > at(-1.6) && at(-1.6) > at(-2.2) && at(-2.2) > 0); assert.ok(at(0, 0.4) < 60); assert.equal(at(-4.5), 0); assert.equal(L.worth({ value: 60, gold: true }, { mult: 1.5 }), 270);
});
test('the daily bonus pays once a day, grows for a week and forgives missed days', () => {
  let saved = null; const got = []; for (const day of ['2026-12-27', '2026-12-28', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-09', '2027-01-10', '2027-01-11']) { const d = L.dailyState(saved, day); assert.ok(d.ready); got.push(L.DAILY[d.done]); saved = { count: (saved?.count || 0) + 1, last: day }; const after = L.dailyState(saved, day); assert.equal(after.ready, false); assert.equal(after.done, d.done + 1); }
  assert.deepEqual(got, [...L.DAILY, L.DAILY[0]]); assert.equal(L.dailyState(saved, '2026-01-01').ready, false); assert.equal(L.today(new Date(2026, 0, 5)), '2026-01-05');
});
test('the garage points at the best car you can afford, or the next one to save for', () => {
  const cars = [{ id: 'a', price: 0 }, { id: 'b', price: 150 }, { id: 'c', price: 300 }, { id: 'd', price: 900 }], go = (owned, n) => { const g = L.nextCar(cars, owned, n); return g && [g.car.id, g.ready, g.part]; };
  assert.deepEqual(go(['a'], 60), ['b', false, 0.4]); assert.deepEqual(go(['a'], 150), ['b', true, 1]); assert.deepEqual(go(['a'], 500), ['c', true, 1]); assert.deepEqual(go(['a', 'b', 'c'], 450), ['d', false, 0.5]); assert.equal(go(['a', 'b', 'c', 'd'], 9999), null);
});

test('the shout says what went right or wrong', () => {
  const slot = slotAt(1, { value: 60 }), say = (ds, turn = 0, o = { ok: false }) => { const c = { x: slot.x, s: slot.s + ds, yaw: slot.yaw * (1 + turn) }; return L.shout(c, slot, L.fit(c, slot), o).text; };
  assert.equal(say(-3), 'Too soon!'); assert.equal(say(3), 'Too late!'); assert.equal(say(0, -0.5), 'Hold longer!'); assert.equal(say(0, 0.5), 'Let go sooner!');
  assert.equal(L.shout({ x: 0, s: 0, yaw: 0 }, undefined, undefined, { ok: false }).text, 'No space!');
  assert.equal(say(0, 0, { ok: true, result: 'perfect', streak: 1 }), 'Perfect!'); assert.equal(say(0, 0, { ok: true, result: 'wonky' }), 'Not bad!'); assert.equal(say(0, 0, { ok: true, result: 'good', close: true }), 'Careful!');
});
