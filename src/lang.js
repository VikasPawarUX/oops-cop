// Which language the game speaks, and how to say things in it. Works without a page too, so the rules can be tested.
import { LANGS, WORDS, PLACES } from './words.js';
import { inWords } from './tour.js';

let lang = 'en', plural = new Intl.PluralRules('en'), digits = new Intl.NumberFormat('en-US');
export { LANGS }; export const current = () => lang;
// The first language of the list that the game knows: 'pt-PT' counts as 'pt'.
export const pick = (wanted) => { for (const w of wanted) { const k = String(w || '').toLowerCase().split(/[-_]/)[0]; if (Object.hasOwn(LANGS, k)) return k; } return 'en'; };
export function speak(k) { lang = pick([k]); const tag = { en: 'en-US', pt: 'pt-BR', zh: 'zh-CN' }[lang] || lang; plural = new Intl.PluralRules(tag); digits = new Intl.NumberFormat(tag, { useGrouping: 'always', maximumFractionDigits: 0 }); if (typeof document !== 'undefined') { document.documentElement.lang = lang === 'en' ? 'en' : tag; /* the page's styles ask for [lang=en] */ dress(); } }
export const number = (n) => digits.format(Math.round(n)).replace(/\u202f/g, '\u00a0');
// A phrase, with its blanks filled in. {n} also decides between singular and plural.
export function t(key, fill = {}) {
  let s = WORDS[lang][key] ?? (key === 'moreAgain' ? WORDS[lang].more : WORDS.en[key]); if (s === undefined) return key;
  if (typeof s === 'object') s = s[plural.select(fill.n)] ?? s.other;
  if (lang === 'fr') s = s.replace(/ ([!?:%])/g, '\u00a0$1');
  return s.replace(/\{(\w+)\}/g, (_, k) => (k === 'n' && typeof fill.n === 'number' ? number(fill.n) : fill[k]));
}
// Everything the language can say, so that its letters can be fetched before the game appears.
export const letters = () => [...new Set(JSON.stringify([WORDS[lang], PLACES[lang], LANGS[lang]]))].join('');
// The characters among some words that our own font lacks: Chinese, Japanese and Korean.
export const wide = (words) => [...new Set(JSON.stringify(words).match(/[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/g))].sort().join('');
export const city = (place) => PLACES[lang]?.[place.id]?.[0] ?? place.city;
export const country = (place) => PLACES[lang]?.[place.id]?.[1] ?? place.country;
export const toCountry = (place) => (lang === 'en' ? inWords(place.country) : country(place)); // "to the UAE"
// A title in two rows, broken where its | is: the first small, the second big. One without a | is all big.
export const rows = (key, fill) => { const [a, b] = t(key, fill).split('|'); return b ? [a, b] : ['', a]; };
// Fills in the fixed text of the page: data-t is what an element says, data-a its label for screen readers.
export function dress(root = document) {
  for (const e of root.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  for (const e of root.querySelectorAll('[data-a]')) e.setAttribute('aria-label', t(e.dataset.a));
}
