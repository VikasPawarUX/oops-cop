// The world tour: where every level takes place, what it asks for and how it is lit.
// Everything that balances the game is in the tables at the top. No rendering, so it all runs in Node tests.
import { rng, rampOf } from './logic.js';

// To add a country: a line here and a file of the same id in places/. It joins the endless tour by itself.
// looks: time of day and weather it can turn up in. The first is how it looks on the first visit.
export const COUNTRIES = [
  { id: 'miami', city: 'Miami', country: 'USA', flag: 'us', looks: ['day clear', 'sunset clear', 'night clear', 'day rain'] },
  { id: 'tokyo', city: 'Tokyo', country: 'Japan', flag: 'jp', looks: ['night clear', 'night rain', 'day clear', 'sunset clear'] },
  { id: 'paris', city: 'Paris', country: 'France', flag: 'fr', looks: ['sunset clear', 'day clear', 'night clear', 'day rain'] },
  { id: 'alps', city: 'Alpine Village', country: 'Switzerland', flag: 'ch', looks: ['day snow', 'day clear', 'sunset clear', 'night snow'] },
  { id: 'dubai', city: 'Dubai', country: 'UAE', flag: 'ae', looks: ['day clear', 'sunset clear', 'night clear', 'day haze'] },
  { id: 'rome', city: 'Rome', country: 'Italy', flag: 'it', looks: ['sunset clear', 'day clear', 'night clear'] },
  { id: 'london', city: 'London', country: 'UK', flag: 'gb', looks: ['day rain', 'day haze', 'night rain', 'sunset clear'] },
  { id: 'sydney', city: 'Sydney', country: 'Australia', flag: 'au', looks: ['day clear', 'sunset clear', 'night clear'] },
  { id: 'singapore', city: 'Singapore', country: 'Singapore', flag: 'sg', looks: ['night clear', 'day clear', 'day rain', 'sunset clear'] },
  { id: 'mumbai', city: 'Mumbai', country: 'India', flag: 'in', looks: ['day haze', 'day rain', 'sunset clear', 'night clear'] },
  { id: 'amsterdam', city: 'Amsterdam', country: 'Netherlands', flag: 'nl', looks: ['day clear', 'sunset clear', 'day rain', 'night clear'] },
  { id: 'santorini', city: 'Santorini', country: 'Greece', flag: 'gr', looks: ['day clear', 'sunset clear', 'night clear'] },
  { id: 'vancouver', city: 'Vancouver', country: 'Canada', flag: 'ca', looks: ['day haze', 'sunset clear', 'day rain', 'night snow'] },
  { id: 'rio', city: 'Rio de Janeiro', country: 'Brazil', flag: 'br', looks: ['sunset clear', 'day clear', 'night clear', 'day rain'] },
  { id: 'norway', city: 'Fjord Village', country: 'Norway', flag: 'no', looks: ['day clear', 'night clear', 'sunset clear', 'day snow'] },
];

export const RULES = {
  targets: [50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 325, 350, 375, 400],
  // After the table: base + gain x ln(1 + levels past it / span). It always rises, but ever more slowly.
  endless: { gain: 200, span: 12, round: 25 },
  // Good parks a level should take, from the first to the most it ever tends towards. What a space pays is set from this.
  parks: { first: 3, most: 10.5, over: 14 },
  // What an average successful park pays before scaling, measured by driving thousands of slightly mistimed parks.
  usualPay: { first: 27, most: 36 },
  // How many levels a country takes. On the first tour the first country takes "first", and each one after it "more" than the last: 3, 4, 5 ... 17, 150 levels in all.
  // From then on, the endless World Tour: any number of levels between the two in "again", so that no country ever outstays its welcome.
  stay: { first: 3, more: 1, again: [5, 10] },
  chase: { every: 3, again: 2 }, // a big chase ends every country, and comes round every so many levels on the way there; more often on the World Tour
  rest: 6, // a country never comes back until this many others have been visited
};

