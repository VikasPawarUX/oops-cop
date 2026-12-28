import test from 'node:test';
import assert from 'node:assert/strict';
import { SHEETS, make } from '../src/music.js';

for (const [name, { chords, lines }] of Object.entries(SHEETS)) test(`${name}: the tune fits its chords`, () => {
  assert.ok([8, 16].includes(chords.length)); assert.equal(lines.length, chords.length);
  lines.forEach((line, bar) => { let end = 0; for (const [at, n, len] of line) {
    assert.ok(at >= end && at + len <= 16, `${name} bar ${bar + 1} step ${at}: notes run into each other`); end = at + len;
    if (at % 8 === 0) { const off = Math.min(...chords[bar].map((c) => { const d = Math.abs(((n - c) % 12 + 12) % 12); return Math.min(d, 12 - d); })); assert.notEqual(off, 1, `${name} bar ${bar + 1} step ${at}: rubs against the chord`); }
  } });
});
test('strings are in tune', () => {
  const sr = 44100; for (const [name, notes] of [['twang', [-10, -8, -1, 4, 12, 16]], ['bass', [-29, -20, -15, -8]], ['clean', [0, 12, 21]], ['lead', [-10, -1, 4, 12, 16]], ['power', [-20, -13, -8]]]) for (const n of notes) {
    // The pitch that rings strongest within half a step either way, in hundredths of a half step.
    const y = make(name, sr, n), from = 2000, len = Math.min(y.length - from, 22000), f = 261.63 * 2 ** (n / 12); let best = -1, at = 0;
    for (let c = -50; c <= 50; c += 2) { const w = (2 * Math.PI * f * 2 ** (c / 1200)) / sr; let re = 0, im = 0; for (let i = 0; i < len; i++) { const v = y[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / len)); re += v * Math.cos(w * i); im += v * Math.sin(w * i); } const p = re * re + im * im; if (p > best) { best = p; at = c; } }
    assert.ok(Math.abs(at) <= 8, `${name} ${n} is ${at} hundredths off`);
  }
});
