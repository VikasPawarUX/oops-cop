import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';
import { slotAt, things, world, attempt, risk } from './helpers.js';

test('every open space can be parked in perfectly, whatever is around it', () => {
  let n = 0; for (const lv of [1, 3, 6, 10, 18, 30, 45]) for (let seed = 1; seed <= 12; seed++) { const st = world(lv, seed), solids = things(st), v = L.paceOf(lv);
    for (const c of st.flatMap((q) => q.slots).filter((q) => q.type === 'open')) { n++; const r = attempt(c, v, 0, 0, solids); assert.ok(!r.crash && r.inside && L.grade(r.accuracy) === 'perfect', `level ${lv} seed ${seed} ${c.kind} crash ${r.crash} acc ${r.accuracy}`); assert.ok(L.payout(r, c, 1).total >= L.worth(c) * 0.97, 'full value'); } }
  console.log('open spaces checked', n);
});
