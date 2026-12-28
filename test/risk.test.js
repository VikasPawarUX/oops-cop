import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/logic.js';
import { slotAt, things, world, attempt, risk } from './helpers.js';

test('more shells really does mean more risk', () => {
  const by = {}; for (let seed = 1; seed <= 24; seed++) { const st = world(12, seed), solids = things(st); for (const c of st.flatMap((q) => q.slots).filter((q) => q.type === 'open')) (by[L.tierOf({ ...c, gold: false })] ||= []).push({ ...risk(c, 20, solids), v: c.value, k: c.kind }); }
  const mean = (l, k) => l.reduce((a, b) => a + b[k], 0) / l.length; for (const k of ['easy', 'mid', 'hard']) console.log(k, 'spaces', by[k].length, 'crash on sloppy timing', (mean(by[k], 'crash') * 100).toFixed(0) + '%', 'clean', (mean(by[k], 'good') * 100).toFixed(0) + '%', 'shells', mean(by[k], 'v').toFixed(0), [...new Set(by[k].map((q) => q.k))].join('/'));
  assert.ok(mean(by.easy, 'crash') < mean(by.mid, 'crash') - 0.05 && mean(by.mid, 'crash') < mean(by.hard, 'crash') - 0.05); assert.ok(by.hard.every((q) => q.good > 0.01), 'hard but possible');
});
