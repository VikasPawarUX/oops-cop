import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SFX } from '../src/audio.js';

const code = ['main', 'ui', 'fireworks'].map((f) => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
const asked = new Set([...code.matchAll(/(?:A\.play|o\.sound|plan\?\.sound)\(([^;]*?)\)/g)].flatMap((m) => [...m[1].matchAll(/'([a-z]+)'/g)].map((q) => q[1])));

test('every sound the game asks for exists', () => { assert.ok(asked.size > 25); for (const n of asked) assert.equal(typeof SFX[n], 'function', n); });
test('no sound is left over that nothing plays', () => { for (const n of Object.keys(SFX)) assert.ok(asked.has(n), n); });