export const TOUR = COUNTRIES.length;
export const TOUR_SEED = 2027; // the same for everybody, so level 32 is the same place and layout on every device
const mix = (a, b) => (Math.imul(a ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(b + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
export const levelSeed = (seed, level) => 1 + (mix(seed, level) % 1e6);

export function targetOf(level) {
  const t = RULES.targets, e = RULES.endless; if (level <= t.length) return t[level - 1];
  return Math.ceil((t.at(-1) + e.gain * Math.log(1 + (level - t.length) / e.span)) / e.round) * e.round;
}
export const parksOf = (level) => RULES.parks.first + (RULES.parks.most - RULES.parks.first) * (1 - Math.exp(-(level - 1) / RULES.parks.over));
// How much more than the basic price spaces pay on this level, so the target always takes a sensible number of parks.
export function payScale(level) { const u = RULES.usualPay; return targetOf(level) / (parksOf(level) * (u.first + (u.most - u.first) * rampOf(level))); }

// The order is worked out stop by stop, a stop being one stay in a country, and remembered. Countries not seen for longest are the likeliest to come up.
const routes = new Map();
function route(seed, stop) {
  if (!routes.has(seed)) routes.set(seed, { stops: [], last: COUNTRIES.map(() => 0), looks: COUNTRIES.map(() => -1) });
  const t = routes.get(seed);
  while (t.stops.length < stop) {
    const n = t.stops.length + 1, r = rng(mix(seed, n * 31 + 7)); let at = n - 1;
    if (n > TOUR) {
      const odds = t.last.map((l) => (n - l > RULES.rest ? (n - l) ** 2 : 0)); let q = r() * odds.reduce((a, b) => a + b);
      at = odds.findIndex((o) => (q -= o) < 0); if (at < 0) at = odds.indexOf(Math.max(...odds));
    }
    // First visit: starts with the signature look. After that anything but the look it was left with.
    const looks = COUNTRIES[at].looks, was = t.looks[at], look = was < 0 ? 0 : (was + 1 + Math.floor(r() * (looks.length - 1))) % looks.length;
    t.last[at] = n; t.looks[at] = (look + sizeOf(n) - 1) % looks.length; t.stops.push([at, look]);
  }
  return t.stops[stop - 1];
}
// Where each stop starts, how many levels it takes, and how many big chases came before it. Worked out as far as needed, and the same for everybody.
const stops = [];
function stopAt(stop) {
  while (stops.length < stop) { const n = stops.length + 1, was = stops.at(-1), s = RULES.stay, [a, b] = s.again, size = n <= TOUR ? s.first + (n - 1) * s.more : a + Math.floor(rng(mix(TOUR_SEED, n * 97 + 3))() * (b - a + 1)); stops.push({ from: was ? was.from + was.size : 1, size, every: n <= TOUR ? RULES.chase.every : RULES.chase.again, big: was ? was.big + chases(was) : 0 }); }
  return stops[stop - 1];
}
const chases = ({ size, every }) => Math.floor((size - 2) / every) + 1; // never on the first level somewhere new
export const sizeOf = (stop) => stopAt(stop).size, firstOf = (stop) => stopAt(stop).from;
export function stopOf(level) { let hi = 16; while (firstOf(hi) <= level) hi *= 2; let lo = 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (firstOf(m) <= level) lo = m; else hi = m; } return lo; }
export const inWords = (country) => (/^(U|Neth)/.test(country) ? `the ${country}` : country); // the UAE, but Japan
export const TOUR_LEVELS = firstOf(TOUR + 1) - 1; // the last level of the first tour
// Everything about one level. The same seed and number always give the same answer.
// stop: which stay this level belongs to. part: which level of that stay it is, from 1, out of size. lap: 1 on the first tour. chase: the number of the big chase on this level, from 1, or 0 if there is none.
export function planOf(level, seed = TOUR_SEED) {
  const stop = stopOf(level), { from, size, every, big } = stopAt(stop), part = level - from + 1, left = size - part, [at, look] = route(seed, stop), place = COUNTRIES[at], [time, weather] = place.looks[(look + part - 1) % place.looks.length].split(' ');
  return { level, stop, part, size, last: !left, lap: Math.ceil(stop / TOUR), chase: left % every === 0 && part > 1 ? big + chases({ size, every }) - left / every : 0, place, time, weather, target: targetOf(level), scale: payScale(level), seed: levelSeed(seed, level) };
}
