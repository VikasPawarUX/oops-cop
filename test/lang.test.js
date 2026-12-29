import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, PLACES, LANGS } from '../src/words.js';
import { rows, wide, t, speak, pick, number, city, country, toCountry } from '../src/lang.js';
import { COUNTRIES } from '../src/tour.js';
import { readFileSync } from 'node:fs';

const others = Object.keys(LANGS).filter((k) => k !== 'en'), forms = (s) => (typeof s === 'object' ? Object.values(s) : [s]), blanks = (s) => [...new Set(s.match(/\{\w+\}/g) || [])].sort().join();
test('every language says everything, with the same blanks', () => {
  assert.deepEqual(Object.keys(WORDS), Object.keys(LANGS));
  for (const k of others) { for (const [key, en] of Object.entries(WORDS.en)) { if (key === 'moreAgain') continue; const it = WORDS[k][key]; assert.ok(it, `${k} lacks ${key}`); for (const f of forms(it)) assert.equal(blanks(f), blanks(forms(en)[0]), `${k} ${key}`); } for (const key of Object.keys(WORDS[k])) assert.ok(WORDS.en[key], `${k} has an unknown ${key}`); }
});
test('every place has a name in every language', () => { for (const k of others) for (const c of COUNTRIES) assert.equal(PLACES[k][c.id]?.length, 2, `${k} ${c.id}`); });
test('every phrase the page and the code ask for exists', () => {
  const page = readFileSync('index.html', 'utf8'), code = ['main', 'ui'].map((f) => readFileSync(`src/${f}.js`, 'utf8')).join('\n');
  const asked = [...page.matchAll(/data-[ta]="(\w+)"/g), ...code.matchAll(/\bt\('(\w+)'/g)].map((m) => m[1]); assert.ok(asked.length > 60); for (const key of asked) assert.ok(WORDS.en[key], key);
  assert.deepEqual(code.match(/\b(say|lose|slam)\(['"`][A-Za-z]/g), null); // nothing is shouted in plain English
  for (const key of ['coins', 'close', 'smash']) assert.ok(WORDS.en[key]);
});
test('letters are whole, so that shouts can be drawn one letter at a time', () => { for (const w of Object.values(WORDS)) for (const s of Object.values(w).flatMap(forms)) assert.equal(s, s.normalize('NFC')); });
test('the small Chinese, Japanese and Korean fonts hold every character that is used', () => {
  for (const k of ['zh', 'ja', 'ko']) { const held = new Set(readFileSync(`src/fonts/${k}.txt`, 'utf8')), lacks = [...wide([WORDS[k], PLACES[k]])].filter((c) => !held.has(c)); assert.deepEqual(lacks, [], `${k}: run tools/fonts.sh`); } assert.equal(readFileSync('src/fonts/names.txt', 'utf8').trim(), wide([LANGS.zh, LANGS.ja, LANGS.ko]));
});
test('the title of a new place breaks into two rows in every language', () => {
  for (const k of Object.keys(LANGS)) { speak(k); for (const key of ['newPlace', 'tourNew']) { const [a, b] = rows(key, { n: 2 }); assert.ok(a && b && !`${a}${b}`.includes('|'), `${k} ${key}`); assert.ok(b.length <= 28 && a.length <= 26, `${k} ${key}: too long`); } assert.equal(rows('tour', { n: 2 })[0], ''); } speak('en'); assert.deepEqual(rows('newPlace'), ['New destination', 'unlocked!']);
  for (const w of Object.values(WORDS)) for (const [key, s] of Object.entries(w)) if (!['newPlace', 'tourNew'].includes(key)) assert.ok(!forms(s).some((x) => x.includes('|')), key);
});
test('picks the language of the browser, or English', () => { assert.equal(pick(['pt-PT', 'en']), 'pt'); assert.equal(pick([null, undefined, 'xx', 'fr_CA']), 'fr'); assert.equal(pick(['ja-JP']), 'ja'); assert.equal(pick(['zh-CN']), 'zh'); assert.equal(pick(['ar']), 'en'); assert.equal(pick(['toString', '']), 'en'); });
test('plurals, places and numbers', () => {
  speak('en'); assert.equal(t('more', { n: 1, to: 'Japan' }), '1 more level to unlock Japan'); assert.equal(t('moreAgain', { n: 2, to: 'Japan' }), '2 more levels to Japan'); assert.equal(number(1234567), '1,234,567'); assert.equal(toCountry(COUNTRIES.find((c) => c.id === 'dubai')), 'the UAE');
  speak('ru'); assert.match(t('more', { n: 2, to: 'x' }), /уровня$/); assert.match(t('more', { n: 5, to: 'x' }), /уровней$/); assert.match(t('more', { n: 21, to: 'x' }), /уровень$/); assert.equal(t('moreAgain', { n: 1, to: 'x' }), t('more', { n: 1, to: 'x' }));
  speak('de'); assert.equal(number(1234), '1.234'); assert.equal(city(COUNTRIES[5]), 'Rom'); assert.equal(country(COUNTRIES[5]), 'Italien'); speak('fr'); assert.equal(t('busted'), 'Attrapé\u00a0!'); speak('en');
});
